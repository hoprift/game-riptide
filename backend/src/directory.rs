use super::{Rooms, expire};
use std::sync::{
    Arc, Mutex, MutexGuard,
    atomic::{AtomicUsize, Ordering},
};
use std::time::Instant;
use tokio::sync::Semaphore;

const GROUPS: usize = 16;
pub const PER_SHARD: usize = 512 / GROUPS;
// Two seats per room plus transient joins and reconnects.
const CONNECTIONS: usize = 512 * 2 + 128;

pub struct Directory {
    groups: [Mutex<Rooms>; GROUPS],
    next: AtomicUsize,
    pub sessions: Arc<Semaphore>,
}
impl Default for Directory {
    fn default() -> Self {
        Self {
            groups: Default::default(),
            next: AtomicUsize::new(rand::random_range(0..GROUPS)),
            sessions: Arc::new(Semaphore::new(CONNECTIONS)),
        }
    }
}

// 900,000 six-digit codes split evenly into disjoint sets.
pub fn code(group: usize) -> String {
    (100000 + rand::random_range(0..900000 / GROUPS) * GROUPS + group).to_string()
}

impl Directory {
    pub fn lookup(&self, code: &str) -> (usize, MutexGuard<'_, Rooms>) {
        let group = code.trim().parse::<usize>().unwrap_or_default() % GROUPS;
        (group, self.groups[group].lock().unwrap())
    }

    pub fn available(&self) -> (usize, MutexGuard<'_, Rooms>) {
        let start = self.next.fetch_add(1, Ordering::Relaxed) % GROUPS;
        for i in 0..GROUPS {
            let group = (start + i) % GROUPS;
            let rooms = self.groups[group].lock().unwrap();
            // The caller checks capacity under the same lock before inserting.
            if rooms.len() < PER_SHARD || i == GROUPS - 1 {
                return (group, rooms);
            }
        }
        unreachable!()
    }

    // Export only aggregates. Never expose room codes or player identities.
    pub fn readings(&self) -> serde_json::Value {
        let (mut active, mut players, mut ping, mut samples) = (0, 0, 0_u64, 0_u64);
        for shard in &self.groups {
            let rooms = shard.lock().unwrap();
            for room in rooms.values() {
                if matches!(room.phase, "live" | "break" | "countdown") {
                    active += 1;
                }
                for player in room.players.iter().filter(|p| p.expires.is_none()) {
                    players += 1;
                    if let Some(value) = player.ping {
                        ping += value;
                        samples += 1;
                    }
                }
            }
        }
        let mut stats = serde_json::json!({"active":active,"clients":players});
        if samples > 0 {
            stats["ping"] = serde_json::json!(ping as f64 / samples as f64);
        }
        stats
    }

    pub fn sweep(&self, now: Instant) {
        for group in &self.groups {
            let mut rooms = group.lock().unwrap();
            if !rooms.is_empty() {
                expire(&mut rooms, now)
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{Room, request_in};
    use std::time::Instant;
    #[test]
    fn distribution_join_and_independent_locks() {
        let dir = Directory::default();
        let (tx, _rx) = tokio::sync::mpsc::channel(128);
        let mut seen = std::collections::HashSet::new();
        for _ in 0..GROUPS {
            let (i, mut rooms) = dir.available();
            assert!(seen.insert(i));
            let mut party = None;
            request_in(
                i,
                &mut rooms,
                &mut party,
                "a",
                &tx,
                serde_json::json!({"type":"create","name":"One"}),
            )
            .unwrap();
            drop(rooms);
            let code = party.unwrap();
            assert_eq!(code.len(), 6);
            let (j, mut rooms) = dir.lookup(&format!(" {code} "));
            assert_eq!(j, i);
            assert!(dir.groups[(i + 1) % GROUPS].try_lock().is_ok());
            request_in(
                j,
                &mut rooms,
                &mut None,
                "b",
                &tx,
                serde_json::json!({"type":"join","name":"Two","code":code}),
            )
            .unwrap();
            assert_eq!(rooms[&code].players.len(), 2);
        }
    }
    #[test]
    fn capacity_is_reclaimed_and_connection_permits_return() {
        let dir = Directory::default();
        for g in &dir.groups {
            for i in 0..PER_SHARD {
                g.lock().unwrap().insert(i.to_string(), Room::default());
            }
        }
        let (tx, _) = tokio::sync::mpsc::channel(1);
        let (i, mut full) = dir.available();
        assert!(
            request_in(
                i,
                &mut full,
                &mut None,
                "a",
                &tx,
                serde_json::json!({"type":"create","name":"A"})
            )
            .is_err()
        );
        drop(full);
        dir.groups[3].lock().unwrap().clear();
        assert_eq!(dir.available().0, 3);
        dir.sweep(Instant::now());
        assert!(dir.groups.iter().all(|g| g.lock().unwrap().is_empty()));
        let held = dir.sessions.try_acquire_many(CONNECTIONS as u32).unwrap();
        assert!(dir.sessions.try_acquire().is_err());
        drop(held);
        assert_eq!(dir.sessions.available_permits(), CONNECTIONS);
    }
}
