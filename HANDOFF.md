# Checkpoint · 17 dicembre 2026

**Branch** main. **Milestone chiusa** M1. SRD-01 verificata con c22fcd6, SRD-02 con 5510b0f. **Attività corrente** M2 / REL-01 (IN_PROGRESS).

## Modifiche e verifiche
- Talento affidabile del Ladro dal livello 11 in 5e. Nelle prove competenti, il motore usa almeno 10 per la faccia del d20 tenuta e mostra l’eventuale rettifica nella scheda e nel diario. Fonte, costo, durata e decisioni del master sono nel README.
- `npm test`: 147/147. Coperti livello 10/11, competenza e maestria, vantaggio e svantaggio, dadi fisici e digitali, salvezze, tiri liberi, vecchia scheda e modalità semplificata.
- `npm run build` superata con type check e verifica della conservazione di guide e ADR. `tests/table.cjs` superato su Chromium e WebKit in 5e e con `SIMPLE=1`. Staging Supabase e `deno check` delle due funzioni superati.
- [CI 50070386885](https://github.com/greek19/D-DSimulator/actions/runs/50070386885) riuscita, inclusa la prova dell’API multiplayer in esercizio. [Pages 50070382455](https://github.com/greek19/D-DSimulator/actions/runs/50070382455) riuscito per 5510b0f.
- La nuova capacità è verificata nel motore condiviso e negli asset locali. La prova API in CI riguarda il backend già in esercizio. Distribuzione Supabase, prova specifica della capacità online, compatibilità delle sessioni e confronto degli asset pubblicati sono criteri di REL-01. Nessuna modifica allo schema.

## Rilascio REL-01
- Sorgente del rilascio: e19da81 su main. Verificati 147 test, build e staging con Deno per entrambe le funzioni. Su Chromium e WebKit sono passati i flussi locali 5e e semplificato. L’HTML, i due JavaScript e il CSS pubblicati da Pages coincidono byte per byte con la build.
- Distribuita dd-table v25 con verifica JWT attiva e verificati i 17 file distribuiti contro lo staging. Una stanza messa in pausa su v24 è ripartita su v25 con gli accessi originali. Nel diario il Talento affidabile del Ladro al livello 11 registra 9 → 10 sul d20, con prova superata. Al livello 10 il 9 resta invariato.
- La verifica completa delle API e il percorso multiplayer online con trasferimento del master e conferma persa sono in corso.

## Ripresa
Leggere M2 nella roadmap, le guide di verifica e sessioni e supabase/README.md. Verificare l’esito di CI e delle prove online prima di chiudere REL-01. Per le verifiche di concorrenza e autorizzazione è consigliato un modello con livello High.

DEV-01 richiede Safari su iPad e due telefoni. SRC-01 richiede la fonte originale R2. Entrambi sono indipendenti da M2.
