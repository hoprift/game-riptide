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

    // A matched party can move to another shard. Only stale routes need a scan.
    pub fn locate(&self, code: &mut String, id: &str) -> (usize, MutexGuard<'_, Rooms>) {
        let current = self.lookup(code);
        if current
            .1
            .get(code)
            .is_some_and(|r| r.players.iter().any(|p| p.id == id))
        {
            return current;
        }
        drop(current);
        for (i, group) in self.groups.iter().enumerate() {
            let rooms = group.lock().unwrap();
            if let Some((new, _)) = rooms
                .iter()
                .find(|(_, r)| r.players.iter().any(|p| p.id == id))
            {
                code.clone_from(new);
                return (i, rooms);
            }
        }
        self.lookup(code)
    }

    pub fn match_queue(&self, now: Instant) {
        use super::Mode;
        // Acquire shards in index order only on admission, never per simulation tick.
        let mut locks: Vec<_> = self.groups.iter().map(|g| g.lock().unwrap()).collect();
        let mut waiting = Vec::new();
        for (i, rooms) in locks.iter().enumerate() {
            for (code, room) in rooms.iter() {
                if let Some(at) = room.queued {
                    waiting.push((at, i, code.clone()));
                }
            }
        }
        waiting.sort();
        for (index, (_, shard, code)) in waiting.iter().enumerate() {
            let host = &locks[*shard][code];
            let mut size = host.players.len();
            let mut selected = vec![];
            let mut accounts: Vec<_> = host
                .players
                .iter()
                .filter_map(|p| p.account.as_ref())
                .collect();
            for (_, other, key) in &waiting[index + 1..] {
                let guest = &locks[*other][key];
                if guest.mode != host.mode
                    || size + guest.players.len() > host.mode.capacity()
                    || guest
                        .players
                        .iter()
                        .filter_map(|p| p.account.as_ref())
                        .any(|a| accounts.contains(&a))
                {
                    continue;
                }
                accounts.extend(guest.players.iter().filter_map(|p| p.account.as_ref()));
                size += guest.players.len();
                selected.push((*other, key));
                if host.mode.enough(size) {
                    break;
                }
            }
            if selected.is_empty() || !host.mode.enough(size) {
                continue;
            }
            let mut room = locks[*shard].remove(code).unwrap();
            room.queued = None;
            // Pairs occupy one whole team, singles fill the remaining slots.
            for (other, key) in selected {
                let mut group = locks[other].remove(key).unwrap();
                if group.players.len() == 2 {
                    std::mem::swap(&mut group.players, &mut room.players);
                }
                room.players.append(&mut group.players);
            }
            for (i, p) in room.players.iter_mut().enumerate() {
                p.preference = (room.mode == Mode::Teams).then_some(i / 2);
            }
            room.countdown(now);
            room.sync(code);
            locks[*shard].insert(code.clone(), room);
            break;
        }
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
    fn public_duel_and_ffa_use_separate_queues() {
        let dir = Directory::default();
        let (tx, _rx) = tokio::sync::mpsc::channel(128);
        let mut codes = vec![];
        for (name, mode) in [("a", "1v1"), ("b", "ffa"), ("c", "ffa"), ("d", "1v1")] {
            let (i, mut rooms) = dir.available();
            let mut party = None;
            request_in(
                i,
                &mut rooms,
                &mut party,
                name,
                &tx,
                serde_json::json!({"type":"create","name":name}),
            )
            .unwrap();
            let code = party.unwrap();
            let room = rooms.get_mut(&code).unwrap();
            room.handle(
                &code,
                name,
                &serde_json::json!({"type":"mode","mode":mode}),
                Instant::now(),
            )
            .unwrap();
            room.handle(
                &code,
                name,
                &serde_json::json!({"type":"queue"}),
                Instant::now(),
            )
            .unwrap();
            codes.push(code);
            drop(rooms);
            dir.match_queue(Instant::now());
        }
        for (i, id, other) in [(0, "a", "d"), (1, "b", "c")] {
            let rooms = dir.locate(&mut codes[i], id).1;
            let room = &rooms[&codes[i]];
            assert_eq!(room.phase, "countdown");
            assert!(room.players.iter().any(|p| p.id == other));
        }
    }

    #[test]
    fn public_teams_cancel_and_move_whole_groups() {
        let dir = Directory::default();
        let (tx, _rx) = tokio::sync::mpsc::channel(128);
        let mut codes = vec![];
        for name in ["a", "b", "c"] {
            let (i, mut rooms) = dir.available();
            let mut party = None;
            let mut send =
                |id: &str, msg| request_in(i, &mut rooms, &mut party, id, &tx, msg).unwrap();
            send(name, serde_json::json!({"type":"create","name":name}));
            send(name, serde_json::json!({"type":"mode","mode":"2v2"}));
            let code = party.unwrap();
            if name == "b" {
                request_in(
                    i,
                    &mut rooms,
                    &mut None,
                    "d",
                    &tx,
                    serde_json::json!({"type":"join","name":"d","code":code}),
                )
                .unwrap();
            }
            let room = rooms.get_mut(&code).unwrap();
            room.handle(
                &code,
                name,
                &serde_json::json!({"type":"queue"}),
                Instant::now(),
            )
            .unwrap();
            if name == "a" {
                room.handle(
                    &code,
                    name,
                    &serde_json::json!({"type":"cancelQueue"}),
                    Instant::now(),
                )
                .unwrap();
            }
            codes.push(code);
        }
        dir.match_queue(Instant::now());
        let code = &codes[0];
        let mut rooms = dir.lookup(code).1;
        let room = rooms.get_mut(code).unwrap();
        assert_eq!(room.phase, "lobby");
        room.handle(
            code,
            "a",
            &serde_json::json!({"type":"queue"}),
            Instant::now(),
        )
        .unwrap();
        drop(rooms);
        dir.match_queue(Instant::now());
        let rooms = dir.locate(&mut codes[2], "c").1;
        let room = &rooms[&codes[2]];
        assert_eq!(room.phase, "countdown");
        assert_eq!(room.players.len(), 4);
        let team = |id: &str| room.players.iter().find(|p| p.id == id).unwrap().team;
        assert_eq!(team("b"), team("d"));
        assert_ne!(team("b"), team("c"));
    }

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
