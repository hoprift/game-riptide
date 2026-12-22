use super::*;
#[path = "traversal.rs"]
mod traversal;
use engine_core::shooter_weapon::{damage_at, shooter_weapon};
use std::collections::VecDeque;

struct Arena {
    spawns: Vec<[f64; 3]>,
    boxes: Vec<f64>,
    min_z: f64,
}
static ARENAS: std::sync::LazyLock<HashMap<String, Arena>> = std::sync::LazyLock::new(|| {
    let source: HashMap<String, Value> =
        serde_json::from_str(include_str!("../maps.json")).unwrap();
    source
        .into_iter()
        .map(|(name, data)| {
            let boxes: Vec<f64> = serde_json::from_value(data["boxes"].clone()).unwrap();
            assert!(!boxes.is_empty() && boxes.len().is_multiple_of(6));
            (
                name,
                Arena {
                    spawns: serde_json::from_value(data["spawns"].clone()).unwrap(),
                    boxes,
                    min_z: data["minZ"].as_f64().unwrap(),
                },
            )
        })
        .collect()
});

#[derive(Clone, Copy, Default)]
struct Body {
    feet: [f64; 3],
    duck: f64,
    yaw: f64,
}

#[derive(Clone, Copy, Debug, PartialEq)]
enum Zone {
    Head,
    Torso,
    Arm,
    Leg,
}

impl Body {
    fn between(self, next: Self, f: f64) -> Self {
        let d = next.yaw - self.yaw;
        Self {
            feet: std::array::from_fn(|i| self.feet[i] + (next.feet[i] - self.feet[i]) * f),
            duck: self.duck + (next.duck - self.duck) * f,
            yaw: self.yaw + d.sin().atan2(d.cos()) * f,
        }
    }
    // Project the ray into the avatar frame. Keep the gaps between legs and below arms open.
    fn intersect(self, eye: [f64; 3], dir: [f64; 3]) -> Option<(Zone, f64)> {
        let (s, c) = self.yaw.sin_cos();
        let rotate = |[x, y, z]: [f64; 3]| [x * c - z * s, y, x * s + z * c];
        let o = rotate(std::array::from_fn(|i| eye[i] - self.feet[i]));
        let d = rotate(dir);
        let neck = 1.42 - 0.62 * self.duck;
        let hip = 0.78 - 0.40 * self.duck;
        let parts = [
            (
                Zone::Head,
                [-0.167, neck, -0.175, 0.167, neck + 0.39, 0.175],
            ),
            (Zone::Torso, [-0.215, hip, -0.155, 0.215, neck, 0.155]),
            (
                Zone::Arm,
                [-0.325, hip + 0.08, -0.21, -0.215, neck - 0.03, 0.13],
            ),
            (
                Zone::Arm,
                [0.215, hip + 0.08, -0.21, 0.325, neck - 0.03, 0.13],
            ),
            (Zone::Leg, [-0.205, 0., -0.145, -0.025, hip, 0.145]),
            (Zone::Leg, [0.025, 0., -0.145, 0.205, hip, 0.145]),
        ];
        parts
            .into_iter()
            .map(|(zone, b)| (zone, ray(o, d, &b)))
            .filter(|(_, t)| t.is_finite())
            .min_by(|a, b| a.1.total_cmp(&b.1))
    }
}

pub struct Authority {
    movement_boxes: Vec<f64>,
    motion: [f64; 64],
    seq: u64,
    shot: u64,
    last_move: Instant,
    credit: f64,
    history: VecDeque<(Instant, Body)>,
    view: [f64; 3],
    held: usize,
    next_fire: Instant,
    burst_count: u64,
    drawn: Instant,
    reload: Option<Instant>,
    used: Vec<u64>,
    delay: u64,
    aim: f64,
}

fn forward(yaw: f64, pitch: f64) -> [f64; 3] {
    [
        -yaw.sin() * pitch.cos(),
        pitch.sin(),
        -yaw.cos() * pitch.cos(),
    ]
}

impl Authority {
    pub fn min_z(map: &str) -> f64 {
        ARENAS[map].min_z
    }
    pub fn start(map: &str, side: usize, second: bool, spread: bool) -> [f64; 3] {
        let spawns = &ARENAS[map].spawns;
        if spawns.len() == 4 {
            return spawns[2 * side + usize::from(second)];
        }
        let offset = if !spread {
            0.
        } else if second {
            9.
        } else {
            -9.
        };
        let mut start = ARENAS[map].spawns[side];
        start[0] += offset;
        start
    }
    #[cfg(test)]
    pub fn step(
        &mut self,
        v: &Value,
        map: &str,
        now: Instant,
        index: usize,
        other: &Self,
    ) -> Option<Value> {
        self.step_many(v, map, now, index, &[other])
    }
    #[cfg(test)]
    pub fn fire(
        &mut self,
        other: &Self,
        v: &Value,
        map: &str,
        now: Instant,
        index: usize,
        third: bool,
    ) -> Option<(bool, u16)> {
        self.fire_many(&[(0, other)], v, map, now, index, third)?
            .pop()
            .map(|(_, head, points)| (head, points))
    }

    pub fn spawn(feet: [f64; 3], now: Instant) -> Self {
        let mut motion = [0.; 64];
        motion[..3].copy_from_slice(&feet);
        motion[6] = 1.;
        Self {
            movement_boxes: Vec::new(),
            motion,
            seq: 0,
            shot: 0,
            last_move: now,
            credit: 0.1,
            history: VecDeque::from([(
                now,
                Body {
                    feet,
                    duck: 0.,
                    yaw: 0.,
                },
            )]),
            view: [0., 0., if feet[2] < 0. { 1. } else { -1. }],
            held: 1,
            next_fire: now,
            burst_count: 0,
            drawn: now,
            reload: None,
            used: vec![0; BALANCE.len()],
            delay: 55,
            aim: 0.,
        }
    }
    pub fn ack(&self, round: u8) -> Value {
        json!({"type":"ack","round":round,"seq":self.seq,"motion":&self.motion[..34]})
    }
    pub fn step_many(
        &mut self,
        v: &Value,
        map: &str,
        now: Instant,
        index: usize,
        others: &[&Self],
    ) -> Option<Value> {
        let seq = v["seq"]
            .as_u64()
            .filter(|n| *n > self.seq && *n <= 9_007_199_254_740_991)?;
        let inputs = v["inputs"].as_array().filter(|a| a.len() <= 24)?;
        let arena = ARENAS.get(map)?;
        let yaw = v["yaw"].as_f64()?;
        let pitch = v["pitch"].as_f64()?;
        let mut aim = self.aim;
        let mut p = self.motion;
        // Same dynamic bounds as movement.js, only for motion, never for shot rays.
        self.movement_boxes.clear();
        for opponent in others {
            let [x, y, z, ..] = opponent.motion;
            let top = y + 1.8 - 0.62 * opponent.motion[11];
            self.movement_boxes
                .extend([x - 0.28, y, z - 0.28, x + 0.28, top, z + 0.28]);
        }
        self.movement_boxes.extend_from_slice(&arena.boxes);
        let mut credit =
            (self.credit + now.saturating_duration_since(self.last_move).as_secs_f64()).min(0.35);
        for values in inputs {
            let frame = values.as_array().filter(|a| a.len() == 9)?;
            for (dst, src) in p[34..43].iter_mut().zip(frame) {
                *dst = src.as_f64()?
            }
            if !(0.0..=0.15).contains(&p[34])
                || p[35].abs() > 1e6
                || !(0.0..=1.0).contains(&p[36])
                || p[37..39].iter().any(|x| x.abs() > 1.)
                || p[39..43].iter().any(|x| !matches!(*x, 0. | 1.))
            {
                return None;
            }
            if p[34] <= 0. || p[37].fract() != 0. || p[38].fract() != 0. {
                return None;
            }
            p[43] = arena.min_z;
            aim = if p[7] == 0.
                && p[8] == 0.
                && p[12] == 0.
                && self.reload.is_none()
                && now >= self.drawn
            {
                p[36].min(1. - (1. - aim) * (-16. * p[34]).exp())
            } else {
                0.
            };
            credit -= p[34];
            if credit < -1e-6 {
                // Acknowledge and discard the whole oversized batch. No partial movement.
                self.seq = seq;
                return None;
            }
            if !traversal::traverse(
                &mut p,
                &self.movement_boxes,
                BALANCE[index]["melee"] == true,
            ) {
                return None;
            }
        }
        self.motion = p;
        self.last_move = now;
        self.credit = credit.max(0.);
        self.seq = seq;
        self.settle(now);
        if self.held != index {
            self.burst_count = 0;
            self.reload = None;
            self.aim = 0.;
            if self.history.len() > 1 {
                self.drawn = now + Duration::from_secs_f64(BALANCE[index]["draw"].as_f64()?);
                self.next_fire = self.drawn;
            }
        } else {
            self.aim = aim
        }
        self.held = index;
        self.view = forward(yaw, pitch);
        self.history.push_back((
            now,
            Body {
                feet: [p[0], p[1], p[2]],
                duck: p[11],
                yaw,
            },
        ));
        while self.history.len() > 64 {
            self.history.pop_front();
        }
        // Copy only public animation fields, never the expanded input batch.
        let mut pose = Value::Object(
            v.as_object()?
                .iter()
                .filter(|(k, _)| {
                    matches!(
                        k.as_str(),
                        "type"
                            | "round"
                            | "index"
                            | "yaw"
                            | "pitch"
                            | "steps"
                            | "stamp"
                            | "fire"
                            | "aim"
                            | "surface"
                            | "draw"
                            | "land"
                            | "reload"
                            | "mantle"
                            | "strafe"
                            | "forward"
                            | "emoteTime"
                            | "emoteId"
                            | "variant"
                            | "miss"
                    )
                })
                .map(|(key, value)| (key.clone(), value.clone()))
                .collect(),
        );
        for (k, i) in [("sneak", 9), ("silent", 10), ("slide", 8)] {
            pose[k] = json!(p[i] != 0.);
        }
        let data = pose.as_object_mut()?;
        for (k, val) in [
            ("x", p[0]),
            ("y", p[1]),
            ("z", p[2]),
            ("vertical", p[4]),
            ("crouch", p[11]),
            ("speed", p[3].hypot(p[5])),
        ] {
            data.insert(k.into(), json!(val));
        }
        let capacity = BALANCE[index]["max"].as_u64().unwrap();
        data.insert(
            "reloadEmpty".into(),
            json!(capacity > 0 && self.used[index] == capacity),
        );
        if matches!(index, 8 | 12) {
            // Cosmetic only. The pose arrives before the corresponding shot.
            let next_right = self.used[index].is_multiple_of(2);
            let trigger = v["fire"].as_f64() == Some(1.);
            data.insert("rightShot".into(), json!(next_right == trigger));
        }
        data.insert("grounded".into(), json!(p[6] != 0.));
        Some(pose)
    }
    fn rewind(&self, at: Instant) -> Body {
        let mut previous = self.history[0];
        for &(t, body) in &self.history {
            if t > at {
                let span = t.duration_since(previous.0).as_secs_f64();
                if span <= 0. || at <= previous.0 {
                    return previous.1;
                }
                return previous
                    .1
                    .between(body, at.duration_since(previous.0).as_secs_f64() / span);
            }
            previous = (t, body);
        }
        previous.1
    }
    pub fn rtt(&mut self, ms: u64) {
        self.delay = (ms / 2 + 55).min(200)
    }
    fn settle(&mut self, now: Instant) {
        if self.reload.is_some_and(|end| now >= end) {
            self.used[self.held] = 0;
            self.reload = None;
        }
    }
    pub fn refill(&mut self, index: usize, now: Instant) {
        self.settle(now);
        if index == self.held
            && self.used[index] > 0
            && self.reload.is_none()
            && self.motion[12] == 0.
            && now >= self.drawn
        {
            let item = &BALANCE[index];
            let partial = self.used[index] < item["max"].as_u64().unwrap();
            let seconds = item["reload"].as_f64().unwrap() * if partial { 0.8 } else { 1. };
            self.reload = Some(now + Duration::from_secs_f64(seconds));
        }
    }
    // Called after the accepted trigger, not once per pellet.
    pub fn shot_cues(&self, index: usize) -> (bool, bool) {
        let no_scope = matches!(index, 3 | 7) && self.aim < 0.1;
        let item = &BALANCE[index];
        let last = item["melee"] != true && item["max"].as_u64() == Some(self.used[index]);
        (no_scope, last)
    }

    pub fn stock(&self, now: Instant) -> Value {
        let index = self.held;
        let left = self
            .reload
            .map(|end| end.saturating_duration_since(now).as_secs_f64())
            .unwrap_or_default();
        let used = if self.reload.is_some() && left == 0. {
            0
        } else {
            self.used[index]
        };
        json!({"index":index,"ammo":BALANCE[index]["max"].as_u64().unwrap()-used,"remaining":left,"sequence":self.shot})
    }
    fn expend(&mut self, now: Instant, index: usize) -> bool {
        self.settle(now);
        let item = &BALANCE[index];
        if now < self.drawn
            || self.reload.is_some()
            || now + Duration::from_millis(18) < self.next_fire
        {
            return false;
        }
        if item["melee"] != true {
            if self.used[index] >= item["max"].as_u64().unwrap() {
                return false;
            }
            self.used[index] += 1;
        }
        // Carry early arrivals forward, so jitter tolerance cannot raise sustained fire rate.
        let mut interval = item["interval"].as_f64().unwrap();
        if let Some(size) = item["burst"].as_u64() {
            let pause = item["burstDelay"].as_f64().unwrap();
            if now >= self.next_fire + Duration::from_secs_f64(pause) {
                self.burst_count = 0;
            }
            self.burst_count += 1;
            if self.burst_count == size {
                self.burst_count = 0;
                interval = pause;
            }
        }
        self.next_fire = self.next_fire.max(now) + Duration::from_secs_f64(interval);
        true
    }
    pub fn fire_many(
        &mut self,
        targets: &[(usize, &Self)],
        v: &Value,
        map: &str,
        now: Instant,
        index: usize,
        _third: bool,
    ) -> Option<Vec<(usize, bool, u16)>> {
        let seq = v["sequence"]
            .as_u64()
            .filter(|s| *s > self.shot && *s <= 9_007_199_254_740_991)?;
        let mut dir: [f64; 3] = serde_json::from_value(v["direction"].clone()).ok()?;
        let length = dir[0].hypot(dir[1]).hypot(dir[2]);
        if !(0.98..=1.02).contains(&length)
            || self.held != index
            || self.motion[12] > 0.
            || self.seq == 0
        {
            return None;
        }
        for v in &mut dir {
            *v /= length
        }
        let dot: f64 = dir.iter().zip(self.view).map(|(a, b)| a * b).sum();
        if dot < 0.97 {
            return None;
        }
        self.shot = seq;
        if !self.expend(now, index) {
            return None;
        }
        let at = now
            .checked_sub(Duration::from_millis(self.delay))
            .unwrap_or(now);
        let victims: Vec<_> = targets.iter().map(|(i, t)| (*i, t.rewind(at))).collect();
        let eye = [
            self.motion[0],
            self.motion[1] + 1.61 - 0.62 * self.motion[11],
            self.motion[2],
        ];
        let item = &BALANCE[index];
        let mut spread = [
            item["hip"].as_f64()?,
            item["focused"].as_f64()?,
            self.aim,
            self.motion[3].hypot(self.motion[5]),
            self.motion[6],
            self.motion[9],
            if item["melee"] == true { 1. } else { 0. },
        ];
        if !shooter_weapon(3, &mut spread) {
            return None;
        }
        let mut hits: Vec<(usize, bool, u16)> = Vec::new();
        for _ in 0..item["pulses"].as_u64().unwrap_or(1) {
            let mut sample = [
                dir[0],
                dir[1],
                dir[2],
                spread[0],
                rand::random(),
                rand::random(),
            ];
            if !shooter_weapon(4, &mut sample) {
                return None;
            }
            let ray_dir = [sample[0], sample[1], sample[2]];
            let Some((seat, victim, zone, impact)) = victims
                .iter()
                .filter_map(|(seat, victim)| {
                    victim
                        .intersect(eye, ray_dir)
                        .map(|(zone, d)| (*seat, victim, zone, d))
                })
                .min_by(|a, b| a.3.total_cmp(&b.3))
            else {
                continue;
            };
            if ARENAS
                .get(map)?
                .boxes
                .as_chunks::<6>()
                .0
                .iter()
                .any(|b| ray(eye, ray_dir, b) <= impact)
            {
                continue;
            }
            let critical = zone == Zone::Head && item["melee"] != true;
            let [x, y, z] = victim.feet;
            let distance = (x - eye[0]).hypot(y - self.motion[1]).hypot(z - eye[2]);
            let points = damage_at(
                item[if critical { "head" } else { "body" }].as_f64()?,
                distance,
                item["falloffStart"].as_f64()?,
                item["falloffEnd"].as_f64()?,
                item["minFactor"].as_f64()?,
            );
            if points > 0 {
                if let Some(hit) = hits.iter_mut().find(|h| h.0 == seat) {
                    hit.1 |= critical;
                    hit.2 += points;
                } else {
                    hits.push((seat, critical, points))
                }
            }
        }
        Some(hits)
    }
}

fn ray(origin: [f64; 3], dir: [f64; 3], b: &[f64]) -> f64 {
    let (mut near, mut far) = (0.0_f64, f64::INFINITY);
    for a in 0..3 {
        if dir[a].abs() < 1e-10 {
            if origin[a] < b[a] || origin[a] > b[a + 3] {
                return f64::INFINITY;
            }
            continue;
        }
        let lo = (b[a] - origin[a]) / dir[a];
        let hi = (b[a + 3] - origin[a]) / dir[a];
        near = near.max(lo.min(hi));
        far = far.min(lo.max(hi));
        if far < near {
            return f64::INFINITY;
        }
    }
    near
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn oriented_zones_and_gaps() {
        let b = Body::default();
        let hit = |b: Body, x, y| b.intersect([x, y, 2.], [0., 0., -1.]).map(|(z, _)| z);
        assert_eq!(hit(b, 0., 1.61), Some(Zone::Head));
        assert_eq!(hit(b, 0., 1.1), Some(Zone::Torso));
        for sign in [-1., 1.] {
            assert_eq!(hit(b, sign * 0.28, 1.15), Some(Zone::Arm));
            assert_eq!(hit(b, sign * 0.12, 0.36), Some(Zone::Leg));
        }
        assert_eq!(hit(b, 0., 0.42), None);
        assert_eq!(hit(b, 0.2, 1.6), None);
        assert_eq!(hit(Body { duck: 1., ..b }, 0., 1.61), None);
        assert_eq!(
            hit(
                Body {
                    yaw: std::f64::consts::FRAC_PI_2,
                    ..b
                },
                0.28,
                1.15
            ),
            None
        );
    }
    #[test]
    fn interpolate_and_cap_rewind() {
        let now = Instant::now();
        let mut a = Authority::spawn([0.; 3], now);
        a.history[0].1.yaw = 3.;
        a.history.push_back((
            now + Duration::from_millis(100),
            Body {
                feet: [2., 0., 0.],
                duck: 1.,
                yaw: -3.,
            },
        ));
        let body = a.rewind(now + Duration::from_millis(50));
        assert_eq!(body.feet[0], 1.);
        assert_eq!(body.duck, 0.5);
        assert!(body.yaw.cos() < -0.999);
        a.rtt(80);
        assert_eq!(a.delay, 95);
        a.rtt(9999);
        assert_eq!(a.delay, 200);
    }
    #[test]
    fn reload_deadlines_follow_server_stock() {
        let now = Instant::now();
        for (used, millis) in [(1, 1320), (30, 1650)] {
            let mut a = Authority::spawn([0.; 3], now);
            a.held = 1;
            a.used[1] = used;
            a.refill(1, now);
            let end = now + Duration::from_millis(millis);
            assert_eq!(a.reload, Some(end));
            assert!(!a.expend(end - Duration::from_millis(1), 1));
            assert!(a.expend(end, 1));
            assert_eq!(a.used[1], 1);
        }
    }

    #[test]
    fn one_pump_trigger_and_interrupted_reload() {
        let now = Instant::now();
        let mut a = Authority::spawn([0., 0., 17.], now);
        let b = Authority::spawn([0., 0., 15.5], now);
        let mut pose = json!({"seq":1,"inputs":[],"yaw":0.0,"pitch":-0.30,"damage":999});
        assert!(
            a.step(&pose, "momiji", now, 4, &b)
                .unwrap()
                .get("damage")
                .is_none()
        );
        let mut v = json!({"sequence":1,"direction":[0.,-0.30,-0.95394]});
        assert_eq!(a.fire(&b, &v, "momiji", now, 4, false), Some((false, 200)));
        v["sequence"] = json!(2);
        assert_eq!(a.fire(&b, &v, "momiji", now, 4, false), None);
        a.refill(4, now);
        assert!(a.reload.is_some());
        pose["seq"] = json!(2);
        a.step(&pose, "momiji", now, 1, &b).unwrap();
        assert!(a.reload.is_none());
        a.settle(now + Duration::from_secs(3));
        assert_eq!(a.used[4], 1);
    }
    #[test]
    fn shot_cues_use_authoritative_focus_and_ammo() {
        let mut a = Authority::spawn([0.; 3], Instant::now());
        assert_eq!(a.shot_cues(3), (true, false));
        assert_eq!(a.shot_cues(7), (true, false));
        assert_eq!(a.shot_cues(1), (false, false));
        assert_eq!(a.shot_cues(5), (false, false));
        a.aim = 0.9;
        a.used[3] = BALANCE[3]["max"].as_u64().unwrap();
        assert_eq!(a.shot_cues(3), (false, true));
    }

    #[test]
    fn new_weapons_track_stock_and_cadence() {
        for (index, capacity) in [
            (6, 32),
            (7, 15),
            (8, 24),
            (9, 15),
            (10, 27),
            (11, 6),
            (12, 2),
        ] {
            let now = Instant::now();
            let mut a = Authority::spawn([0., 0., 17.], now);
            let b = Authority::spawn([0., 0., 15.5], now);
            let pose = json!({"seq":1,"inputs":[],"yaw":0.0,"pitch":0.0,"fire":1.0});
            let packet = a.step(&pose, "momiji", now, index, &b).unwrap();
            assert_eq!(packet.get("rightShot").is_some(), matches!(index, 8 | 12));
            if index == 8 {
                assert_eq!(packet["rightShot"], true);
            }
            assert!(a.expend(now, index));
            assert!(!a.expend(now, index));
            assert_eq!(a.stock(now)["ammo"], capacity - 1);
            a.refill(index, now);
            a.settle(now + Duration::from_secs(3));
            assert_eq!(a.stock(now)["ammo"], capacity);
        }
    }

    #[test]
    fn famas_enforces_pause_after_three_shots() {
        let now = Instant::now();
        let mut a = Authority::spawn([0.; 3], now);
        for ms in [0, 64, 128] {
            assert!(a.expend(now + Duration::from_millis(ms), 10));
        }
        assert!(!a.expend(now + Duration::from_millis(192), 10));
        assert!(a.expend(now + Duration::from_millis(448), 10));
        assert_eq!(a.used[10], 4);
    }

    #[test]
    fn sprint_stops_at_opponent() {
        let now = Instant::now();
        let mut a = Authority::spawn([0., 0., 17.], now);
        let b = Authority::spawn([0., 0., 15.5], now);
        let frame = [0.1, 0., 0., 0., -1., 0., 0., 0., 1.];
        let pose = json!({"seq":1,"inputs":[frame,frame,frame],"yaw":0.,"pitch":0.});
        a.step(&pose, "momiji", now + Duration::from_millis(300), 1, &b)
            .unwrap();
        assert!((a.motion[2] - 16.12).abs() < 0.0001);
    }
    #[test]
    fn reject_invalid_batches_atomically() {
        let now = Instant::now();
        let mut a = Authority::spawn([0., 0., 17.], now);
        for (i, n) in [(0, 0.), (1, 1e9), (2, 1.1), (3, 0.5), (4, -2.), (7, 2.)] {
            let frame = [0.01, 0., 0., 1., 0., 0., 0., 0., 0.];
            let mut bad = frame;
            bad[i] = n;
            let pose = json!({"seq":1,"inputs":[frame,bad],"yaw":0.,"pitch":0.});
            assert!(
                a.step(&pose, "momiji", now, 1, &Authority::spawn([0.; 3], now))
                    .is_none()
            );
            assert_eq!(a.seq, 0);
            assert_eq!(a.motion[2], 17.);
        }
    }
}
