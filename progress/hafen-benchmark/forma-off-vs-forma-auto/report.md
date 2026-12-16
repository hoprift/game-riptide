# Hafen: forma-off vs. forma-auto

| View | changed px (>8/255) | mean abs | max | draw calls | triangles |
| --- | --- | --- | --- | --- | --- |
| 1-top | 0.046 % | 0.011 | 41 | 3662 → 32 | 279384 → 295804 |
| 2-diag-ne | 0.024 % | 0.008 | 39 | 3694 → 32 | 280648 → 295804 |
| 3-diag-nw | 0.022 % | 0.007 | 39 | 3688 → 32 | 280656 → 295804 |
| 4-diag-se | 0.035 % | 0.01 | 45 | 3825 → 38 | 288980 → 302356 |
| 5-diag-sw | 0.026 % | 0.008 | 42 | 3826 → 38 | 289016 → 302356 |
| 6-plaza | 0.009 % | 0.002 | 46 | 3482 → 38 | 281112 → 302356 |
| 7-courtyard | 0.019 % | 0.005 | 36 | 2532 → 38 | 261020 → 302356 |
| 8-range | 0 % | 0 | 7 | 1829 → 25 | 183712 → 212356 |
| 9-harbour | 0 % | 0 | 0 | 1791 → 25 | 196744 → 239892 |

Colliders: 156 → 156, exact 156, unmatched 0, extra 0 (±2 mm)
Floor heights: 0 samples, max difference 0 m
Load: 286 ms → 148 ms · scene objects 2399 → 51 · meshes 2373 → 25
