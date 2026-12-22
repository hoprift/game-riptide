use serde_json::{Value, json};

// Expand before normal room, pose and authority validation. Null means omitted.
const FIELDS: [&str; 23] = [
    "round",
    "seq",
    "index",
    "stamp",
    "x",
    "y",
    "z",
    "yaw",
    "pitch",
    "inputs",
    "steps",
    "fire",
    "aim",
    "surface",
    "draw",
    "land",
    "reload",
    "mantle",
    "strafe",
    "forward",
    "emoteTime",
    "miss",
    "refill",
];

pub fn expand(packet: Value) -> Option<Value> {
    let Value::Array(values) = packet else {
        return Some(packet);
    };
    // Keep the original tuple for default cosmetics and older clients.
    let cosmetics = values.len() == FIELDS.len() + 3;
    if (!cosmetics && values.len() != FIELDS.len() + 1) || (values[0] != "p1" && values[0] != "p2")
    {
        return None;
    }
    let packed = values[0] == "p2";
    let mut pose = json!({"type":"pose"});
    let fields = FIELDS.into_iter().chain(["emoteId", "variant"]);
    for (field, value) in fields.zip(values.into_iter().skip(1)) {
        if !value.is_null() {
            pose[field] = value;
        }
    }
    if packed {
        pose["inputs"] = unpack(&pose["inputs"])?;
    }
    Some(pose)
}

#[test]
fn compact_and_legacy_share_validation() {
    let packet = json!([
        "p1",
        1,
        2,
        3,
        400,
        0,
        1,
        2,
        0.5,
        0.3,
        [],
        7,
        0,
        1,
        "rock",
        1,
        0,
        0,
        0,
        0,
        1,
        null,
        null,
        true
    ]);
    let mut pose = expand(packet).unwrap();
    assert!(super::valid_pose(&pose, -21.));
    assert_eq!(pose["refill"], true);
    assert_eq!(pose["inputs"], json!([]));
    assert_eq!(pose["surface"], "rock");
    assert_eq!(expand(pose.clone()), Some(pose.clone()));
    pose["pitch"] = json!(1000);
    assert!(!super::valid_pose(&pose, -21.));
    assert!(expand(json!(["p1", 1])).is_none());
}

// Repeat only within this message. The authority still validates every
// reconstructed step, its time budget and the round/sequence.
fn unpack(input: &Value) -> Option<Value> {
    let rows = input.as_array().filter(|rows| rows.len() <= 24)?;
    let mut result = Vec::with_capacity(rows.len());
    let mut previous: Option<Vec<Value>> = None;
    for row in rows {
        if let Some(full) = row.as_array() {
            if full.len() != 4 || !full[..3].iter().all(Value::is_number) {
                return None;
            }
            let mask = full[3].as_u64().filter(|m| *m < 144)? as i64;
            let flags = mask / 9;
            previous = Some(vec![
                full[0].clone(),
                full[1].clone(),
                full[2].clone(),
                (mask % 3 - 1).into(),
                (mask / 3 % 3 - 1).into(),
                (flags & 1).into(),
                (flags >> 1 & 1).into(),
                (flags >> 2 & 1).into(),
                (flags >> 3 & 1).into(),
            ]);
        } else if row.is_number() {
            previous.as_mut()?[0] = row.clone();
        } else {
            return None;
        }
        result.push(Value::Array(previous.as_ref()?.clone()));
    }
    Some(Value::Array(result))
}

#[test]
fn packed_steps_are_local_bounded_and_lossless() {
    for m in 0..144 {
        let mut packet = vec![Value::Null; 24];
        packet[0] = json!("p2");
        packet[10] = json!([[0.01, 2.5, 0.125, m], 0.02]);
        let pose = expand(Value::Array(packet)).unwrap();
        let k = m / 9;
        let mut expected = json!([
            0.01,
            2.5,
            0.125,
            m % 3 - 1,
            m / 3 % 3 - 1,
            k & 1,
            (k >> 1) & 1,
            (k >> 2) & 1,
            (k >> 3) & 1
        ]);
        assert_eq!(pose["inputs"][0], expected);
        expected[0] = json!(0.02);
        assert_eq!(pose["inputs"][1], expected);
    }
    for bad in [
        json!([0.02]),
        json!([[1, 0, 0, 144]]),
        json!([[1, 0, 0, -1]]),
        json!([[1, 0, 0, 0.5]]),
        json!([[0, 1]]),
        json!([[0, 0, 0, 0], null]),
        Value::Array(vec![json!([0.01, 0, 0, 0]); 25]),
    ] {
        assert!(unpack(&bad).is_none());
    }
}

#[test]
fn compact_cosmetics_preserve_controls_and_validate_ranges() {
    for version in ["p1", "p2"] {
        let mut packet = vec![Value::Null; 26];
        packet[0] = json!(version);
        for value in &mut packet[5..=9] {
            *value = json!(0);
        }
        packet[10] = json!([]);
        packet[21] = json!(0.2);
        packet[24] = json!(4);
        packet[25] = json!(2);
        let mut pose = expand(Value::Array(packet)).unwrap();
        assert_eq!(pose["emoteId"], 4);
        assert_eq!(pose["variant"], 2);
        assert_eq!(pose["emoteTime"], 0.2);
        assert!(super::valid_pose(&pose, -21.));
        pose["variant"] = json!(3);
        assert!(!super::valid_pose(&pose, -21.));
        pose["variant"] = json!(0);
        pose["emoteId"] = json!(-1);
        assert!(!super::valid_pose(&pose, -21.));
    }
}
