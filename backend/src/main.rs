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
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};
use tokio::sync::mpsc;

type Tx = mpsc::Sender<String>;
type Rooms = HashMap<String, Room>;
type Shared = Arc<Mutex<Rooms>>;
type Outcome = Result<(), &'static str>;
static BALANCE: std::sync::LazyLock<Vec<Value>> = std::sync::LazyLock::new(|| {
    serde_json::from_str(include_str!("../../balance.json")).expect("Invalid balance.json")
});

fn damage_at(item: &Value, distance: f64, head: bool) -> u16 {
    let start = item["falloffStart"].as_f64().unwrap();
    let end = item["falloffEnd"].as_f64().unwrap();
    let t = ((distance - start) / (end - start)).clamp(0., 1.);
    let points = item[if head { "head" } else { "body" }].as_f64().unwrap();
    (points * (1. - t * (1. - item["minFactor"].as_f64().unwrap()))).round() as u16
}

struct Player {
    ping: Option<u64>,
    id: String,
    name: String,
    tx: Tx,
    ready: bool,
    rematch: bool,
    hp: u16,
    shield: u16,
    score: u8,
    last_hit: Option<(Instant, usize, u8)>,
    last_pose: Option<Instant>,
    position: [f64; 3],
}
impl Player {
    fn reset(&mut self) {
        self.rematch = false;
        self.hp = 100;
        self.shield = 100;
        self.last_hit = None;
        self.last_pose = None;
    }
    fn send(&self, v: &Value) {
        let _ = self.tx.try_send(v.to_string());
    }
}
struct Room {
    third: bool,
    loadout: [usize; 2],
    free: bool,
    choice: &'static str,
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
            choice: "frostwerk",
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
    fn sync(&self, code: &str) {
        let Some(host) = self.players.first() else {
            return;
        };
        let players: Vec<_> = self
            .players
            .iter()
            .map(|p| json!({"id":p.id,"name":p.name,"ping":p.ping,"ready":p.ready,"rematch":p.rematch,"hp":p.hp,"shield":p.shield,"score":p.score}))
            .collect();
        for p in &self.players {
            p.send(&json!({"type":"state","third":self.third,"loadout":self.loadout,"free":self.free,"choice":self.choice,"map":self.map,"you":p.id,"host":host.id,"code":code,"players":players,"phase":self.phase,"round":self.round,"goal":self.goal,"winner":self.winner,"remaining":self.seconds*1000}));
        }
    }
    fn phase(&mut self, phase: &'static str, seconds: u64, now: Instant) {
        self.phase = phase;
        self.seconds = seconds;
        self.deadline = (seconds > 0).then(|| now + Duration::from_secs(seconds));
    }
    fn lobby(&mut self) {
        self.phase("lobby", 0, Instant::now());
        self.round = 0;
        self.winner = None;
        for p in &mut self.players {
            p.reset();
            p.ready = false;
            p.score = 0;
        }
    }
    fn countdown(&mut self, now: Instant) {
        if self.round == 0 && self.choice == "random" {
            self.map = if rand::random() {
                "momiji"
            } else {
                "frostwerk"
            };
        }
        self.round += 1;
        self.winner = None;
        for (i, p) in self.players.iter_mut().enumerate() {
            p.reset();
            p.position = [
                0.,
                0.,
                if (self.round as usize + i) % 2 == 1 {
                    17.
                } else {
                    -17.
                },
            ];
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
                if self.players.len() == 2 {
                    self.players[1 - i].send(&json!({"type":"latency","id":id,"ms":ms}));
                }
            }
            return Ok(());
        }
        if kind == "emote" {
            if self.phase == "lobby" && self.players.len() == 2 && v["on"].is_boolean() {
                self.players[1 - i].send(&json!({"type":"emote","on":v["on"]}));
            }
            return Ok(());
        }
        if kind == "pose" || kind == "hit" {
            if self.phase != "live" || v["round"] != self.round {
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
            if kind == "pose" {
                if !valid_pose(v)
                    || self.players[i]
                        .last_pose
                        .is_some_and(|last| now.duration_since(last) < Duration::from_millis(10))
                {
                    return Ok(());
                }
                self.players[i].last_pose = Some(now);
                self.players[i].position = ["x", "y", "z"].map(|k| v[k].as_f64().unwrap());
                let other = &self.players[1 - i];
                if other.tx.capacity() > 8 {
                    other.send(v)
                }
                return Ok(());
            }
            let Some(head) = v["head"].as_bool() else {
                return Ok(());
            };
            // Client determines contact. Only the server can change health, scores or rounds.
            let item = &BALANCE[index];
            let distance = self.players[i]
                .position
                .iter()
                .zip(self.players[1 - i].position)
                .map(|(a, b)| (a - b).powi(2))
                .sum::<f64>()
                .sqrt();
            let points = damage_at(item, distance, head);
            if points == 0 {
                return Ok(());
            }
            let interval = (item["interval"].as_f64().unwrap() * 1000.).round() as u128;
            let pulses = item["pulses"].as_u64().unwrap_or(1) as u8;
            let mut batch = (now, index, 1);
            if let Some((at, previous, count)) = self.players[i].last_hit {
                let delta = now.duration_since(at).as_millis();
                if previous == index && delta < 100 && count < pulses {
                    batch = (at, index, count + 1);
                } else if delta
                    < if previous == index {
                        interval.saturating_sub(18)
                    } else {
                        90
                    }
                {
                    return Ok(());
                }
            }
            self.players[i].last_hit = Some(batch);
            let opponent = &mut self.players[1 - i];
            let absorbed = opponent.shield.min(points);
            opponent.shield -= absorbed;
            let hp_damage = opponent.hp.min(points - absorbed);
            opponent.hp -= hp_damage;
            let killed = opponent.hp == 0;
            let hit = json!({
                "type":"hit", "by":id, "head":head, "killed":killed,
                "damage":absorbed + hp_damage, "shieldDamage":absorbed,
                "shieldBroken":absorbed > 0 && opponent.shield == 0,
                "shield":opponent.shield, "hp":opponent.hp,
                "sequence":v["sequence"].as_u64()
            });
            if killed {
                self.players[i].score += 1;
                self.winner = Some(id.to_owned());
                if self.players[i].score >= self.goal {
                    self.phase("finished", 0, now)
                } else {
                    self.phase("break", 3, now)
                }
            }
            for p in &self.players {
                p.send(&hit)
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
                if self.players.len() == 2 && self.players.iter().all(|p| p.rematch) {
                    self.round = 0;
                    for p in &mut self.players {
                        p.score = 0;
                    }
                    self.countdown(now);
                }
            }
        } else {
            if self.phase != "lobby" {
                return Err("Das Duell läuft bereits.");
            }
            match kind {
                "ready" => {
                    self.players[i].ready = v["ready"].as_bool().ok_or("Ungültige Zusage.")?
                }
                "camera" | "loadout" | "map" | "plan" | "start" if i != 0 => {
                    return Err("Nur der Host kann das Duell ändern oder starten.");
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
                    let map = match v["map"].as_str() {
                        Some("frostwerk") => "frostwerk",
                        Some("momiji") => "momiji",
                        Some("random") => "random",
                        _ => return Err("Unbekannte Karte."),
                    };
                    if map != self.choice {
                        self.choice = map;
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
                    if self.players.len() != 2 || !self.players.iter().all(|p| p.ready) {
                        return Err("Beide müssen bereit sein.");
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
fn valid_pose(v: &Value) -> bool {
    [
        ("x", 16.5),
        ("z", 21.5),
        ("y", 12.),
        ("yaw", 1e6),
        ("pitch", 3.2),
    ]
    .iter()
    .all(|(k, max)| v[*k].as_f64().is_some_and(|n| n.abs() <= *max))
        && [
            "aim", "fire", "reload", "speed", "vertical", "slide", "grounded", "sneak", "crouch",
            "strafe", "forward",
        ]
        .iter()
        .all(|k| {
            v.get(*k)
                .is_none_or(|a| a.is_boolean() || a.as_f64().is_some_and(|n| n.abs() <= 100.))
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
fn request(rooms: &mut Rooms, party: &mut Option<String>, id: &str, tx: &Tx, v: Value) -> Outcome {
    match v["type"].as_str() {
        Some("ping") => {
            let _ = tx.try_send(json!({"type":"pong","at":v["at"]}).to_string());
        }
        Some("leave") => {
            if let Some(code) = party.take() {
                leave(rooms, &code, id)
            }
            let _ = tx.try_send(json!({"type":"left"}).to_string());
        }
        Some("create" | "join") => {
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
                    let code = rand::random_range(100000..1000000).to_string();
                    if !rooms.contains_key(&code) {
                        rooms.insert(code.clone(), Room::default());
                        break code;
                    }
                }
            } else {
                v["code"].as_str().unwrap_or("").trim().to_owned()
            };
            let room = rooms.get_mut(&code).ok_or("Party nicht gefunden.")?;
            if room.players.len() >= 2 {
                return Err("Die Party ist voll.");
            }
            room.players.push(Player {
                ping: None,
                id: id.to_owned(),
                name,
                tx: tx.clone(),
                ready: false,
                rematch: false,
                hp: 100,
                shield: 100,
                score: 0,
                last_hit: None,
                last_pose: None,
                position: [0.; 3],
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

async fn session(mut socket: WebSocket, rooms: Shared) {
    let (tx, mut rx) = mpsc::channel::<String>(64);
    let mut party = None;
    let id = format!("{:016x}", rand::random::<u64>());
    let mut heartbeat = tokio::time::interval(Duration::from_secs(10));
    let mut last = Instant::now();
    loop {
        let outgoing = tokio::select! {
        _=heartbeat.tick()=>{
        if last.elapsed()>Duration::from_secs(35){break}
        Message::Ping(Default::default())
        }
        Some(value)=rx.recv()=>Message::Text(value.into()),
        msg=socket.recv()=>{
        let Some(Ok(frame))=msg else{break};
        last=Instant::now();
        match frame{
        Message::Close(_)=>break,
        Message::Text(s)=>{
        let Ok(v)=serde_json::from_str::<Value>(&s) else{continue};
        if let Err(message)=request(&mut rooms.lock().unwrap(),&mut party,&id,&tx,v){
        let _=tx.try_send(json!({"type":"error","message":message}).to_string());
        }
        }
        _=>{}
        }
        continue
        }
        };
        if !matches!(
            tokio::time::timeout(Duration::from_secs(4), socket.send(outgoing)).await,
            Ok(Ok(()))
        ) {
            break;
        }
    }
    if let Some(code) = party {
        leave(&mut rooms.lock().unwrap(), &code, &id)
    }
}
async fn upgrade(ws: WebSocketUpgrade, State(rooms): State<Shared>) -> impl IntoResponse {
    ws.max_frame_size(4096)
        .max_message_size(4096)
        .on_upgrade(move |s| session(s, rooms))
}
#[tokio::main]
async fn main() {
    let rooms = Shared::default();
    let clock = rooms.clone();
    tokio::spawn(async move {
        let mut interval = tokio::time::interval(Duration::from_millis(50));
        loop {
            interval.tick().await;
            let now = Instant::now();
            for (code, room) in clock.lock().unwrap().iter_mut() {
                room.tick(code, now)
            }
        }
    });
    let app = Router::new()
        .route("/health", get(|| async { "ok" }))
        .route("/party-ws", get(upgrade))
        .with_state(rooms);
    let host = std::env::var("BIND_HOST").unwrap_or_else(|_| "127.0.0.1".into());
    let port = std::env::var("PORT").unwrap_or_else(|_| "8790".into());
    let listener = tokio::net::TcpListener::bind(format!("{host}:{port}"))
        .await
        .unwrap();
    println!("Riptide party on {}", listener.local_addr().unwrap());
    axum::serve(listener, app).await.unwrap();
}
#[cfg(test)]
mod tests;
