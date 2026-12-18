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
    if values.len() != FIELDS.len() + 1 || values[0] != "p1" {
        return None;
    }
    let mut pose = json!({"type":"pose"});
    for (field, value) in FIELDS.into_iter().zip(values.into_iter().skip(1)) {
        if !value.is_null() {
            pose[field] = value;
        }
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
    assert!(super::valid_pose(&pose));
    assert_eq!(pose["refill"], true);
    assert_eq!(pose["inputs"], json!([]));
    assert_eq!(pose["surface"], "rock");
    assert_eq!(expand(pose.clone()), Some(pose.clone()));
    pose["pitch"] = json!(1000);
    assert!(!super::valid_pose(&pose));
    assert!(expand(json!(["p1", 1])).is_none());
}
