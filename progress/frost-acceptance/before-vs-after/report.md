# Frostwerk: before vs. after

| View | changed px (>8/255) | mean abs | max | draw calls | triangles |
| --- | --- | --- | --- | --- | --- |
| 1-top | 0.003 % | 0.196 | 44 | 36 → 38 | 89360 → 88592 |
| 2-diag-ne | 0.028 % | 0.12 | 93 | 36 → 38 | 89360 → 88592 |
| 3-diag-nw | 0.029 % | 0.095 | 46 | 36 → 38 | 89360 → 88592 |
| 4-diag-se | 0.038 % | 0.1 | 45 | 36 → 38 | 89360 → 88592 |
| 5-diag-sw | 0.012 % | 0.106 | 39 | 36 → 38 | 89360 → 88592 |
| 6-player-spawn-a | 0.072 % | 0.051 | 38 | 36 → 38 | 89360 → 88592 |
| 7-player-yard | 0.222 % | 0.102 | 99 | 36 → 38 | 89360 → 88592 |
| 8-hall-inside | 0.154 % | 0.055 | 57 | 35 → 38 | 88972 → 88592 |
| 9-aurora | 0.02 % | 0.045 | 38 | 31 → 34 | 82796 → 82416 |

Colliders: 104 → 104, exact 104, unmatched 0, extra 0 (±2 mm)
Floor heights: 5785 samples, max difference 0 m
Load: 81 ms → 51 ms · scene objects 29 → 40 · meshes 18 → 19
