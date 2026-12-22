mod wire;
use axum::{
    Router,
    extract::{
        State,
        ws::{Message, WebSocket, WebSocketUpgrade},
    },
    response::IntoResponse,
    routing::get,
};
use serde_json::{Value, json};
use std::{
    collections::HashMap,
    sync::Arc,
    time::{Duration, Instant},
};
use tokio::sync::mpsc;

type Tx = mpsc::Sender<String>;
type Rooms = HashMap<String, Room>;
mod directory;
use directory::Directory;
type Shared = Arc<Directory>;
type Outcome = Result<(), &'static str>;
static BALANCE: std::sync::LazyLock<Vec<Value>> = std::sync::LazyLock::new(|| {
    serde_json::from_str(include_str!("../balance.json")).expect("Invalid balance.json")
});

mod authority;
mod gate;
use authority::Authority;
const RESUME: Duration = Duration::from_secs(20);
fn token() -> String {
    format!("{:032x}", rand::random::<u128>())
}

#[derive(Default)]
struct RoundStreak {
    last_kill: Option<Instant>,
    one_vs_two: bool,
}

impl RoundStreak {
    fn kill(&mut self, now: Instant, outnumbered: bool, won: bool) -> (bool, bool) {
        self.one_vs_two |= outnumbered;
        let double = self
            .last_kill
            .take()
            .is_some_and(|last| now.duration_since(last) <= Duration::from_secs(3));
        if !double {
            self.last_kill = Some(now);
        }
        (double, self.one_vs_two && won)
    }
}

struct Player {
    account: Option<String>,
    ping: Option<u64>,
    id: String,
    name: String,
    tx: Tx,
    ready: bool,
    rematch: bool,
    hp: u16,
    shield: u16,
    score: u8,
    kills: u8,
    deaths: u8,
    dealt: u16,
    killer: Option<String>,
    streak: RoundStreak,
    start: [f64; 3],
    preference: Option<usize>,
    team: usize,
    authority: Authority,
    token: String,
    expires: Option<Instant>,
}
impl Player {
    fn reset(&mut self) {
        self.rematch = false;
        self.hp = 100;
        self.shield = 100;
        self.dealt = 0;
        self.killer = None;
        self.streak = RoundStreak::default();
        self.authority = Authority::spawn([0.; 3], Instant::now());
    }
    fn send(&self, v: &Value) {
        let _ = self.tx.try_send(v.to_string());
    }
}
#[derive(Clone, Copy, PartialEq)]
enum Mode {
    Duel,
    Teams,
    Ffa,
}
impl Mode {
    fn name(self) -> &'static str {
        match self {
            Self::Duel => "1v1",
            Self::Teams => "2v2",
            Self::Ffa => "ffa",
        }
    }
    fn capacity(self) -> usize {
        if self == Self::Duel { 2 } else { 4 }
    }
    fn enough(self, n: usize) -> bool {
        n == self.capacity() || (self == Self::Ffa && (2..=4).contains(&n))
    }
}
struct Room {
    queued: Option<Instant>,
    mode: Mode,
    third: bool,
    loadout: [usize; 2],
    free: bool,
    choice: &'static str,
    team_map: &'static str,
    map: &'static str,
    players: Vec<Player>,
    phase: &'static str,
    goal: u8,
    round: u8,
    winner: Option<String>,
    deadline: Option<Instant>,
    seconds: u64,
}
impl Default for Room {
    fn default() -> Self {
        Self {
            queued: None,
            mode: Mode::Duel,
            choice: "frostwerk",
            team_map: "sirocco",
            third: false,
            loadout: [1, 0],
            free: true,
            map: "frostwerk",
            players: vec![],
            phase: "lobby",
            goal: 3,
            round: 0,
            winner: None,
            deadline: None,
            seconds: 0,
        }
    }
}
impl Room {
    fn report_result(&self, winner: usize) {
        let match_id = token();
        for p in &self.players {
            if let Some(player) = &p.account {
                let event = json!({"player":player,"match_id":match_id,"score":p.score,"won":p.team==winner});
                println!("HOPRIFT_RESULT {event}");
            }
        }
    }

    fn sync(&self, code: &str) {
        let Some(host) = self.players.first() else {
            return;
        };
        let players: Vec<_> = self
            .players
            .iter()
            .map(|p| json!({"preference":p.preference,"team":p.team,"start":p.start,"kills":p.kills,"deaths":p.deaths,"dealt":p.dealt,"received":200-p.hp-p.shield,"killer":p.killer,"id":p.id,"name":p.name,"ping":p.ping,"connected":p.expires.is_none(),"ready":p.ready,"rematch":p.rematch,"hp":p.hp,"shield":p.shield,"score":p.score}))
            .collect();
        for p in &self.players {
            p.send(&json!({"type":"state","queued":self.queued.is_some(),"mode":self.mode.name(),"token":p.token,"third":self.third,"loadout":self.loadout,"free":self.free,"choice":if self.mode==Mode::Teams {self.map}else{self.choice},"map":self.map,"you":p.id,"host":host.id,"code":code,"players":players,"phase":self.phase,"round":self.round,"goal":self.goal,"winner":self.winner,"remaining":self.seconds*1000}));
        }
    }
    fn phase(&mut self, phase: &'static str, seconds: u64, now: Instant) {
        self.phase = phase;
        self.seconds = seconds;
        self.deadline = (seconds > 0).then(|| now + Duration::from_secs(seconds));
    }
    fn lobby(&mut self) {
        self.queued = None;
        self.phase("lobby", 0, Instant::now());
        self.round = 0;
        self.winner = None;
        for p in &mut self.players {
            p.reset();
            p.ready = false;
            p.score = 0;
            p.kills = 0;
            p.deaths = 0;
        }
    }
    fn assign_teams(&mut self) {
        use rand::seq::SliceRandom;
        let mut free = vec![0, 0, 1, 1];
        for team in self.players.iter().filter_map(|p| p.preference) {
            let index = free.iter().position(|t| *t == team).unwrap();
            free.swap_remove(index);
        }
        free.shuffle(&mut rand::rng());
        for p in &mut self.players {
            p.team = p.preference.unwrap_or_else(|| free.pop().unwrap());
        }
    }
    fn countdown(&mut self, now: Instant) {
        if self.round == 0 && self.mode == Mode::Teams {
            self.assign_teams();
        }
        let mut used = [0, 0];
        if self.round == 0 && self.mode != Mode::Teams && self.choice == "random" {
            let maps = ["momiji", "frostwerk", "pelagos"];
            self.map = maps[rand::random_range(0..maps.len())];
        }
        self.round += 1;
        let n = self.players.len();
        self.winner = None;
        for (i, p) in self.players.iter_mut().enumerate() {
            p.reset();
            // Separate players sharing a Forma spawn. Rotate FFA slots each round.
            let slot = if self.mode == Mode::Teams {
                let slot = p.team + 2 * used[p.team];
                used[p.team] += 1;
                slot
            } else {
                p.team = i;
                if self.mode == Mode::Ffa && n > 2 {
                    (i + self.round as usize - 1) % 4
                } else {
                    i
                }
            };
            let side = if self.mode == Mode::Ffa && n > 2 {
                slot % 2
            } else {
                (slot + self.round as usize - 1) % 2
            };
            p.start = Authority::start(self.map, side, slot >= 2, n > 2);
            p.authority = Authority::spawn(p.start, now);
        }
        self.phase("countdown", 3, now);
    }
    fn tick(&mut self, code: &str, now: Instant) {
        let Some(deadline) = self.deadline else {
            return;
        };
        let left = deadline.saturating_duration_since(now).as_secs_f64().ceil() as u64;
        if left == self.seconds {
            return;
        }
        self.seconds = left;
        if left == 0 {
            match self.phase {
                "countdown" => self.phase("live", 0, now),
                "break" => self.countdown(now),
                _ => return,
            }
        }
        self.sync(code);
    }
    fn handle(&mut self, code: &str, id: &str, v: &Value, now: Instant) -> Outcome {
        let Some(i) = self.players.iter().position(|p| p.id == id) else {
            return Err("Party verlassen.");
        };
        let kind = v["type"].as_str().unwrap_or("");
        if kind == "latency" {
            if let Some(ms) = v["ms"].as_u64().filter(|ms| *ms <= 60000) {
                self.players[i].ping = Some(ms);
                for other in self.players.iter().filter(|p| p.id != id) {
                    other.send(&json!({"type":"latency","id":id,"ms":ms}));
                }
            }
            return Ok(());
        }
        if kind == "emote" {
            if self.phase == "lobby"
                && self.players.len() == 2
                && v["on"].is_boolean()
                && valid_emote(v)
            {
                self.players[1 - i].send(&json!({"type":"emote","on":v["on"],"emoteId":v["emoteId"].as_u64().unwrap_or(0)}));
            }
            return Ok(());
        }
        if kind == "hit" {
            return Ok(());
        }
        if kind == "pose" || kind == "shot" {
            if self.players[i].hp == 0 || self.phase != "live" || v["round"] != self.round {
                return Ok(());
            }
            let Some(index) = v["index"]
                .as_u64()
                .filter(|n| *n < BALANCE.len() as u64)
                .map(|n| n as usize)
            else {
                return Ok(());
            };
            if !self.free && !self.loadout.contains(&index) && BALANCE[index]["melee"] != true {
                return Ok(());
            }
            let (before, tail) = self.players.split_at_mut(i);
            let (sender, after) = tail.split_first_mut().unwrap();
            let others = before
                .iter()
                .enumerate()
                .chain(after.iter().enumerate().map(|(j, p)| (j + i + 1, p)))
                .filter(|(_, p)| p.hp > 0);
            if kind == "pose" {
                if !valid_pose(v, Authority::min_z(self.map)) {
                    return Ok(());
                }
                let bodies: Vec<_> = others.map(|(_, p)| &p.authority).collect();
                let pose = sender.authority.step_many(v, self.map, now, index, &bodies);
                if pose.is_some() && v["refill"] == true {
                    sender.authority.refill(index, now);
                }
                let mut ack = sender.authority.ack(self.round);
                ack["stock"] = sender.authority.stock(now);
                sender.send(&ack);
                if let Some(mut pose) = pose {
                    pose["id"] = json!(id);
                    for p in &self.players {
                        if p.id != id && p.tx.capacity() > 8 {
                            p.send(&pose)
                        }
                    }
                }
                return Ok(());
            }
            let targets: Vec<_> = others
                .filter(|(_, p)| p.team != sender.team)
                .map(|(j, p)| (j, &p.authority))
                .collect();
            let Some(hits) = sender
                .authority
                .fire_many(&targets, v, self.map, now, index, self.third)
            else {
                return Ok(());
            };
            if hits.is_empty() {
                return Ok(());
            }
            let (no_scope, last_bullet) = sender.authority.shot_cues(index);
            let team = sender.team;
            let mut enemies = targets.len();
            let alone = self.mode == Mode::Teams
                && !self
                    .players
                    .iter()
                    .any(|p| p.team == team && p.id != id && p.hp > 0);
            for (j, head, points) in hits {
                let opponent = &mut self.players[j];
                let absorbed = opponent.shield.min(points);
                opponent.shield -= absorbed;
                let hp_damage = opponent.hp.min(points - absorbed);
                opponent.hp -= hp_damage;
                let killed = opponent.hp == 0;
                let mut hit = json!({
                    "type":"hit", "target":opponent.id, "by":id, "head":head, "killed":killed,
                    "damage":absorbed + hp_damage, "shieldDamage":absorbed,
                    "shieldBroken":absorbed > 0 && opponent.shield == 0,
                    "shield":opponent.shield, "hp":opponent.hp,
                    "sequence":v["sequence"].as_u64()
                });
                if killed {
                    opponent.deaths += 1;
                    opponent.killer = Some(id.to_owned());
                    let shooter = &mut self.players[i];
                    shooter.kills += 1;
                    let (double, clutch) =
                        shooter
                            .streak
                            .kill(now, alone && enemies == 2, enemies == 1);
                    enemies -= 1;
                    hit["cues"] = json!({
                        "noScope": no_scope, "lastBullet": last_bullet,
                        "doubleKill": double, "clutch": clutch,
                    });
                }
                self.players[i].dealt += absorbed + hp_damage;
                for p in &self.players {
                    p.send(&hit)
                }
            }
            if self.players.iter().all(|p| p.hp == 0 || p.team == team) {
                for p in &mut self.players {
                    if p.team == team {
                        p.score += 1;
                    }
                }
                self.winner = Some(id.to_owned());
                if self.players[i].score >= self.goal {
                    self.phase("finished", 0, now);
                    self.report_result(team);
                } else {
                    self.phase("break", 3, now)
                }
            }
        } else if kind == "rematch" || kind == "return" {
            // Ignore late clicks from an already closed results panel.
            if self.phase != "finished" {
                return Ok(());
            }
            if kind == "return" {
                self.lobby();
            } else {
                self.players[i].rematch = v["ready"].as_bool().ok_or("Ungültige Zusage.")?;
                if self.mode.enough(self.players.len())
                    && self
                        .players
                        .iter()
                        .all(|p| p.rematch && p.expires.is_none())
                {
                    self.round = 0;
                    for p in &mut self.players {
                        p.score = 0;
                        p.kills = 0;
                        p.deaths = 0;
                    }
                    self.countdown(now);
                }
            }
        } else {
            if self.phase != "lobby" {
                return Err("Das Match läuft bereits.");
            }
            if self.queued.is_some() && kind != "cancelQueue" {
                return Err("Bitte zuerst die Suche abbrechen.");
            }
            match kind {
                "cancelQueue" => self.queued = None,
                "queue" => {
                    if i != 0
                        || self.players.len() >= self.mode.capacity()
                        || (self.mode == Mode::Teams && self.players.len() > 2)
                        || self.players.iter().any(|p| p.expires.is_some())
                    {
                        return Err("Suche mit dieser Gruppe nicht möglich.");
                    }
                    self.queued = Some(now);
                }
                "team" if self.mode == Mode::Teams => {
                    let team = match v.get("team") {
                        Some(Value::Null) => None,
                        Some(t) if t == 0 => Some(0),
                        Some(t) if t == 1 => Some(1),
                        _ => return Err("Ungültiges Team."),
                    };
                    if self.players[i].preference != team {
                        if team.is_some()
                            && self.players.iter().filter(|p| p.preference == team).count() >= 2
                        {
                            return Err("Dieses Team ist bereits voll.");
                        }
                        self.players[i].preference = team;
                        self.players[i].ready = false;
                    }
                }
                "ready" => {
                    self.players[i].ready = v["ready"].as_bool().ok_or("Ungültige Zusage.")?
                }
                "mode" | "camera" | "loadout" | "map" | "plan" | "start" if i != 0 => {
                    return Err("Nur der Host kann das Match ändern oder starten.");
                }
                "mode" => {
                    let mode = match v["mode"].as_str() {
                        Some("1v1") => Mode::Duel,
                        Some("2v2") => Mode::Teams,
                        Some("ffa") => Mode::Ffa,
                        _ => return Err("Ungültiger Modus."),
                    };
                    if self.players.len() > mode.capacity() {
                        return Err("Zu viele Spieler für diesen Modus.");
                    }
                    if mode != self.mode {
                        for p in &mut self.players {
                            p.preference = None;
                        }
                        if mode == Mode::Teams {
                            self.map = self.team_map;
                        } else if self.mode == Mode::Teams {
                            self.map = if self.choice == "random" {
                                "frostwerk"
                            } else {
                                self.choice
                            };
                        }
                        self.mode = mode;
                        self.lobby();
                    }
                }
                "camera" => {
                    let third = v["third"].as_bool().ok_or("Ungültige Perspektive.")?;
                    if third != self.third {
                        self.third = third;
                        for p in &mut self.players {
                            p.ready = false;
                        }
                    }
                }
                "loadout" => {
                    let free = v["free"].as_bool().ok_or("Ungültige Kaufregel.")?;
                    let pair: [usize; 2] = serde_json::from_value(v["loadout"].clone())
                        .map_err(|_| "Ungültiges Waffenlayout.")?;
                    for (slot, index) in pair.iter().enumerate() {
                        if BALANCE
                            .get(*index)
                            .is_none_or(|item| item["slot"] != slot + 1)
                        {
                            return Err("Ungültige Slot-Auswahl.");
                        }
                    }
                    if pair != self.loadout || free != self.free {
                        self.loadout = pair;
                        self.free = free;
                        for p in &mut self.players {
                            p.ready = false;
                        }
                    }
                }
                "map" => {
                    let teams = self.mode == Mode::Teams;
                    let map = match (teams, v["map"].as_str()) {
                        (true, Some("sirocco")) => "sirocco",
                        (true, Some("nordkai")) => "nordkai",
                        (true, Some("zephyr")) => "zephyr",
                        (false, Some("frostwerk")) => "frostwerk",
                        (false, Some("momiji")) => "momiji",
                        (false, Some("pelagos")) => "pelagos",
                        (false, Some("random")) => "random",
                        _ => return Err("Karte für diesen Modus nicht verfügbar."),
                    };
                    let selected = if teams {
                        &mut self.team_map
                    } else {
                        &mut self.choice
                    };
                    if map != *selected {
                        *selected = map;
                        if map != "random" {
                            self.map = map;
                        }
                        for p in &mut self.players {
                            p.ready = false;
                        }
                    }
                }
                "plan" => {
                    let goal = v["goal"]
                        .as_u64()
                        .filter(|n| matches!(n, 2 | 3 | 5))
                        .ok_or("Wähle 2, 3 oder 5 Siege.")? as u8;
                    if self.goal != goal {
                        self.goal = goal;
                        for p in &mut self.players {
                            p.ready = false
                        }
                    }
                }
                "start" => {
                    if !self.mode.enough(self.players.len())
                        || !self.players.iter().all(|p| p.ready && p.expires.is_none())
                    {
                        return Err("Die Party muss vollständig und bereit sein.");
                    }
                    self.countdown(now);
                }
                _ => return Err("Unbekannte Aktion."),
            }
        }
        self.sync(code);
        Ok(())
    }
}
fn valid_emote(v: &Value) -> bool {
    v.get("emoteId")
        .is_none_or(|id| id.as_u64().is_some_and(|id| id <= 4))
}

fn valid_pose(v: &Value, min_z: f64) -> bool {
    v["z"]
        .as_f64()
        .is_some_and(|z| (min_z - 0.5..=21.5).contains(&z))
        && [("x", 16.5), ("y", 12.), ("yaw", 1e6), ("pitch", 1.65)]
            .iter()
            .all(|(k, max)| v[*k].as_f64().is_some_and(|n| n.abs() <= *max))
        && ["grounded", "slide", "silent", "sneak", "refill"]
            .iter()
            .all(|k| v.get(*k).is_none_or(Value::is_boolean))
        && valid_emote(v)
        && v.get("variant")
            .is_none_or(|id| id.as_u64().is_some_and(|id| id <= 2))
        && v.get("emoteTime")
            .is_none_or(|v| v.is_null() || v.as_f64().is_some_and(|n| (0.0..=8.).contains(&n)))
        && v.get("miss").is_none_or(|a| {
            a.as_array().is_some_and(|a| {
                (6..=33).contains(&a.len())
                    && a.len() % 3 == 0
                    && a.iter().all(|n| n.as_f64().is_some_and(|f| f.abs() < 200.))
            })
        })
        && v.get("surface")
            .is_none_or(|s| s.as_str().is_some_and(|s| s.len() <= 32))
        && ["steps", "stamp"].iter().all(|k| {
            v.get(*k)
                .is_none_or(|a| a.as_f64().is_some_and(|n| (0.0..=1e12).contains(&n)))
        })
        && ["draw", "fire", "reload", "aim", "crouch"].iter().all(|k| {
            v.get(*k)
                .is_none_or(|a| a.as_f64().is_some_and(|n| (0.0..=1.).contains(&n)))
        })
        && ["speed", "vertical", "land", "mantle", "strafe", "forward"]
            .iter()
            .all(|k| {
                v.get(*k)
                    .is_none_or(|a| a.as_f64().is_some_and(|n| n.abs() <= 100.))
            })
}

fn leave(rooms: &mut Rooms, code: &str, id: &str) {
    if let Some(room) = rooms.get_mut(code) {
        room.players.retain(|p| p.id != id);
        if room.players.is_empty() {
            rooms.remove(code);
        } else {
            room.lobby();
            room.sync(code)
        }
    }
}
#[cfg(test)]
fn request(rooms: &mut Rooms, party: &mut Option<String>, id: &str, tx: &Tx, v: Value) -> Outcome {
    request_in(0, rooms, party, id, tx, v)
}
fn request_in(
    shard: usize,
    rooms: &mut Rooms,
    party: &mut Option<String>,
    id: &str,
    tx: &Tx,
    v: Value,
) -> Outcome {
    match v["type"].as_str() {
        Some("ping") => {
            let _ = tx.try_send(
                json!({"type":"pong","at":v["at"],"controls":1,"packedInputs":true,"cosmetics":true}).to_string(),
            );
        }
        Some("leave") => {
            if let Some(code) = party.take() {
                leave(rooms, &code, id)
            }
            let _ = tx.try_send(json!({"type":"left"}).to_string());
        }
        Some("create" | "join") => {
            if v["type"] == "create" && rooms.len() >= directory::PER_SHARD {
                return Err("Server ausgelastet.");
            }
            if party.is_some() {
                return Err("Verlasse zuerst deine aktuelle Party.");
            }
            let name: String = v["name"]
                .as_str()
                .unwrap_or("")
                .trim()
                .chars()
                .filter(|c| !c.is_control())
                .take(20)
                .collect();
            if name.is_empty() {
                return Err("Bitte gib einen Namen ein.");
            }
            let code = if v["type"] == "create" {
                loop {
                    let code = directory::code(shard);
                    if !rooms.contains_key(&code) {
                        rooms.insert(code.clone(), Room::default());
                        break code;
                    }
                }
            } else {
                v["code"].as_str().unwrap_or("").trim().to_owned()
            };
            let room = rooms.get_mut(&code).ok_or("Party nicht gefunden.")?;
            if room.queued.is_some()
                || room.phase != "lobby"
                || room.players.len() >= room.mode.capacity()
            {
                return Err("Die Party ist voll.");
            }
            room.players.push(Player {
                account: None,
                ping: None,
                id: id.to_owned(),
                name,
                tx: tx.clone(),
                ready: false,
                rematch: false,
                hp: 100,
                shield: 100,
                score: 0,
                kills: 0,
                deaths: 0,
                dealt: 0,
                killer: None,
                streak: RoundStreak::default(),
                start: [0.; 3],
                preference: None,
                team: room.players.len(),
                authority: Authority::spawn([0.; 3], Instant::now()),
                token: token(),
                expires: None,
            });
            room.sync(&code);
            *party = Some(code);
        }
        _ => {
            let code = party.as_ref().ok_or("Keine aktive Party.")?;
            rooms.get_mut(code).ok_or("Party nicht gefunden.")?.handle(
                code,
                id,
                &v,
                Instant::now(),
            )?;
        }
    }
    Ok(())
}

fn resume(
    rooms: &mut Rooms,
    v: &Value,
    tx: &Tx,
    now: Instant,
) -> Result<(String, String), &'static str> {
    let error = "Sitzung abgelaufen.";
    let code = v["code"].as_str().ok_or(error)?;
    let room = rooms.get_mut(code).ok_or(error)?;
    let secret = v["token"].as_str().ok_or(error)?;
    let p = room
        .players
        .iter_mut()
        .find(|p| p.token == secret && p.expires.is_none_or(|t| t > now))
        .ok_or(error)?;
    p.token = token();
    p.tx = tx.clone();
    p.expires = None;
    let id = p.id.clone();
    let mut ack = p.authority.ack(room.round);
    ack["stock"] = p.authority.stock(now);
    room.sync(code);
    if room.phase == "live" {
        let _ = tx.try_send(ack.to_string());
    }
    Ok((code.to_string(), id))
}
fn disconnect(rooms: &mut Rooms, code: &str, id: &str, tx: &Tx, now: Instant) {
    if let Some(room) = rooms.get_mut(code)
        && let Some(p) = room
            .players
            .iter_mut()
            .find(|p| p.id == id && p.tx.same_channel(tx))
    {
        room.queued = None;
        p.expires = Some(now + RESUME);
        p.ready = false;
        p.rematch = false;
        room.sync(code);
    }
}
fn expire(rooms: &mut Rooms, now: Instant) {
    rooms.retain(|code, room| {
        let before = room.players.len();
        room.players.retain(|p| p.expires.is_none_or(|t| t > now));
        if room.players.is_empty() {
            return false;
        }
        if before != room.players.len() {
            room.lobby();
            room.sync(code)
        }
        room.tick(code, now);
        true
    })
}
async fn session(mut socket: WebSocket, rooms: Shared, account: Option<String>) {
    let (tx, mut rx) = mpsc::channel::<String>(64);
    let mut party: Option<String> = None;
    let mut id = format!("{:016x}", rand::random::<u64>());
    let mut heartbeat = tokio::time::interval(Duration::from_secs(2));
    let mut probe = None;
    let mut measured = None;
    let mut budget = kern_multiplayer::Budget::new(180, 120);
    loop {
        let outgoing = tokio::select! {
        _=heartbeat.tick()=>{
        if budget.idle()>Duration::from_secs(35){break}
        let nonce=rand::random::<[u8;8]>();
        probe=Some((nonce,Instant::now()));
        Message::Ping(nonce.to_vec().into())
        }
        Some(value)=rx.recv()=>Message::Text(value.into()),
        msg=socket.recv()=>{
        let Some(Ok(frame))=msg else{break};
        if !budget.admit(){break}
        match frame{
        Message::Close(_)=>break,
        Message::Pong(bytes)=>{
            if let Some((nonce,sent))=probe && bytes.as_ref()==nonce {
                probe=None;
                let sample=sent.elapsed().as_millis().min(500) as u64;
                measured=Some(measured.map_or(sample,|old:u64|(old*3+sample)/4));
            }
        }
        Message::Text(s)=>{
        let Ok(v)=serde_json::from_str::<Value>(&s) else{continue};
        let Some(v)=wire::expand(v) else{continue};
        let search=v["type"]=="queue";
        let (shard,mut locked)=if let Some(code)=party.as_mut(){
            rooms.locate(code,&id)
        }else if v["type"]=="create"{
            rooms.available()
        }else{
            let code=party.as_deref().or_else(||v["code"].as_str()).unwrap_or("");
            rooms.lookup(code)
        };
        if let Some(code)=&party && !locked.get(code).is_some_and(|room| room.players.iter().any(|p|p.id==id&&p.tx.same_channel(&tx))){break}
        if let Some(ms)=measured && v["type"]=="pose" && let Some(code)=&party &&
            let Some(p)=locked.get_mut(code).and_then(|r|r.players.iter_mut().find(|p|p.id==id)){
            p.authority.rtt(ms);
        }
        // Bind a seat and its reconnect token to the authenticated account.
        let joining=party.is_none() && matches!(v["type"].as_str(),Some("create"|"join"));
        if let Some(player)=account.as_ref() && party.is_none(){
            let room=v["code"].as_str().and_then(|code|locked.get(code.trim()));
            if v["type"]=="join" && room.is_some_and(|r|r.players.iter().any(|p|p.account.as_ref()==Some(player))){
                let _=tx.try_send(json!({"type":"error","message":"Konto bereits in der Party."}).to_string());
                continue
            }
            if v["type"]=="resume" && !room.is_some_and(|r|r.players.iter().any(|p|p.account.as_ref()==Some(player)&&v["token"]==p.token)){
                break
            }
        }
        let result=if party.is_none()&&v["type"]=="resume"{
            resume(&mut locked,&v,&tx,Instant::now()).map(|(code,old)|{party=Some(code);id=old;})
        }else{request_in(shard,&mut locked,&mut party,&id,&tx,v)};
        if joining && result.is_ok()
            && let Some(p)=party.as_ref().and_then(|code|locked.get_mut(code)).and_then(|r|r.players.iter_mut().find(|p|p.id==id)){
            p.account=account.clone();
        }
        drop(locked);
        if search && result.is_ok(){rooms.match_queue(Instant::now());}
        if let Err(message)=result{
        let _=tx.try_send(json!({"type":"error","message":message}).to_string());
        }
        }
        _=>{}
        }
        continue
        }
        };
        if !kern_multiplayer::send(&mut socket, outgoing).await {
            break;
        }
    }
    if let Some(mut code) = party {
        let mut locked = rooms.locate(&mut code, &id).1;
        disconnect(&mut locked, &code, &id, &tx, Instant::now())
    }
}
async fn upgrade(
    ws: WebSocketUpgrade,
    headers: axum::http::HeaderMap,
    State((rooms, gate)): State<(Shared, Arc<gate::Gate>)>,
) -> axum::response::Response {
    let account = if let Ok(key) = std::env::var("HOPRIFT_BRIDGE") {
        let player = headers
            .get("x-hoprift-player")
            .and_then(|v| v.to_str().ok());
        if key.len() < 32
            || headers
                .get("x-hoprift-bridge")
                .and_then(|v| v.to_str().ok())
                != Some(key.as_str())
            || player.is_none_or(str::is_empty)
        {
            return axum::http::StatusCode::FORBIDDEN.into_response();
        }
        player.map(str::to_owned)
    } else {
        None
    };
    let origin = headers.get("origin");
    if origin.is_some_and(|v| v.to_str().is_err())
        || !gate.allows(origin.and_then(|v| v.to_str().ok()))
    {
        return axum::http::StatusCode::FORBIDDEN.into_response();
    }
    let Ok(permit) = rooms.sessions.clone().try_acquire_owned() else {
        return axum::http::StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    kern_multiplayer::upgrade(ws).on_upgrade(move |s| async move {
        let _slot = permit;
        session(s, rooms, account).await
    })
}
#[tokio::main]
async fn main() {
    let rooms = Shared::default();
    let clock = rooms.clone();
    tokio::spawn(async move {
        let mut interval = kern_multiplayer::interval(Duration::from_millis(50));
        loop {
            interval.tick().await;
            let now = Instant::now();
            clock.sweep(now);
        }
    });
    let host = std::env::var("BIND_HOST").unwrap_or_else(|_| "127.0.0.1".into());
    let gate = gate::Gate::new(&host, std::env::var("RIPTIDE_ORIGIN").ok()).expect("Duellzugang");
    let app = Router::new()
        .route("/health", get(|| async { "ok" }))
        .route("/party-ws", get(upgrade))
        .with_state((rooms, Arc::new(gate)));
    let port = std::env::var("PORT").unwrap_or_else(|_| "8790".into());
    let listener = tokio::net::TcpListener::bind(format!("{host}:{port}"))
        .await
        .unwrap();
    println!("Riptide party on {}", listener.local_addr().unwrap());
    axum::serve(listener, app).await.unwrap();
}
#[cfg(test)]
mod tests;
