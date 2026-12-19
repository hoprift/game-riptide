use engine_core::shooter_motion::shooter_motion;

// Mirror movement.js. Slot 33 is the vault exit speed in each saved snapshot.
pub(super) fn traverse(p: &mut [f64; 64], boxes: &[f64], knife: bool) -> bool {
    let dt = p[34].min(0.15);
    let run = knife && p[42] != 0. && p[38] < 0. && p[40] == 0. && p[41] == 0.;
    let count = if run {
        (dt * 120.).ceil().max(1.) as usize
    } else {
        1
    };
    let h = dt / count as f64;
    p[34] = h;
    for _ in 0..count {
        let speed = p[3].hypot(p[5]);
        if p[8] != 0. && p[6] != 0. && p[39] != 0. && (p[23] as u8) & 1 == 0 && speed > 0. {
            let boost = (11.6 / speed).min(1. + 0.18 * p[27].max(0.) / 0.78);
            p[3] *= boost;
            p[5] *= boost;
        } else if run && p[6] != 0. && p[39] == 0. && p[11] == 0. && p[32] == 0. {
            let side = 0.85 * p[37];
            let len = side.hypot(1.);
            let (sin, cos) = p[35].sin_cos();
            let dx = (side * cos - sin) / len;
            let dz = (-cos - side * sin) / len;
            let pace = 8.6 * len / p[37].hypot(1.);
            if p[3] * dx + p[5] * dz >= pace - 0.05 {
                let launch = pace * (1. + 0.15 * (45. * h).exp());
                p[3] = launch * dx;
                p[5] = launch * dz;
            }
        } else if p[6] == 0. && p[20] == 0. && p[37] != 0. && speed > 8.61 {
            let turn = p[37] * (1.4 * h).min(0.2);
            let (sin, cos) = turn.sin_cos();
            let x = p[3];
            p[3] = x * cos - p[5] * sin;
            p[5] = x * sin + p[5] * cos;
        }
        let climbing = p[20] > 0.;
        if !shooter_motion(p, boxes) {
            return false;
        }
        if !climbing && p[20] != 0. && p[42] != 0. && p[18] - p[21] <= 1.15 {
            p[33] = speed.clamp(6., 10.);
            p[20] = 0.19;
        } else if climbing && p[20] == 0. && p[33] != 0. {
            let x = p[17] - p[14];
            let z = p[19] - p[16];
            let scale = p[33] / x.hypot(z).max(0.001);
            p[3] = x * scale;
            p[5] = z * scale;
            p[33] = 0.;
        }
    }
    true
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn knife_slide_jump_and_vault() {
        let mut p = [0.; 64];
        p[6] = 1.;
        p[34] = 1. / 60.;
        p[38] = -1.;
        p[42] = 1.;
        p[43] = -21.;
        for _ in 0..60 {
            p[34] = 1. / 60.;
            assert!(traverse(&mut p, &[], true));
        }
        assert!((p[5] + 9.89).abs() < 0.04);
        p[34] = 0.1;
        p[40] = 1.;
        assert!(traverse(&mut p, &[], true));
        assert_eq!(p[8], 1.);
        p[34] = 1. / 60.;
        p[39] = 1.;
        assert!(traverse(&mut p, &[], true));
        assert_eq!(p[6], 0.);
        assert!((p[5] + 11.6).abs() < 1e-6);
        p.fill(0.);
        p[2] = 18.;
        p[5] = -8.6;
        p[6] = 1.;
        p[34] = 1. / 60.;
        p[38] = -1.;
        p[39] = 1.;
        p[42] = 1.;
        p[43] = -21.;
        for _ in 0..16 {
            assert!(traverse(&mut p, &[-1., 0., 16.9, 1., 0.92, 17.6], false));
        }
        assert_eq!(p[1], 0.92);
        assert!(p[5] < -8. && p[33] == 0.);
    }
}
