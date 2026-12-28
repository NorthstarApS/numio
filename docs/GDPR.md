# Databehandling i Numio Game Mode

Dette er en teknisk beskrivelse, ikke en juridisk vurdering.

## Hvad der behandles

- Kaldenavn, højst 18 tegn
- Midlertidigt spiller-id og genforbindelsestoken
- Svar og point i den aktuelle session
- Spilkode

Der oprettes ingen elevkonto, og der indsamles ikke fulde navne, e-mail eller tredjepartstracking i Game Mode.

## Opbevaring

Sessioner ligger i serverens hukommelse. Lobby og kode udløber efter 2 timer. Afsluttede sessioner slettes efter 4 timer. Genstart af staging-processen sletter alle sessioner.

## Roller

Læreren får et administrations-token, som eleverne ikke modtager. Elever kan ikke starte, pause eller afslutte spillet.

## Skolen

Skolen skal selv vurdere retsgrundlag, information til elever og forældre og om kaldenavne kan identificere en elev i den konkrete klasse.
