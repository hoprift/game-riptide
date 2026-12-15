# RIPTIDE · Oberfläche

Die Karte bildet den Hintergrund. Im Spiel bleibt der Blick auf die Mitte frei. Anzeigen liegen an den Rändern. Menüs verwenden die gleiche dunkle Fläche, helle Schrift und das Mint der aktiven Silhouette. Orange kennzeichnet unmittelbares Feedback.

## Komponenten

`ui.css` definiert Farben, Radien und Schrift zentral. Panels erhalten `.ui-panel`, Überschriften `.ui-title` und kurze Abschnittsbezeichner `.ui-label`. Aktionsbuttons verwenden `.ui-button` mit der kursiven Schrift und der dunklen Unterkante von „Spielen“. `.ui-primary` markiert Spielen, Weiterspielen und Bestätigen in Mint. `.ui-secondary` zeigt Einstellungen, Zur Lobby, Zurücksetzen in Grau. Dialoge teilen sich `.ui-dialog-header` und `.ui-dialog-footer`. Das X verwendet `.ui-ghost` mit transparentem Hintergrund bis zum Hover. `.ui-icon` macht die Schaltfläche quadratisch. Beschrifte Symboltasten mit `aria-label`. Verwende `aria-pressed` für die Auswahl und zusätzlich Text oder ein Häkchen.

## Aufbau

- Die Lobby zeigt das Zahnrad oben rechts und das Bild der ausgewählten Karte auch bei geschlossenem Modusdialog. Die Pause enthält drei gleich gestaltete Aktionen ohne Tastenhinweise.
- Die drei Silhouetten stehen rechtsbündig am Bildschirmrand ohne Munitionszahlen und ohne Hintergrund. Das Fadenkreuz folgt dem Blick. Es besitzt eine eigene Größe.
- Einstellungen gliedern sich in eine feststehende Navigation, einen scrollbaren Inhaltsbereich und einen festen Abschluss. Unter 760 Pixeln wechselt die Navigation nach oben. Schalter verwenden abgerundete Rechtecke. „Fertig“ erscheint ohne Symbol. Änderungen gelten direkt und bleiben im Browser gespeichert. Zurücksetzen betrifft den sichtbaren Bereich.
- Im Kaufmenü wählen Spielende eine HUD-Silhouette pro Slot. Ein Klick übernimmt die Auswahl sofort und lässt den Dialog für den zweiten Slot offen.

## Sichtprüfung

Prüfe 1200 × 750, 1024 × 576 und 375 × 600 Pixel. Achte auf Tastaturfokus, lesbare Werte, eindeutige Auswahl und erreichbare Buttons. Prüfe bei HUD-Größe 65 und 150 Prozent die Darstellung im Spiel. Nur der Fadenkreuz-Editor enthält eine Vorschau.
