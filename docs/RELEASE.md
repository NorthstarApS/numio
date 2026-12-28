# Numio Game Mode — stagingstatus 20. december 2026

Produktion på https://eduars.com/numio/ er ikke ændret. Staging kører isoleret på http://127.0.0.1:5180/.

## Virker i staging

- Game Mode åbnes fra tavlens værktøjslinje.
- Fælles motor med Curve Lab og Regnesprint.
- Alene, versus og klasse med kode og QR.
- Lærer kan se lobby, fjerne deltagere, starte, pause, vise løsning, gentage og gå videre.
- 30 samtidige deltagere er belastningstestet.
- Parabelberegninger og point er enhedstestet.
- Dansk, tysk og engelsk.
- Genforbindelse med gemt kaldenavn og token.
- Mobilbredde 390 px.
- Tavlens grafværktøj og sprogskift virker fortsat.

## Ikke klar til produktionsrelease

- Hold tildeles automatisk. Manuel holdinddeling mangler.
- Samlet spillevarighed mangler.
- Automatisk progression mangler. Læreren går videre manuelt.
- Pointsættet er fast: 100 for præcis forskrift, 80 for træf inden for tolerance.
- Testen er kørt i browser og WebSocket, ikke på fysiske elevtelefoner.
- Eduars-produktsiden er ikke opdateret.
- Produktionsudrulning kræver den etablerede releaseproces.

## Screenshots

Se `docs/screenshots/`. De viser staging, ikke produktion.
