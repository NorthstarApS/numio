# Numio Game Mode — arkitektur

Isoleret staging. Produktion på https://eduars.com/numio/ er ikke ændret.

## Afgrænsning

Numio er en statisk tavle: `index.html`, `engine.js`, `i18n.js`. Der var ingen multiplayer-backend. Game Mode ligger i samme app under `game.html` og åbnes fra tavlens værktøjslinje.

## Motor

`board/games/engine.js` styrer session, spillere, hold, runder, point, pause, gentagelse, løsning og udløb. Spilmoduler registreres i `registry.js` og leverer kun `createRound` og `evaluate`.

Registrerede spil:

- `curve-lab`: parabler, fire niveauer, original scenegrafik
- `number-sprint`: hovedregning, anden mekanik på samme motor

## Multiplayer

Node-server med WebSocket `/ws` og lærer-API. Point beregnes på serveren. Gentagne svar på samme runde ignoreres. Spilkoder udløber efter 2 timer. Afsluttede sessioner slettes efter 4 timer. Ingen konti. Kaldenavn og midlertidigt spiller-id.

Lokale former (alene og versus) kører i browseren uden server.

## Sprog

Tavlen bruger fortsat `i18n.js` med da, de og en. Game Mode har `board/games/i18n.js` med de samme tre sprog.

## Ikke i denne staging

- Produktionsudrulning
- Eduars-produktside med Game Mode-screenshots
- `numio.eduars.com`
