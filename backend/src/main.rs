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
    sync::{Arc, Mutex},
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
    authority: Authority,
    token: String,
    expires: Option<Instant>,
}
impl Player {
    fn reset(&mut self) {
        self.rematch = false;
        self.hp = 100;
        self.shield = 100;
        self.authority = Authority::spawn([0.; 3], Instant::now());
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
            .map(|p| json!({"id":p.id,"name":p.name,"ping":p.ping,"connected":p.expires.is_none(),"ready":p.ready,"rematch":p.rematch,"hp":p.hp,"shield":p.shield,"score":p.score}))
            .collect();
        for p in &self.players {
            p.send(&json!({"type":"state","token":p.token,"third":self.third,"loadout":self.loadout,"free":self.free,"choice":self.choice,"map":self.map,"you":p.id,"host":host.id,"code":code,"players":players,"phase":self.phase,"round":self.round,"goal":self.goal,"winner":self.winner,"remaining":self.seconds*1000}));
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
            p.authority = Authority::spawn(
                [
                    0.,
                    0.,
                    if (self.round as usize + i) % 2 == 1 {
                        17.
                    } else {
                        -17.
                    },
                ],
                now,
            );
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
        if kind == "hit" {
            return Ok(());
        }
        if kind == "pose" || kind == "shot" {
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
                if !valid_pose(v) {
                    return Ok(());
                }
                let [sender, other] = self.players.get_disjoint_mut([i, 1 - i]).unwrap();
                let pose = sender
                    .authority
                    .step(v, self.map, now, index, &other.authority);
                if pose.is_some() && v["refill"] == true {
                    sender.authority.refill(index, now);
                }
                let mut ack = sender.authority.ack(self.round);
                ack["stock"] = sender.authority.stock(now);
                sender.send(&ack);
                if let Some(pose) = pose
                    && other.tx.capacity() > 8
                {
                    other.send(&pose)
                }
                return Ok(());
            }
            let [sender, opponent] = self.players.get_disjoint_mut([i, 1 - i]).unwrap();
            let Some((head, points)) =
                sender
                    .authority
                    .fire(&opponent.authority, v, self.map, now, index, self.third)
            else {
                return Ok(());
            };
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
                if self.players.len() == 2
                    && self
                        .players
                        .iter()
                        .all(|p| p.rematch && p.expires.is_none())
                {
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
                    if self.players.len() != 2
                        || !self.players.iter().all(|p| p.ready && p.expires.is_none())
                    {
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
        ("pitch", 1.65),
    ]
    .iter()
    .all(|(k, max)| v[*k].as_f64().is_some_and(|n| n.abs() <= *max))
        && ["grounded", "slide", "silent", "sneak", "refill"]
            .iter()
            .all(|k| v.get(*k).is_none_or(Value::is_boolean))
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
fn request_in(shard: usize, rooms: &mut Rooms, party: &mut Option<String>, id: &str, tx: &Tx, v: Value) -> Outcome {
    match v["type"].as_str() {
        Some("ping") => {
            let _ = tx.try_send(json!({"type":"pong","at":v["at"],"controls":1,"packedInputs":true}).to_string());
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
async fn session(mut socket: WebSocket, rooms: Shared) {
    let (tx, mut rx) = mpsc::channel::<String>(64);
    let mut party: Option<String> = None;
    let mut id = format!("{:016x}", rand::random::<u64>());
    let mut heartbeat = tokio::time::interval(Duration::from_secs(2));
    let mut probe = None;
    let mut measured = None;
    let mut last = Instant::now();
    let mut budget = 180_f64;
    loop {
        let outgoing = tokio::select! {
        _=heartbeat.tick()=>{
        if last.elapsed()>Duration::from_secs(35){break}
        let nonce=rand::random::<[u8;8]>();
        probe=Some((nonce,Instant::now()));
        Message::Ping(nonce.to_vec().into())
        }
        Some(value)=rx.recv()=>Message::Text(value.into()),
        msg=socket.recv()=>{
        let Some(Ok(frame))=msg else{break};
        budget=(budget+last.elapsed().as_secs_f64()*120.).min(180.)-1.;
        if budget<0.{break}
        last=Instant::now();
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
        let (shard,mut locked)=if party.is_none()&&v["type"]=="create"{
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
        let result=if party.is_none()&&v["type"]=="resume"{
            resume(&mut locked,&v,&tx,Instant::now()).map(|(code,old)|{party=Some(code);id=old;})
        }else{request_in(shard,&mut locked,&mut party,&id,&tx,v)};
        if let Err(message)=result{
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
        disconnect(&mut rooms.lookup(&code).1, &code, &id, &tx, Instant::now())
    }
}
async fn upgrade(
    ws: WebSocketUpgrade,
    headers: axum::http::HeaderMap,
    State((rooms, gate)): State<(Shared, Arc<gate::Gate>)>,
) -> axum::response::Response {
    let origin = headers.get("origin");
    if origin.is_some_and(|v| v.to_str().is_err())
        || !gate.allows(origin.and_then(|v| v.to_str().ok()))
    {
        return axum::http::StatusCode::FORBIDDEN.into_response();
    }
    let Ok(permit) = rooms.sessions.clone().try_acquire_owned() else {
        return axum::http::StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    ws.max_frame_size(4096)
        .max_message_size(4096)
        .on_upgrade(move |s| async move {
            let _slot = permit;
            session(s, rooms).await
        })
}
#[tokio::main]
async fn main() {
    let rooms = Shared::default();
    let clock = rooms.clone();
    tokio::spawn(async move {
        let mut interval = tokio::time::interval(Duration::from_millis(50));
        interval.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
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
