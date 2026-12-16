use super::*;

fn pair() -> (Rooms, String, mpsc::Receiver<String>) {
    let mut rooms = Rooms::default();
    let (tx, rx) = mpsc::channel(128);
    let mut key = None;
    request(
        &mut rooms,
        &mut key,
        "a",
        &tx,
        json!({"type":"create","name":"One"}),
    )
    .unwrap();
    let code = key.unwrap();
    assert_eq!(code.len(), 6);
    let join = json!({"type":"join","name":"Two","code":code});
    request(&mut rooms, &mut None, "b", &tx, join.clone()).unwrap();
    assert!(request(&mut rooms, &mut None, "c", &tx, join).is_err());
    (rooms, code, rx)
}

#[test]
fn ready_and_host_transfer() {
    let (mut rooms, code, _rx) = pair();
    let r = rooms.get_mut(&code).unwrap();
    let now = Instant::now();
    let ready = json!({"type":"ready","ready":true});
    let start = json!({"type":"start"});
    r.handle(&code, "a", &ready, now).unwrap();
    assert!(r.handle(&code, "a", &start, now).is_err());
    r.handle(&code, "b", &ready, now).unwrap();
    assert!(r.handle(&code, "b", &start, now).is_err());
    r.handle(&code, "a", &json!({"type":"plan","goal":5}), now)
        .unwrap();
    assert!(r.players.iter().all(|p| !p.ready));
    for id in ["a", "b"] {
        r.handle(&code, id, &ready, now).unwrap();
    }
    r.handle(&code, "a", &start, now).unwrap();
    leave(&mut rooms, &code, "a");
    assert_eq!(rooms[&code].players[0].id, "b");
    assert_eq!(rooms[&code].phase, "lobby");
    assert!(!rooms[&code].players[0].ready);
    leave(&mut rooms, &code, "b");
    assert!(rooms.is_empty());
}

#[test]
fn match_and_rematch() {
    let (mut rooms, code, mut rx) = pair();
    let r = rooms.get_mut(&code).unwrap();
    let now = Instant::now();
    let at = |s| now + Duration::from_secs(s);
    r.handle(&code, "a", &json!({"type":"plan","goal":2}), now)
        .unwrap();
    for id in ["a", "b"] {
        r.handle(&code, id, &json!({"type":"ready","ready":true}), now)
            .unwrap();
    }
    r.handle(&code, "a", &json!({"type":"start"}), now).unwrap();
    let hit = json!({"type":"hit","round":1,"index":1,"head":false});
    r.handle(&code, "a", &hit, now).unwrap();
    assert_eq!(r.players[1].shield, 100);
    r.tick(&code, at(3));
    let pose = json!({"type":"pose","round":1,"x":1,"y":0,"z":2,"yaw":0,"pitch":0,"index":1});
    while rx.try_recv().is_ok() {}
    r.handle(&code, "a", &pose, at(3)).unwrap();
    assert_eq!(
        serde_json::from_str::<Value>(&rx.try_recv().unwrap()).unwrap(),
        pose
    );
    assert!(rx.try_recv().is_err());
    for _ in 0..3 {
        r.handle(&code, "a", &hit, at(3)).unwrap();
    }
    assert_eq!((r.players[1].shield, r.players[1].hp), (66, 100));
    let head = json!({"head":true,"type":"hit","round":1,"index":1});
    for t in 4..=6 {
        r.handle(&code, "a", &head, at(t)).unwrap();
    }
    assert_eq!(r.phase, "break");
    assert_eq!(r.players[0].score, 1);
    r.tick(&code, at(9));
    assert_eq!(r.phase, "countdown");
    assert_eq!(r.round, 2);
    r.tick(&code, at(12));
    r.handle(&code, "a", &hit, at(12)).unwrap();
    assert_eq!((r.players[1].shield, r.players[1].hp), (100, 100));
    let pump = json!({"type":"hit","round":2,"index":4,"head":false});
    r.handle(&code, "a", &pump, at(12)).unwrap();
    assert_eq!(r.players[1].shield, 100);
    r.players[0].position = [0., 0., 15.];
    for t in [13, 14] {
        for _ in 0..BALANCE[4]["pulses"].as_u64().unwrap() {
            r.handle(&code, "a", &pump, at(t)).unwrap();
        }
    }
    assert_eq!(r.phase, "finished");
    assert_eq!(r.players[0].score, 2);
    assert_eq!(r.winner.as_deref(), Some("a"));
    r.tick(&code, at(120));
    assert_eq!(r.phase, "finished");
    let yes = json!({"type":"rematch","ready":true});
    let no = json!({"type":"rematch","ready":false});
    r.handle(&code, "a", &yes, at(121)).unwrap();
    r.handle(&code, "a", &yes, at(121)).unwrap();
    assert_eq!(r.phase, "finished");
    r.handle(&code, "a", &no, at(122)).unwrap();
    r.handle(&code, "b", &yes, at(123)).unwrap();
    assert_eq!(r.phase, "finished");
    r.handle(&code, "a", &yes, at(124)).unwrap();
    assert_eq!(r.phase, "countdown");
    assert_eq!((r.round, r.goal, r.winner.as_ref()), (1, 2, None));
    assert!(
        r.players
            .iter()
            .all(|p| !p.rematch && p.hp == 100 && p.shield == 100 && p.score == 0)
    );
    r.handle(&code, "a", &json!({"type":"return"}), at(124))
        .unwrap();
    r.tick(&code, at(127));
    assert_eq!(r.phase, "live");
}

#[test]
fn shield_absorbs_then_breaks_once_and_syncs_both_players() {
    let (mut rooms, code, mut rx) = pair();
    let r = rooms.get_mut(&code).unwrap();
    let now = Instant::now();
    r.phase("live", 0, now);
    while rx.try_recv().is_ok() {}
    let shot = json!({"type":"hit","round":0,"index":1,"head":false});
    let mut read = || serde_json::from_str::<Value>(&rx.try_recv().unwrap()).unwrap();
    for (t, shield, hp, absorbed, broken) in [
        (0, 66, 100, 34, false),
        (1, 32, 100, 34, false),
        (2, 0, 98, 32, true),
        (3, 0, 64, 0, false),
    ] {
        r.handle(&code, "a", &shot, now + Duration::from_secs(t))
            .unwrap();
        for _ in 0..2 {
            let hit = read();
            assert_eq!(hit["damage"], 34);
            assert_eq!(hit["shieldDamage"], absorbed);
            assert_eq!(hit["shieldBroken"], broken);
            assert_eq!(hit["shield"], shield);
            assert_eq!(hit["hp"], hp);
        }
        for _ in 0..2 {
            let state = read();
            assert_eq!(state["players"][0]["shield"], 100);
            assert_eq!(state["players"][1]["shield"], shield);
            assert_eq!(state["players"][1]["hp"], hp);
        }
    }
}

#[test]
fn capped_damage_and_return() {
    let (mut rooms, code, mut rx) = pair();
    let r = rooms.get_mut(&code).unwrap();
    let now = Instant::now();
    r.phase("live", 0, now);
    r.players[0].hp = 13;
    r.players[0].shield = 0;
    r.players[1].score = 2;
    while rx.try_recv().is_ok() {}
    r.handle(
        &code,
        "b",
        &json!({"type":"hit","round":0,"head":false,"index":1,"sequence":7}),
        now,
    )
    .unwrap();
    let hit: Value = serde_json::from_str(&rx.try_recv().unwrap()).unwrap();
    assert_eq!(hit["damage"], 13);
    assert_eq!(hit["shieldBroken"], false);
    assert_eq!(hit["shieldDamage"], 0);
    assert_eq!(hit["sequence"], 7);
    assert_eq!(r.phase, "finished");
    r.handle(&code, "a", &json!({"type":"rematch","ready":true}), now)
        .unwrap();
    r.handle(&code, "b", &json!({"type":"return"}), now)
        .unwrap();
    assert!(r.players.iter().all(|p| !p.rematch));
    assert_eq!(r.phase, "lobby");
    assert!(
        r.players
            .iter()
            .all(|p| !p.ready && p.hp == 100 && p.shield == 100 && p.score == 0)
    );
}

#[test]
fn camera_is_host_only_shared_and_locked_during_the_duel() {
    let (mut rooms, code, mut rx) = pair();
    let r = rooms.get_mut(&code).unwrap();
    let now = Instant::now();
    let third = json!({"type":"camera","third":true});
    let first = json!({"type":"camera","third":false});
    assert!(r.handle(&code, "b", &third, now).is_err());
    assert!(!r.third);
    for p in &mut r.players {
        p.ready = true;
    }
    while rx.try_recv().is_ok() {}
    r.handle(&code, "a", &third, now).unwrap();
    assert!(r.players.iter().all(|p| !p.ready));
    for _ in 0..2 {
        let state: Value = serde_json::from_str(&rx.try_recv().unwrap()).unwrap();
        assert_eq!(state["third"], true);
    }
    for phase in ["countdown", "live", "break", "finished"] {
        r.phase(phase, 0, now);
        assert!(r.handle(&code, "a", &first, now).is_err());
        assert!(r.third);
    }
    r.lobby();
    r.handle(&code, "a", &first, now).unwrap();
    assert!(!r.third);
}

#[test]
fn host_controls_layout_and_fixed_rules_apply_to_both() {
    let (mut rooms, code, _rx) = pair();
    let r = rooms.get_mut(&code).unwrap();
    let now = Instant::now();
    let fixed = json!({"type":"loadout","loadout":[2,4],"free":false});
    let open = json!({"type":"loadout","loadout":[2,4],"free":true});
    r.players[0].ready = true;
    assert!(r.handle(&code, "b", &fixed, now).is_err());
    for pair in [
        json!([2, 5]),
        json!([1, 2]),
        json!([18, 0]),
        json!([1, 0, 5]),
    ] {
        assert!(
            r.handle(
                &code,
                "a",
                &json!({"type":"loadout","loadout":pair,"free":false}),
                now
            )
            .is_err()
        );
    }
    r.handle(&code, "a", &fixed, now).unwrap();
    assert!(!r.players[0].ready);
    r.phase("live", 0, now);
    assert!(r.handle(&code, "a", &open, now).is_err());
    let hit = |index| json!({"type":"hit","round":0,"index":index,"head":false});
    for id in ["a", "b"] {
        r.handle(&code, id, &hit(3), now).unwrap();
    }
    assert!(r.players.iter().all(|p| p.shield == 100 && p.hp == 100));
    r.handle(&code, "a", &hit(2), now).unwrap();
    r.handle(&code, "b", &hit(5), now).unwrap();
    assert_eq!((r.players[0].shield, r.players[1].shield), (45, 59));
    r.lobby();
    r.handle(&code, "a", &open, now).unwrap();
    r.phase("live", 0, now);
    r.handle(&code, "b", &hit(3), now).unwrap();
    assert_eq!((r.players[0].shield, r.players[0].hp), (0, 100));
}

#[test]
fn random_map_is_shared_and_stable_across_rounds() {
    let (mut rooms, code, mut rx) = pair();
    let r = rooms.get_mut(&code).unwrap();
    let now = Instant::now();
    r.handle(&code, "a", &json!({"type":"map","map":"random"}), now)
        .unwrap();
    assert_eq!(r.choice, "random");
    while rx.try_recv().is_ok() {}
    r.countdown(now);
    r.sync(&code);
    let chosen = r.map;
    assert!(matches!(chosen, "momiji" | "frostwerk"));
    for _ in 0..2 {
        let state: Value = serde_json::from_str(&rx.try_recv().unwrap()).unwrap();
        assert_eq!(state["map"], chosen);
    }
    for _ in 0..4 {
        r.countdown(now);
        assert_eq!(r.map, chosen);
    }
    r.lobby();
    assert_eq!(r.choice, "random");
}

#[test]
fn map_selection_and_distance_limits() {
    let (mut rooms, code, _rx) = pair();
    let r = rooms.get_mut(&code).unwrap();
    let now = Instant::now();
    let msg = json!({"type":"map","map":"momiji"});
    r.players[1].ready = true;
    assert!(r.handle(&code, "b", &msg, now).is_err());
    r.handle(&code, "a", &msg, now).unwrap();
    assert_eq!(r.map, "momiji");
    assert!(!r.players[1].ready);
    r.countdown(now);
    r.tick(&code, now + Duration::from_secs(3));
    let hit = json!({"type":"hit","round":1,"index":5,"head":false});
    r.handle(&code, "a", &hit, now).unwrap();
    assert_eq!(r.players[1].shield, 100);
    r.players[0].position = [0., 0., -16.];
    r.handle(&code, "a", &hit, now).unwrap();
    assert_eq!(r.players[1].shield, 45);
    assert_eq!(damage_at(&BALANCE[4], 8., false), 10);
}
