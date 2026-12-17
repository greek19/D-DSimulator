# Checkpoint · 17 dicembre 2026

**Branch** main. **Ultimo intervento software chiuso** M5 / MAP-03. **Collaudo fisico da riprendere** M3 / DEV-01 (BLOCKED).

## Prova guidata online · TRY-01

- Il tablet pubblica mappa, turni ed esiti. Due inviti personali aprono le schede già pronte sui telefoni. Le azioni e gli eventuali risultati dei dadi passano in automatico al DM AI. La generazione usa il profilo breve con un obiettivo, tre luoghi, un ostacolo senza combattimento e istruzioni per principianti.
- Il timer del tablet porta la storia al finale negli ultimi cinque minuti o al sesto turno. Il limite di 20 minuti e il completamento dell'obiettivo chiudono la sessione. Il codice privato si reinserisce dopo una ricarica. Nessun aggiornamento dello schema o della funzione dd-table.
- `npm test`: 147/147. Build completata. Verificati in WebKit con tre profili isolati i due inviti, il turno, la richiesta di tiro, l’invio dell’esito, la ripresa dopo ricarica e il finale sincronizzato con API simulate. Lo smoke test remoto del tavolo è superato. `dd-campaign` v14 è attiva con JWT e sorgenti verificati.
- Per ripetere il flusso con API simulate usa `BROWSER=webkit node tests/practice.cjs` dopo la build. Il collaudo fisico sui tre dispositivi usa il codice privato AI già configurato.

## Mappa master
- Schermo intero esteso alla finestra, con zoom, navigazione e chat del Dungeon Master AI a scomparsa. La stessa chat conserva la bozza quando chiude. Escape chiude la chat se il focus è al suo interno, altrimenti torna alla vista normale.
- La griglia locale ritaglia un'illustrazione continua per zona dalle otto scene WebP nei sorgenti. La scena si sceglie dal nome della zona e dal terreno esistente e parte dal suo orientamento originale. **Ruota illustrazione** la gira di 90° a ogni tocco, anche a schermo intero. La vista del master conserva l'angolo per zona finché la mappa è montata. Nebbia, coordinate e pedine rimangono ancorate alla griglia. La pedina attiva viene centrata all'ingresso nella griglia e allo zoom.
- `npm test`: 147/147. `npm run build` superato. `tests/table.cjs` passato su Chromium e WebKit, percorso 5e e prova semplificata. Il caso con fixture verifica schermo intero a 360 px, bozza chat, zoom con centratura, interni, caricamento della foresta e nebbia. Costa ispezionata visivamente con e senza nebbia. Safari su iPad reale resta da provare.
- MAP-03 verificato con `npm test`, `npm run build` e `tests/table.cjs` su Chromium e WebKit in 5e e semplificato. La fixture a 360 px verifica i quattro orientamenti, la continuità dei ritagli, la posizione della pedina, la copertura della nebbia e il mantenimento dell'angolo passando dalla regione alla vista locale.
- M6 / AUTH-01 richiede configurazione Google OAuth e una decisione sulla protezione dell'hosting e sugli ospiti via QR. Il portale e gli inviti usano ancora l'accesso esistente.

## Rilascio backend M2 e verifiche
- Distribuita su Supabase la funzione `dd-table` v25 con verifica JWT attiva. I 17 file distribuiti coincidono con lo staging ottenuto da e19da81. Il rilascio usa lo schema già in esercizio.
- Verificata la ripresa su v25 di una stanza creata e salvata su v24, con gli accessi originali e lo stesso checkpoint. In 5e, il 9 tenuto con svantaggio resta 9 al livello 10. Al livello 11 il Talento affidabile registra 9 → 10, totale 20 e prova superata. La correzione compare nel diario.
- `npm test` 147/147. `npm run build` e `deno check` delle due funzioni superati. L’HTML, i due JavaScript e il CSS serviti da GitHub Pages coincidono byte per byte con la build. Le guide e le decisioni sono state preservate.
- `tests/table.cjs` superato su Chromium e WebKit in locale, in 5e e semplificato. Su Chromium online superati il trasferimento del master a un profilo pulito e il recupero della conferma persa con un unico checkpoint.
- `node supabase/smoke.mjs` superato sulle API in produzione. Il caso del Ladro è ora parte dello smoke test in 5237106 e della [CI 50072525070](https://github.com/greek19/D-DSimulator/actions/runs/50072525070).

## Ripresa
- Per tornare alla schermata iniziale sul dispositivo usato per il test, aprire [`reset.html`](https://greek19.github.io/D-DSimulator/reset.html) e scegliere **Cancella i dati locali**. La pagina elimina le partite, l’archivio e le lobby di questo browser. Per le stanze online, il 17 dicembre è stata eseguita una pulizia operativa autorizzata sul progetto D-DSimulator.
- M3 / DEV-01 richiede Safari su iPad e due telefoni reali. Usare il protocollo nel [registro della roadmap](ROADMAP-HISTORY.md) e registrare modelli, versioni, voce, QR separati, cambio rete e ripresa. Per registrare il collaudo è sufficiente un modello di sviluppo con livello Medium.
- M4 / SRC-01 richiede la fonte originale R2. La riconciliazione è indipendente dal collaudo dei dispositivi.
