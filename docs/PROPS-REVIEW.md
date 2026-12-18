# Riptide · Props aus Forma

Quelle sind die bisher gepinnten Modelle in der Forma-Bibliothek. Alle Zahlen stammen aus world_performance mit measure für die vollständigen Exporte. Es sind keine FPS.

|Map|Welt|Revision|Dreiecke vorher|Dreiecke jetzt|Draw Calls vorher / jetzt|
|---|---|---|---:|---:|---:|
|nordkai|sh-nordkai|8 → 10|57588|68248|6 / 6|
|sirocco|sh-sirocco|7 → 8|53492|49988|6 / 6|
|momiji|sh-momiji|4 → 7|143348|183660|19 / 19|
|frostwerk|sh-frostwerk|5 → 6|45400|73512|19 / 19|
|hafen|sh-hafen|2 → 3|169376|209160|25 / 25|

Die beiden Shader-Kuppeln bleiben unverändert. Momiji nutzt Petal auch für den Emitter leaves in Revision 2. Die Ahornkronen wurden nach der ersten Messung vereinfacht und bleiben mit 45 Exemplaren der größte Posten. Die mittlere und ferne Darstellung behalten die leichtere Vorlage. Im Hafen bleiben die importierten 2.354 Rohmeshes, ihre Materialgruppen und dynamischen Elemente außerhalb des Prop-Durchgangs. Positionen und manuelle Collider sind unverändert. Der Serverstand entsteht über tools/export-colliders.mjs.

## nordkai
|Modell|Asset-ID|Revision|LOD 0 / 1 / 2|Änderung|
|---|---|---|---|---|
|Headland Lighthouse|1993eff5-0960-4835-afee-8b609595d5b8|1 → 2|1700 / 482 / 178|Gemeinsames Racing-Modell|
|Medieval Barrel|79e53ce8-9ea8-45f0-916f-f065311e1847|2 → 4|2180 / 1046 / 426|Gemeinsames Racing-Modell|
|Coast Day Sailer|0224144f-5440-43b8-b9fc-22f18eab8109|1 → 3|2076 / 606 / 246|Gemeinsames Racing-Modell|
|Clara Regatta Buoy|6b6f735b-9e5f-4db3-bc15-34c516075007|1 → 2|872 / 449 / 180|Gemeinsames Racing-Modell|

## sirocco
|Modell|Asset-ID|Revision|LOD 0 / 1 / 2|Änderung|
|---|---|---|---|---|
|Sirocco fountain|7652b1d7-0f84-41ec-bab6-f02b836a88ac|1 → 2|4244 / 2175 / 886|Profil und Licht|
|Sirocco palm|5176ce17-53b0-4535-9218-50d0f332b102|1 → 2|624 / 292 / 118|Root skirt, Profil und Licht|
|Sirocco stall|703b72da-c41c-401e-bd0a-427d736beaea|1 → 2|3224 / 2080 / 592|Counter, Oak board, Shelving, Post, Beam, Planks, Canvas, Scallop, Tray, Lip, Produce, Slate, Chalk, Emblem, Easel, Post shoe, Kick rail, Profil und Licht|
|Sole Tricolore Pennants|129d4549-50a1-4c28-96b5-3df0dc951025|1 → 2|512 / 146 / 58|Gemeinsames Racing-Modell|
|Sirocco crate|32e9482a-69c6-40e2-b749-86e7d2dd3b8c|1 → 2|536 / 376 / 106|Iron tack, Profil und Licht|

## momiji
|Modell|Asset-ID|Revision|LOD 0 / 1 / 2|Änderung|
|---|---|---|---|---|
|Momiji peak|0c027d9d-bbbc-4076-877d-46923b630c8c|1 → 2|288 / 154 / 62|Profil und Licht|
|Momiji maple|1f4da6f2-19ae-4c76-8418-3aeba7257be6|1 → 3|1992 / 980 / 398|Leaf cluster, Profil und Licht, Krone und Äste|
|Momiji tile|3c135898-5f85-48fc-94d9-1941f5d4ab79|1 → 2|12 / 12 / 4|Profil und Licht|
|Momiji paver|178c9f24-8add-4970-9116-a28c5a71f6b5|1 → 2|56 / 12 / 8|Profil und Licht|
|Momiji runner|6a7a2707-49cb-4c42-a15c-869d0f447f1b|1 → 2|92 / 32 / 12|Profil und Licht|
|Momiji wall|bca6ed14-4b6f-4bfb-80a2-2ea0b21ed587|2 → 3|272 / 50 / 20|Timber joint, Profil und Licht|
|Momiji gate|695bc216-5544-4c3b-a8dc-855231c31380|2 → 3|1000 / 194 / 78|Lintel saddle, Post band, Profil und Licht|
|Momiji light|cea161cb-d37d-4776-a0ce-817fa141ac75|2 → 3|500 / 183 / 74|Bamboo rib, Profil und Licht|
|Momiji stone|e3d4ba90-8db5-4ec4-828a-603518e541fe|1 → 2|220 / 52 / 28|Profil und Licht|
|Momiji barrel|29c3c593-cf5a-42d4-9c0d-3138e4c4211c|1 → 2|332 / 200 / 66|Lid inset, Cask seal, Profil und Licht|
|Momiji garden|c6c7c22d-bbb6-4bb8-8e26-5e5c52452fab|1 → 2|624 / 172 / 70|Profil und Licht|
|Momiji lantern|9793b554-2dcc-4997-81c5-a8ad6cc5c391|1 → 2|852 / 370 / 150|Plinth trim, Lattice, Profil und Licht|
|Momiji hall|1964f243-02a7-4e96-8429-62bd1cd14278|2 → 3|1644 / 238 / 96|Capital, Profil und Licht|
|Momiji roof|3c0dd03d-5914-4c4a-90aa-9ba1fb85ce49|1 → 2|840 / 116 / 46|Eave shoe, Profil und Licht|
|Momiji spire|252c0bc5-95b2-43a9-b0e5-9d6bf434b839|1 → 2|420 / 205 / 82|Finial band, Profil und Licht|
|Momiji step|aefc7a3b-d6a0-415f-8e47-b0825e6beaab|1 → 2|36 / 16 / 4|Nosing, Profil und Licht|
|Momiji shrine|943533c6-ae23-4a7e-b32f-8d87e58faf8c|2 → 3|1324 / 290 / 118|Capital, Profil und Licht|
|Momiji petal|a8516778-c199-4109-a86f-f0193dfbff90|1 → 2|24 / 24 / 8|Profil und Licht|

## frostwerk
|Modell|Asset-ID|Revision|LOD 0 / 1 / 2|Änderung|
|---|---|---|---|---|
|Frostwerk Radome|d5336181-ce19-47d4-a891-71931947edd6|1 → 2|640 / 140 / 64|Silo skirt, Footing, Profil und Licht|
|Frostwerk Beacon|bad32b6f-0b8a-4c09-8a8d-2d47f6abd580|1 → 2|472 / 132 / 54|Socket, Anchor, Profil und Licht|
|Frostwerk Barrier|dff84d32-0a69-4fed-b52e-c394eb9d5b9b|1 → 2|272 / 60 / 20|Panel channel, Profil und Licht|
|Frostwerk Transit Lab|fe2d47ff-667e-47cd-adff-57e71a73ed46|1 → 2|3356 / 866 / 352|Roof gutter, Profil und Licht|
|Frostwerk Research Lab|ad59ca09-2e82-47a4-981e-2ca098499820|1 → 2|1520 / 470 / 190|Roof gutter, Profil und Licht|
|Frostwerk Polar Cargo|eb8294e1-c0c8-4c2d-8622-49c09b1933f4|1 → 2|1116 / 426 / 174|Door seam, Lock bar, Lock guide, Latch, Profil und Licht|
|Frostwerk Polar Cargo red|51b24112-90eb-40a0-9989-075e65c7004a|1 → 2|1116 / 426 / 174|Door seam, Lock bar, Lock guide, Latch, Profil und Licht|
|Frostwerk Polar Cargo yellow|3c1ccab1-8c82-4b11-8faf-38f8bb954c37|1 → 2|1116 / 426 / 174|Door seam, Lock bar, Lock guide, Latch, Profil und Licht|
|Frostwerk Relay|573aa7f2-1806-40a3-82a3-38f022b0b709|1 → 2|1576 / 448 / 182|Corner shoe, Profil und Licht|
|Frostwerk Dish|a712b12a-f9e9-4e82-b60b-f5824e96f6ab|1 → 2|712 / 318 / 95|Feed collar, Profil und Licht|
|Frostwerk generator|2e6afc15-8004-4c69-b6c7-3e471eb0b2d9|1 → 2|848 / 254 / 102|Exhaust guard, Profil und Licht|
|Frostwerk cylinders|8e6d6e06-0cfb-4bb9-843c-d2b278f83fd1|1 → 2|1044 / 460 / 186|Tank boot, Profil und Licht|
|Frostwerk case|fbbbef06-157b-4f43-99b5-2c2fbb37dd77|1 → 2|420 / 116 / 44|Latch pin, Profil und Licht|
|Frostwerk marker|1d71c17c-4335-41de-94c9-68b1787c2e08|1 → 2|520 / 150 / 61|Reflector, Profil und Licht|
|Frostwerk cable|39035d3c-742a-4849-ac98-4b2f40f78cf4|1 → 2|988 / 234 / 94|Pylon boot, Profil und Licht|
|Frostwerk lift|5101849b-9775-4986-9c9a-6ea8c8208795|1 → 2|1044 / 208 / 84|Door grip, Profil und Licht|

## hafen
|Modell|Asset-ID|Revision|LOD 0 / 1 / 2|Änderung|
|---|---|---|---|---|
|Sole Produce Cart|c1208e3f-0af3-4c58-b45d-0e40d1cb4d75|1 → 2|4620 / 706 / 286|Gemeinsames Racing-Modell|
|Sole Fruit Crate|e58ecac5-cb22-4069-814b-86dc48c54d00|2 → 3|1400 / 564 / 230|Gemeinsames Racing-Modell|
|Sole Scooter|97b4ac0a-39e8-4a58-916e-cd2c1b3eb2ed|2 → 3|3926 / 689 / 279|Gemeinsames Racing-Modell|
|Sole Tricolore Pennants|129d4549-50a1-4c28-96b5-3df0dc951025|1 → 2|512 / 146 / 58|Gemeinsames Racing-Modell|
|Sole Piazza Lamp|86a048e8-2173-46e8-b1f9-38fbe833a7dd|2 → 3|3150 / 414 / 167|Gemeinsames Racing-Modell|
|Sole Cafe Set|0568cdf7-f0f1-4929-a2a5-de3e522f46ad|2 → 3|1352 / 526 / 214|Gemeinsames Racing-Modell|
|Sole Piazza Bench|a6912822-3d3f-4ed6-8aee-8588af4b205c|2 → 3|3820 / 304 / 124|Gemeinsames Racing-Modell|
