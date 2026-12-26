# Schneegspier (Freeride-Wetter)

Web-App mit einer Freeride-Vorhersage für Schlick, Elfer, Serles und Stubaier Gletscher. Sie holt aktuelle Wettermodelle, korrigiert sie mit Erfahrungswerten aus früheren Wintern und mischt sie. Privates Schulprojekt, ohne Gewähr, kein Ersatz für den Lawinenlagebericht.

Vorhersagedaten: [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0). `lernwerte.json` ist berechnet aus Open-Meteo-Vorhersagen und ungeprüften Rohdaten des [Lawinenwarndienstes Tirol](https://lawinen.report/weather/archive) (CC BY 4.0).

## Skitag in 3D

Zeigt einen Tag im Zeitraffer mit der Vorhersage der App (`berg-licht.js`, `berg.js`, `tagesfilm.js`, Geländedaten in `berg/`). Besucherzahlen sind geschätzt. Die Lawine ist nur ein Beispiel und keine Vorhersage; die Gefahrenstufe kommt aus dem amtlichen Lagebericht.

Quellen, für die App bearbeitet: Gelände [BEV](https://data.bev.gv.at/) ALS DTM/DSM (CC BY 4.0), Luftbild [basemap.at](https://basemap.at/) (CC BY 4.0), Pisten, Lifte, Häuser und Namen © [OpenStreetMap-Mitwirkende](https://www.openstreetmap.org/copyright) (ODbL), Fernsicht [Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md), Lagebericht [Lawinen.report](https://lawinen.report/) (CC BY 4.0).

## Schnee und Lawinen

`schnee.js` schätzt den Schnee getrennt für Piste und Gelände und zeichnet die Schichten aus dem Text des Lageberichts. `hang.js` und `leben.js` zeigen ein Schneebrett an einem Beispielhang in 3D. Die Maße (rund 50 m breit, 150 bis 200 m lang, ab etwa 30 Grad) kommen vom [SLF](https://www.slf.ch/en/avalanches/avalanche-science-and-prevention/avalanche-types/), der Ablauf nach [avalanche.org](https://avalanche.org/avalanche-encyclopedia/avalanche/slab-avalanche/). Die rot markierten Hänge sind eine eigene Berechnung aus Steilheit, Lage zur Piste und Gefahrenstufe. Sie ersetzen keine amtliche Karte.

## Abendtermine und Skigebiete

Die Night of Colours ist nur ein Hinweis mit Link zur Schlick 2000. Die Rodelszene in `abend.js` ist nachgestellt. Termine, Zeiten und Links in `abend.js` und `gebiet.js` stammen von den Seiten der Veranstalter und Bergbahnen, Stand 25.12.2026.

## Pisten, Lifte und Hütten

`berg/*-wege.json` enthält Pisten, Lifte und Hütten je Gebiet. Quelle: © OpenStreetMap-Mitwirkende (ODbL), Höhen aus dem Geländemodell. `zeigen.js` zeichnet sie, holt sie beim Antippen heran und steuert das Mitfahren. Was gerade offen ist, steht nur auf der Seite des Skigebiets.

## Skispiel

Kachel „Selbst fahren“ im 3D-Bereich. `fahren.js` enthält Gelände, Fahrphysik, Skifahrer und Spuren, `spiel.js` und `spiel.css` das Spiel: Lifte, Zeitrennen, Slalom, Sprünge, Slopestyle mit Rails, Freeride, Lawine, Ton und Menüs. `berg/*-spiel.webp` ist das feine Gelände mit 1,75 m Punktabstand aus dem BEV ALS DTM 1 m (CC BY 4.0), gespeichert als Unterschied zum 7-m-Raster. Auf Pisten ist es geglättet, im Gelände bleiben Mulden und Kuppen. Schanzen, Rails, Tore und Skipässe sind erfunden. Das Spiel sagt nichts darüber, ob ein Hang in echt sicher ist.
