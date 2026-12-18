# Nordkai · 2v2

![Hafenansicht](public/nordkai.jpg)

Auf dem 32 × 84 m großen Kai stehen vier begehbare Werkstätten. Zwei Türen an den Giebelseiten und eine Seitentür zur Mitte ermöglichen den Wechsel zwischen den Wegen. Die vier offenen Fenster je Haus haben eine Brüstung auf 1,10 m. Der Leuchtturm ist eine geschlossene Landmarke. Wasser, Boote und Kräne liegen außerhalb des Spielfelds.

## Quelle und Revision

Forma Studio 1.3.0, `sh-nordkai@8`. Revision 2 enthält Kai, Startpunkte und Rohbau, 3–4 die Werkstätten, 5–7 die Hafenumgebung. Revision 8 verschiebt die vorgelagerten Felsen aus dem Startbereich. Die Weltprüfung meldet keine Fehler oder Warnungen. Der Leistungstest misst sechs Draw Calls und 57.588 Dreiecke für die statische Szene.

| Bibliotheksmodell und Revision | Anzahl | LOD 0 / 1 / 2 |
| --- | ---: | --- |
| Headland Lighthouse · 1993eff5-0960-4835-afee-8b609595d5b8@1 | 1 | 896 / 482 / 178 |
| Medieval Barrel · 79e53ce8-9ea8-45f0-916f-f065311e1847@2 | 8 | 1940 / 1046 / 426 |
| Coast Day Sailer · 0224144f-5440-43b8-b9fc-22f18eab8109@1 | 8 | 1124 / 606 / 246 |
| Clara Regatta Buoy · 6b6f735b-9e5f-4db3-bc15-34c516075007@1 | 8 | 832 / 449 / 180 |

Die 118 Box-Collider und die vier Startmarker liegen in Forma. Die Kollisionen für Fässer und Turm sind angenähert. Der Client liest die Nordgrenze an `gate-b`. Nach einem Sync den Serverstand mit `node tools/export-colliders.mjs` aktualisieren. Die Karte hat keine Laufzeitausnahmen.
