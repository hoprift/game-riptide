# Hafen: forma-off vs. forma-auto

| View | changed px (>8/255) | mean abs | max | draw calls | triangles |
| --- | --- | --- | --- | --- | --- |
| 1-top | 0.09 % | 0.024 | 114 | 3664 → 40 | 303752 → 320172 |
| 2-diag-ne | 0.025 % | 0.008 | 46 | 3696 → 40 | 305016 → 320172 |
| 3-diag-nw | 0.028 % | 0.008 | 39 | 3690 → 40 | 305024 → 320172 |
| 4-diag-se | 0.036 % | 0.011 | 45 | 3821 → 40 | 306796 → 320172 |
| 5-diag-sw | 0.04 % | 0.011 | 42 | 3822 → 40 | 306832 → 320172 |
| 6-plaza | 0.012 % | 0.003 | 48 | 3478 → 40 | 298928 → 320172 |
| 7-courtyard | 0.019 % | 0.005 | 36 | 2528 → 40 | 278836 → 320172 |
| 8-range | 0 % | 0 | 7 | 1826 → 26 | 230464 → 239002 |
| 9-harbour | 0 % | 0 | 0 | 1793 → 33 | 221112 → 264260 |

Colliders: 156 → 156, exact 156, unmatched 0, extra 0 (±2 mm)
Floor heights: 0 samples, max difference 0 m
Load: 420 ms → 141 ms · scene objects 2377 → 32 · meshes 2366 → 21
