# Sirocco · 2v2

![Brunnenplatz](public/sirocco.jpg)

Die Marktstadt ist exklusiv für vier Spieler im 2v2 vorgesehen. Die Innenkanten der Außenmauern begrenzen 32 × 84 m (2.688 m² vor Abzug der Hindernisse). Frostwerk und Momiji haben jeweils einen nominellen Grundriss von 32 × 42 m. Die Teams wechseln nach jeder Runde die Seiten. Beide Wege am Brunnen führen zu den Marktständen und den äußeren Arkaden.

## Quelle und Revision

Forma Studio 1.3.0, Welt `sh-sirocco@7`. Revision 2 enthält den Rohbau, 3 und 4 die Fassaden und Marktstände, 5 die korrigierten Palmen, zusätzliche Deckung, Bodenmuster und die umgebende Stadt. Revision 6 pinnt die Bibliotheksmodelle. Revision 7 öffnet beide Markthäuser mit je zwei Durchgängen, vier Fenstern und zwei Verkaufstresen. Das reproduzierbare Paket liegt unter `public/worlds/sirocco/`. Die vier Marker `spawn-a1`, `spawn-a2`, `spawn-b1`, `spawn-b2` und die Nordgrenze an `gate-b` stammen aus der Welt. Nach einem Sync den gemeinsamen Serverstand mit `node tools/export-colliders.mjs` aktualisieren.

| Forma-Quelle | Instanzen | LOD 0 / 1 / 2 |
| --- | ---: | --- |
| Sirocco fountain · 7652b1d7-0f84-41ec-bab6-f02b836a88ac@1 | 1 | 4028 / 2175 / 886 |
| Sirocco palm · 5176ce17-53b0-4535-9218-50d0f332b102@1 | 8 | 544 / 292 / 118 |
| Sirocco stall · 703b72da-c41c-401e-bd0a-427d736beaea@1 | 2 | 6796 / 2080 / 592 |
| Sole Tricolore Pennants · 129d4549-50a1-4c28-96b5-3df0dc951025@1 | 6 | 272 / 146 / 58 |
| Sirocco crate · 32e9482a-69c6-40e2-b749-86e7d2dd3b8c@1 | 28 | 488 / 376 / 106 |

Die vier Sirocco-Modelle sind versionierte Kopien der Forma-Presets fountain, palm, stall und crate. Der Asset-Check meldet bei Kiste und Marktstand einzelne koplanare Dreiecke. Die Prüfung der Welt selbst ist fehler- und warnungsfrei. Forma meldet 114 Box-Collider, vier Startmarker und sechs gemessene Draw Calls für statische Geometrie. Die Kollisionen des runden Brunnens und der Stände sind angenäherte Boxen. Es gibt keine zusätzlichen Laufzeitausnahmen.
