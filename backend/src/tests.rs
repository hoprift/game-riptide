use super::*;

// Place both players in the open corridor at the north spawn, facing each other.
fn face(r: &mut Room, now: Instant, weapons: [usize; 2]) {
    for (i, p) in r.players.iter_mut().enumerate() {
        p.authority = Authority::spawn([0., 0., 17. - i as f64 * 1.5], now);
        let pose = json!({"yaw":i as f64*std::f64::consts::PI,"pitch":0,"inputs":[],"seq":1});
        let other = Authority::spawn([0., 0., 15.5 + i as f64 * 1.5], now);
        p.authority
            .step(&pose, r.map, now, weapons[i], &other)
            .unwrap();
    }
}
fn shot(index: usize, round: u8, sequence: u64, from_b: bool) -> Value {
    json!({"type":"shot","round":round,"index":index,"direction":[0.,-0.22,if from_b {0.9755}else{-0.9755}],"sequence":sequence})
}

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
fn announcer_requires_a_won_one_vs_two_and_a_three_second_double() {
    let now = Instant::now();
    let mut streak = RoundStreak::default();
    assert_eq!(streak.kill(now, true, false), (false, false));
    assert_eq!(
        streak.kill(now + Duration::from_secs(3), false, true),
        (true, true)
    );
    let mut streak = RoundStreak::default();
    assert_eq!(streak.kill(now, false, false), (false, false));
    assert_eq!(
        streak.kill(now + Duration::from_millis(3001), false, true),
        (false, false)
    );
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
    let (mut rooms, code, _rx) = pair();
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
    face(r, at(3), [1, 1]);
    let hit = shot(1, 1, 1, false);
    for _ in 0..3 {
        r.handle(&code, "a", &hit, at(3)).unwrap();
    }
    assert_eq!((r.players[1].shield, r.players[1].hp), (66, 100));
    for t in 4..=6 {
        let head = json!({"type":"shot","round":1,"index":1,"direction":[0,0,-1],"sequence":t});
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
    face(r, at(12), [4, 1]);
    for t in [13, 14] {
        r.handle(&code, "a", &shot(4, 2, t, false), at(t)).unwrap();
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
    face(r, now, [1, 1]);
    let mut read = || serde_json::from_str::<Value>(&rx.try_recv().unwrap()).unwrap();
    for (t, shield, hp, absorbed, broken) in [
        (0, 66, 100, 34, false),
        (1, 32, 100, 34, false),
        (2, 0, 98, 32, true),
        (3, 0, 64, 0, false),
    ] {
        r.handle(
            &code,
            "a",
            &shot(1, 0, t + 1, false),
            now + Duration::from_secs(t),
        )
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
            assert_eq!(state["players"][0]["dealt"], 200 - hp - shield);
            assert_eq!(state["players"][1]["received"], 200 - hp - shield);
        }
    }
}

#[test]
fn capped_damage_and_return() {
    let (mut rooms, code, mut rx) = pair();
    let r = rooms.get_mut(&code).unwrap();
    let now = Instant::now();
    r.phase("live", 0, now);
    face(r, now, [1, 1]);
    r.players[0].hp = 13;
    r.players[0].shield = 0;
    r.players[1].score = 2;
    while rx.try_recv().is_ok() {}
    r.handle(&code, "b", &shot(1, 0, 7, true), now).unwrap();
    let hit: Value = serde_json::from_str(&rx.try_recv().unwrap()).unwrap();
    assert_eq!(hit["damage"], 13);
    assert_eq!(
        hit["cues"],
        json!({
            "noScope":false,"lastBullet":false,"doubleKill":false,"clutch":false
        })
    );
    assert_eq!(hit["shieldBroken"], false);
    assert_eq!(hit["shieldDamage"], 0);
    assert_eq!(hit["sequence"], 7);
    assert_eq!(r.players[0].killer.as_deref(), Some("b"));
    assert_eq!(r.players[1].dealt, 13);
    assert_eq!(r.phase, "finished");
    r.handle(&code, "a", &json!({"type":"rematch","ready":true}), now)
        .unwrap();
    r.handle(&code, "b", &json!({"type":"return"}), now)
        .unwrap();
    assert!(r.players.iter().all(|p| !p.rematch));
    assert!(r.players.iter().all(|p| p.killer.is_none() && p.dealt == 0));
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
    face(r, now, [2, 5]);
    let hit = |index| shot(index, 0, 1, index != 2);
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
    face(r, now, [2, 3]);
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
    assert!(matches!(chosen, "momiji" | "frostwerk" | "pelagos"));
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
fn pelagos_duel_starts_on_opposite_sides() {
    let (mut rooms, code, _rx) = pair();
    let r = rooms.get_mut(&code).unwrap();
    let now = Instant::now();
    r.handle(&code, "a", &json!({"type":"map","map":"pelagos"}), now)
        .unwrap();
    assert_eq!(r.map, "pelagos");
    r.countdown(now);
    assert_eq!(r.players[0].start, [0., 0., 17.]);
    assert_eq!(r.players[1].start, [0., 0., -17.]);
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
    let hit = shot(5, 1, 1, false);
    r.handle(&code, "a", &hit, now).unwrap();
    assert_eq!(r.players[1].shield, 100);
    face(r, now, [5, 1]);
    r.handle(&code, "a", &hit, now).unwrap();
    assert_eq!(r.players[1].shield, 45);
    assert_eq!(
        engine_core::shooter_weapon::damage_at(20., 8., 4., 12., 0.),
        10
    );
}
#[test]
fn authoritative_motion_and_cover_reject_forged_positions_and_damage() {
    let (mut rooms, code, _rx) = pair();
    let r = rooms.get_mut(&code).unwrap();
    let now = Instant::now();
    for map in ["frostwerk", "momiji"] {
        r.map = map;
        r.countdown(now);
        r.phase("live", 0, now);
        let round = r.round;
        let pose = json!({"type":"pose","round":round,"index":1,"seq":1,"yaw":0,"pitch":0,"x":1,"y":1,"z":-12,"inputs":[[0.05,0,0,0,-1,0,0,0,0]]});
        r.handle(&code, "a", &pose, now).unwrap();
        let ack = r.players[0].authority.ack(round);
        assert_eq!(ack["seq"], 1);
        assert_eq!(ack["motion"][0], 0.);
        let z = ack["motion"][2].as_f64().unwrap();
        assert!(z.abs() > 16. && z < if round == 1 { 17. } else { -17. });
        r.handle(&code, "a", &pose, now).unwrap();
        assert_eq!(ack, r.players[0].authority.ack(round));
        let mut overspeed = pose.clone();
        overspeed["seq"] = json!(2);
        overspeed["inputs"] = json!([[0.15, 0, 0, 1, 0, 0, 0, 0, 0]]);
        r.handle(&code, "a", &overspeed, now).unwrap();
        assert_eq!(ack["motion"], r.players[0].authority.ack(round)["motion"]);
        let cheat = json!({"type":"hit","round":round,"index":1,"head":true});
        r.handle(&code, "a", &cheat, now).unwrap();
        let wall = json!({"type":"shot","round":round,"index":1,"sequence":1,"direction":[0,0,-1]});
        r.handle(&code, "a", &wall, now).unwrap();
        assert_eq!(r.players[1].shield, 100);
    }
}
#[test]
fn rewind_has_a_bounded_window() {
    for (lag, shield) in [(0, 100), (190, 66), (600, 66)] {
        let (mut rooms, code, _rx) = pair();
        let r = rooms.get_mut(&code).unwrap();
        let now = Instant::now();
        r.phase("live", 0, now);
        face(r, now, [1, 1]);
        for i in 1..=4 {
            let pose = json!({"type":"pose","round":0,"index":1,"seq":i+1,"yaw":0,"pitch":0,"x":0,"y":0,"z":15.5,"inputs":[[0.05,0,0,1,0,0,0,0,0]]});
            r.handle(&code, "b", &pose, now + Duration::from_millis(i * 50))
                .unwrap();
        }
        let mut ray = shot(1, 0, 1, false);
        r.players[0].authority.rtt(lag);
        ray["lag"] = json!(if lag == 0 { 200 } else { 0 });
        r.handle(&code, "a", &ray, now + Duration::from_millis(200))
            .unwrap();
        assert_eq!(r.players[1].shield, shield);
    }
}
#[test]
fn resume_rotates_secret_and_expires_disconnected_seats() {
    let (mut rooms, code, _rx) = pair();
    let now = Instant::now();
    let p = &rooms[&code].players[0];
    let stale = p.tx.clone();
    let resume_msg = json!({"type":"resume","code":code,"token":p.token});
    disconnect(&mut rooms, &code, "a", &stale, now);
    let (tx, _rx2) = mpsc::channel(10);
    assert_eq!(resume(&mut rooms, &resume_msg, &tx, now).unwrap().1, "a");
    assert!(resume(&mut rooms, &resume_msg, &tx, now).is_err());
    disconnect(&mut rooms, &code, "a", &stale, now);
    assert!(rooms[&code].players[0].expires.is_none());
    disconnect(&mut rooms, &code, "a", &tx, now);
    expire(&mut rooms, now + RESUME);
    assert_eq!(rooms[&code].players.len(), 1);
    assert_eq!(rooms[&code].players[0].id, "b");
}
#[test]
fn hit_direction_damage_sequence_and_ammo_are_server_checked() {
    let now = Instant::now();
    let (mut rooms, code, _rx) = pair();
    let room = rooms.get_mut(&code).unwrap();
    room.phase("live", 0, now);
    face(room, now, [0, 1]);
    let a = &mut room.players[0].authority;
    let b = Authority::spawn([0., 0., 15.5], now);
    let mut packet = shot(0, 0, 1, false);
    packet["head"] = json!(true);
    packet["damage"] = json!(999);
    packet["direction"] = json!([0, 0, 1]);
    assert!(a.fire(&b, &packet, "momiji", now, 0, false).is_none());
    packet["direction"] = json!([0., -0.22, -0.9755]);
    assert_eq!(
        a.fire(&b, &packet, "momiji", now, 0, false),
        Some((false, 60))
    );
    let later = |n| now + Duration::from_millis(n * 325_u64);
    assert!(a.fire(&b, &packet, "momiji", later(1), 0, false).is_none());
    for i in 1..8 {
        assert_eq!(
            a.fire(&b, &shot(0, 0, i + 1, false), "momiji", later(i), 0, false),
            Some((false, 60))
        );
    }
    assert!(
        a.fire(&b, &shot(0, 0, 9, false), "momiji", later(8), 0, false)
            .is_none()
    );
    assert!(
        a.fire(&b, &shot(0, 0, 10, false), "momiji", later(12), 0, false)
            .is_none()
    );
    a.refill(0, later(12));
    assert!(
        a.fire(&b, &shot(0, 0, 11, false), "momiji", later(14), 0, false)
            .is_none()
    );
    assert_eq!(
        a.fire(&b, &shot(0, 0, 12, false), "momiji", later(16), 0, false),
        Some((false, 60))
    );
}

#[test]
fn multiplayer_elimination_and_team_scoring() {
    for mode in ["2v2", "ffa"] {
        let (mut rooms, code, _rx) = pair();
        let now = Instant::now();
        let r = rooms.get_mut(&code).unwrap();
        let select = json!({"type":"mode","mode":mode});
        assert!(r.handle(&code, "b", &select, now).is_err());
        r.handle(&code, "a", &select, now).unwrap();
        for p in &mut r.players {
            p.ready = true
        }
        if mode == "2v2" {
            assert!(r.handle(&code, "a", &json!({"type":"start"}), now).is_err());
        }
        let (tx, _rx2) = mpsc::channel(128);
        for id in ["c", "d"] {
            request(
                &mut rooms,
                &mut None,
                id,
                &tx,
                json!({"type":"join","name":id,"code":code}),
            )
            .unwrap();
            if mode == "ffa" {
                break;
            }
        }
        let r = rooms.get_mut(&code).unwrap();
        assert!(
            r.handle(&code, "a", &json!({"type":"mode","mode":"1v1"}), now)
                .is_err()
        );
        if mode == "2v2" {
            let choose = json!({"type":"team","team":1});
            for id in ["a", "c"] {
                r.handle(&code, id, &choose, now).unwrap();
            }
            assert!(r.handle(&code, "b", &choose, now).is_err());
            assert!(!r.players[0].ready);
        }
        for p in &mut r.players {
            p.ready = true
        }
        r.handle(&code, "a", &json!({"type":"start"}), now).unwrap();
        if mode == "2v2" {
            assert_eq!(
                r.players.iter().map(|p| p.team).collect::<Vec<_>>(),
                [1, 0, 1, 0]
            );
            assert!(
                r.handle(&code, "b", &json!({"type":"team","team":null}), now)
                    .is_err()
            );
        }
        for (i, p) in r.players.iter().enumerate() {
            assert!(r.players[..i].iter().all(|other| other.start != p.start));
        }
        let at = now + Duration::from_secs(3);
        r.tick(&code, at);
        let last = r.players.len() - 1;
        r.players[0].authority = Authority::spawn([0., 0., 17.], at);
        r.players[1].authority = Authority::spawn([0., 0., 15.5], at);
        if mode == "2v2" {
            r.players[2].authority = Authority::spawn([0., 0., 16.2], at);
        }
        let pose = json!({"seq":1,"inputs":[],"yaw":0.0,"pitch":-0.30});
        r.players[0]
            .authority
            .step_many(&pose, r.map, at, 4, &[])
            .unwrap();
        let fire = |seq| json!({"type":"shot","round":1,"index":4,"sequence":seq,"direction":[0.,-0.30,-0.95394]});
        r.handle(&code, "a", &fire(1), at).unwrap();
        assert_eq!(r.phase, "live");
        assert_eq!(r.players[1].hp, 0);
        assert_eq!(r.players[2].hp, 100);
        assert!(r.players.iter().all(|p| p.score == 0));
        r.players[last].authority = Authority::spawn([0., 0., 15.5], at);
        r.handle(&code, "a", &fire(2), at + Duration::from_secs(2))
            .unwrap();
        assert_eq!(r.phase, "break");
        assert_eq!(r.players[0].kills, 2);
        assert_eq!(r.players[0].score, 1);
        assert_eq!(r.players[2].score, u8::from(mode == "2v2"));
        assert_eq!(r.players[last].deaths, 1);
    }
}

#[test]
fn automatic_teams_fill_only_vacancies() {
    let (mut rooms, code, _rx) = pair();
    let now = Instant::now();
    rooms
        .get_mut(&code)
        .unwrap()
        .handle(&code, "a", &json!({"type":"mode","mode":"2v2"}), now)
        .unwrap();
    let (tx, _rx2) = mpsc::channel(128);
    for id in ["c", "d"] {
        request(
            &mut rooms,
            &mut None,
            id,
            &tx,
            json!({"type":"join","name":id,"code":code}),
        )
        .unwrap();
    }
    let r = rooms.get_mut(&code).unwrap();
    for team in [json!(0), json!(1), Value::Null] {
        r.handle(&code, "d", &json!({"type":"team","team":team}), now)
            .unwrap();
        for _ in 0..20 {
            r.assign_teams();
            assert_eq!(r.players.iter().filter(|p| p.team == 0).count(), 2);
            if !team.is_null() {
                assert_eq!(team, r.players[3].team)
            }
        }
    }
}

#[test]
fn team_maps_are_exclusive_and_restore_previous_selection() {
    let (mut rooms, code, _rx) = pair();
    let r = rooms.get_mut(&code).unwrap();
    let now = Instant::now();
    let map = |m: &str| json!({"type":"map","map":m});
    let mode = |m: &str| json!({"type":"mode","mode":m});
    assert!(r.handle(&code, "a", &map("sirocco"), now).is_err());
    r.handle(&code, "a", &map("momiji"), now).unwrap();
    r.handle(&code, "a", &mode("2v2"), now).unwrap();
    assert_eq!(r.map, "sirocco");
    assert!(r.handle(&code, "b", &map("nordkai"), now).is_err());
    r.players[0].ready = true;
    r.handle(&code, "a", &map("nordkai"), now).unwrap();
    assert_eq!(r.map, "nordkai");
    assert!(!r.players[0].ready);
    assert!(r.handle(&code, "a", &map("momiji"), now).is_err());
    assert!(r.handle(&code, "a", &map("random"), now).is_err());
    let pose = json!({"x":2,"z":-58,"y":0,"yaw":std::f64::consts::PI,"pitch":0});
    assert!(valid_pose(&pose, Authority::min_z(r.map)));
    r.handle(&code, "a", &mode("ffa"), now).unwrap();
    assert_eq!(r.map, "momiji");
    assert!(!valid_pose(&pose, Authority::min_z(r.map)));
    assert!(r.handle(&code, "a", &map("nordkai"), now).is_err());
    r.handle(&code, "a", &mode("2v2"), now).unwrap();
    assert_eq!(r.map, "nordkai");
}

#[test]
fn zephyr_is_host_selectable_only_in_teams() {
    let (mut rooms, code, _rx) = pair();
    let r = rooms.get_mut(&code).unwrap();
    let now = Instant::now();
    let map = json!({"type":"map","map":"zephyr"});
    let mode = |m: &str| json!({"type":"mode","mode":m});
    assert!(r.handle(&code, "a", &map, now).is_err());
    r.handle(&code, "a", &mode("2v2"), now).unwrap();
    assert!(r.handle(&code, "b", &map, now).is_err());
    r.handle(&code, "a", &map, now).unwrap();
    assert_eq!(r.map, "zephyr");
    r.handle(&code, "a", &mode("ffa"), now).unwrap();
    assert!(r.handle(&code, "a", &map, now).is_err());
    r.handle(&code, "a", &mode("2v2"), now).unwrap();
    assert_eq!(r.map, "zephyr");
}

#[test]
fn lobby_emotes_relay_valid_ids_and_support_legacy_dance() {
    let (mut rooms, code, mut rx) = pair();
    let room = rooms.get_mut(&code).unwrap();
    while rx.try_recv().is_ok() {}
    for (on, id) in [
        (true, Some(4)),
        (false, None),
        (true, None),
        (true, Some(5)),
    ] {
        let mut message = json!({"type":"emote","on":on});
        if let Some(value) = id {
            message["emoteId"] = json!(value);
        }
        room.handle(&code, "a", &message, Instant::now()).unwrap();
        if id == Some(5) {
            assert!(rx.try_recv().is_err());
        } else {
            let frame: Value = serde_json::from_str(&rx.try_recv().unwrap()).unwrap();
            assert_eq!(frame["emoteId"], id.unwrap_or(0));
            assert_eq!(frame["on"], on);
        }
    }
}
