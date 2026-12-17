# Checkpoint · 17 dicembre 2026

**Branch** main. **Milestone chiusa** M2 / REL-01. **Prossima milestone** M3 / DEV-01 (BLOCKED).

## Rilascio e verifiche
- Distribuita su Supabase la funzione `dd-table` v25 con verifica JWT attiva. I 17 file distribuiti coincidono con lo staging ottenuto da e19da81. Il rilascio usa lo schema già in esercizio.
- Verificata la ripresa su v25 di una stanza creata e salvata su v24, con gli accessi originali e lo stesso checkpoint. In 5e, il 9 tenuto con svantaggio resta 9 al livello 10. Al livello 11 il Talento affidabile registra 9 → 10, totale 20 e prova superata. La correzione compare nel diario.
- `npm test` 147/147. `npm run build` e `deno check` delle due funzioni superati. L’HTML, i due JavaScript e il CSS serviti da GitHub Pages coincidono byte per byte con la build. Le guide e le decisioni sono state preservate.
- `tests/table.cjs` superato su Chromium e WebKit in locale, in 5e e semplificato. Su Chromium online superati il trasferimento del master a un profilo pulito e il recupero della conferma persa con un unico checkpoint.
- `node supabase/smoke.mjs` superato sulle API in produzione. Il caso del Ladro è ora parte dello smoke test in 5237106 e della [CI 50072525070](https://github.com/greek19/D-DSimulator/actions/runs/50072525070).

## Ripresa
- M3 / DEV-01 richiede Safari su iPad e due telefoni reali. Usare il protocollo nel [registro della roadmap](ROADMAP-HISTORY.md) e registrare modelli, versioni, voce, QR separati, cambio rete e ripresa. Per registrare il collaudo è sufficiente un modello di sviluppo con livello Medium.
- M4 / SRC-01 richiede la fonte originale R2. La riconciliazione è indipendente dal collaudo dei dispositivi.
