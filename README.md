# Casino

Online-Casino ohne Echtgeld für den Leif Game Hub, angelehnt an Pokerist. Ein gemeinsames Chipkonto (Start: 10.000 Chips) für alle Spiele, 3D-Tische mit Mitspielern und Chat.

- **Texas Hold'em** – No Limit, 6 Plätze, Menschen und Computergegner gemischt, Seitentöpfe, Erhöhen-Regler, Vorauswahl
- **Blackjack** – 6 Decks, Blackjack 3:2, Verdoppeln, Teilen (bis 4 Hände), Versicherung, Nebenwetten Perfekte Paare und 21+3
- **Roulette** – europäisch, alle Wetten (Plein bis einfache Chancen) direkt auf dem Tableau, drehender Kessel mit Kugel
- weitere Spiele aus der Lobby folgen

Rund ums Spielen: Tagesbonus mit Glücksrad und Serie (bis ×5), Gratis-Chips alle 3 Stunden, Level mit Belohnungen und freigeschalteten Tischen, drei Tagesmissionen mit Truhe, 28 Erfolge, Ranglisten (Reichste, Level) und ein Wochenturnier mit Preisen.

## Aufbau

- `client/` – Spiel im Browser (wird mit `npm run build` zu `public/app.js` gebündelt): Lobby, Belohnungen, Three.js-Bühne, Blackjack/Roulette/Poker
- `src/` – Cloudflare Worker: Konto-API (`konto.js`, D1-Datenbank `casino`), Tische als Durable Objects (`tisch.js` + `tische/bj.js`, `rl.js`, `pk.js`), Regeln (`spiele/`), Mitspieler (`bots.js`)
- `public/modelle/` – 3D-Modelle (GLB, komprimiert mit `modelle-optimieren.sh`); Originale und Blender-Skripte in `modelle-quelle/`
- `werkzeuge/kacheln.js` – rendert die Lobby-Bilder aus den 3D-Modellen
- `test/regeln.test.mjs` – Regeltests (`npm test`)

Die Spiellogik läuft komplett auf dem Server (Karten, Kugel, Auszahlungen), der Browser zeigt nur an. Einsätze werden sofort vom Konto abgebucht; stürzt ein Tisch ab, bucht er offene Einsätze beim Neustart zurück.

## Konto

Im Hub meldet sich das Casino automatisch über das Hub-Konto an: Das Spiel fragt den Hub mit `{lgh:"ausweis"}`, bekommt einen Einmal-Schlüssel (2 Minuten gültig) und der Worker prüft ihn per Service-Binding `HUB` beim Hub. Außerhalb des Hubs (oder ohne Hub-Anmeldung) gibt es ein Online-Gastkonto, dessen Schlüssel im Browser liegt (`casino.sitzung`).

## Entwicklung

`npm run build` (Client bündeln), `npm run dev` (lokal mit wrangler), `npm test`.

## Freunde
Hub-Freunde kommen automatisch dazu (das Casino fragt den Hub per `{lgh:'freunde'}`), eigene Freunde fügt man per Name oder am Tisch über das Spielerprofil hinzu. Chips senden: ab Level 3, höchstens 10.000 pro Tag (Berliner Tag). Sitzt ein Freund an einem Tisch, kann man über „Beitreten“ direkt dazukommen.

## Freundestische
In der Lobby über „Freundestisch“: privaten Tisch für Poker, Blackjack oder Roulette erstellen oder mit 5-stelligem Code beitreten. Tisch-ID `<spiel>-<stufe>-p<CODE>`, Codes in der D1-Tabelle `privat`. An privaten Tischen sitzen keine Mitspieler vom Casino; der Code wird im Hub als Raumcode gemeldet (`{lgh:'status', raum}`).

## Fremde Inhalte
- Spielkarten: selbst gezeichnet (schlicht wie bei Pokerist), Rückseite im LGH-Look (`public/karten/rueckseite.webp`)
