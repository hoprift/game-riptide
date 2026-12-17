use super::*;
use engine_core::shooter_motion::shooter_motion;
use engine_core::shooter_weapon::damage_at;
use std::collections::VecDeque;

struct Arena {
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
}

pub struct Authority {
    motion: [f64; 64],
    seq: u64,
    shot: u64,
    last_move: Instant,
    credit: f64,
    history: VecDeque<(Instant, Body)>,
    view: [f64; 3],
    held: usize,
    last_fire: Option<(Instant, usize, u64)>,
    magazines: Vec<(Instant, u64)>,
}

fn forward(yaw: f64, pitch: f64) -> [f64; 3] {
    [
        -yaw.sin() * pitch.cos(),
        pitch.sin(),
        -yaw.cos() * pitch.cos(),
    ]
}

impl Authority {
    pub fn spawn(feet: [f64; 3], now: Instant) -> Self {
        let mut motion = [0.; 64];
        motion[..3].copy_from_slice(&feet);
        motion[6] = 1.;
        Self {
            motion,
            seq: 0,
            shot: 0,
            last_move: now,
            credit: 0.1,
            history: VecDeque::from([(now, Body { feet, duck: 0. })]),
            view: [0., 0., if feet[2] < 0. { 1. } else { -1. }],
            held: 1,
            last_fire: None,
            magazines: vec![(now, 0); BALANCE.len()],
        }
    }
    pub fn ack(&self, round: u8) -> Value {
        json!({"type":"ack","round":round,"seq":self.seq,"motion":&self.motion[..34]})
    }
    pub fn step(&mut self, v: &Value, map: &str, now: Instant, index: usize) -> Option<Value> {
        let seq = v["seq"]
            .as_u64()
            .filter(|n| *n > self.seq && *n <= 9_007_199_254_740_991)?;
        let inputs = v["inputs"].as_array().filter(|a| a.len() <= 24)?;
        let arena = ARENAS.get(map)?;
        let mut p = self.motion;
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
            p[43] = arena.min_z;
            credit -= p[34];
            if credit < -1e-6 {
                // Acknowledge and discard the whole oversized batch. No partial movement.
                self.seq = seq;
                return None;
            }
            if !shooter_motion(&mut p, &arena.boxes) {
                return None;
            }
        }
        self.motion = p;
        self.last_move = now;
        self.credit = credit.max(0.);
        self.seq = seq;
        self.held = index;
        self.view = forward(v["yaw"].as_f64()?, v["pitch"].as_f64()?);
        self.history.push_back((
            now,
            Body {
                feet: [p[0], p[1], p[2]],
                duck: p[11],
            },
        ));
        while self.history.len() > 64 {
            self.history.pop_front();
        }
        let mut pose = v.clone();
        let data = pose.as_object_mut()?;
        data.remove("inputs");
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
        data.insert("grounded".into(), json!(p[6] != 0.));
        Some(pose)
    }
    fn rewind(&self, at: Instant) -> Body {
        self.history
            .iter()
            .rev()
            .find(|(t, _)| *t <= at)
            .unwrap_or(&self.history[0])
            .1
    }
    fn expend(&mut self, now: Instant, index: usize) -> bool {
        let item = &BALANCE[index];
        if let Some((at, previous, count)) = self.last_fire {
            let delta = now.saturating_duration_since(at).as_secs_f64();
            if previous == index && delta < 0.1 && count < item["pulses"].as_u64().unwrap_or(1) {
                self.last_fire = Some((at, index, count + 1));
                return true;
            }
            let interval = if previous == index {
                item["interval"].as_f64().unwrap()
            } else {
                item["draw"].as_f64().unwrap()
            };
            if delta + 0.018 < interval {
                return false;
            }
        }
        let (at, used) = &mut self.magazines[index];
        if now.saturating_duration_since(*at).as_secs_f64() >= item["reload"].as_f64().unwrap() {
            *used = 0
        }
        if item["melee"] != true && *used >= item["max"].as_u64().unwrap() {
            return false;
        }
        *used += 1;
        *at = now;
        self.last_fire = Some((now, index, 1));
        true
    }
    pub fn fire(
        &mut self,
        target: &Self,
        v: &Value,
        map: &str,
        now: Instant,
        index: usize,
        third: bool,
    ) -> Option<(bool, u16)> {
        let seq = v["sequence"]
            .as_u64()
            .filter(|s| *s > self.shot && *s <= 9_007_199_254_740_991)?;
        let mut dir: [f64; 3] = serde_json::from_value(v["direction"].clone()).ok()?;
        let length = dir[0].hypot(dir[1]).hypot(dir[2]);
        if !(0.98..=1.02).contains(&length) || self.held != index || self.motion[12] > 0. {
            return None;
        }
        for v in &mut dir {
            *v /= length
        }
        let dot: f64 = dir.iter().zip(self.view).map(|(a, b)| a * b).sum();
        if dot < if third { 0.6 } else { 0.95 } {
            return None;
        }
        self.shot = seq;
        if !self.expend(now, index) {
            return None;
        }
        let lag = v["lag"].as_f64().unwrap_or_default().clamp(0., 200.);
        let at = now
            .checked_sub(Duration::from_secs_f64(lag / 1000.))
            .unwrap_or(now);
        let victim = target.rewind(at);
        let [x, y, z] = victim.feet;
        let neck = y + 1.42 - 0.62 * victim.duck;
        let eye = [
            self.motion[0],
            self.motion[1] + 1.61 - 0.62 * self.motion[11],
            self.motion[2],
        ];
        let head = ray(
            eye,
            dir,
            &[x - 0.19, neck, z - 0.19, x + 0.19, neck + 0.39, z + 0.19],
        );
        let body = ray(eye, dir, &[x - 0.32, y, z - 0.32, x + 0.32, neck, z + 0.32]);
        let impact = head.min(body);
        if !impact.is_finite()
            || ARENAS
                .get(map)?
                .boxes
                .as_chunks::<6>()
                .0
                .iter()
                .any(|b| ray(eye, dir, b) <= impact)
        {
            return None;
        }
        let distance = (x - eye[0]).hypot(y - self.motion[1]).hypot(z - eye[2]);
        let item = &BALANCE[index];
        let head = head < body;
        let points = damage_at(
            item[if head { "head" } else { "body" }].as_f64()?,
            distance,
            item["falloffStart"].as_f64()?,
            item["falloffEnd"].as_f64()?,
            item["minFactor"].as_f64()?,
        );
        (points > 0).then_some((head, points))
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
