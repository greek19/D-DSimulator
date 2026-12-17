# Checkpoint · 17 dicembre 2026

**Branch** main. **Milestone corrente** M1. **Attività** SRD-02 (IN_PROGRESS). La M0 è chiusa con 91d0dff. SRD-01 è verificata con c22fcd6.

## Modifiche e verifiche
- Talento affidabile del Ladro dal livello 11 in 5e. Nelle prove competenti, il motore usa almeno 10 per la faccia del d20 tenuta e mostra l’eventuale rettifica nella scheda e nel diario. Fonte, costo, durata e decisioni del master sono nel README.
- `npm test`: 147/147. Coperti livello 10/11, competenza e maestria, vantaggio e svantaggio, dadi fisici e digitali, salvezze, tiri liberi, vecchia scheda e modalità semplificata.
- `npm run build` superata con type check e verifica della conservazione di guide e ADR. `node supabase/stage.mjs` completato. Chromium ha superato `tests/table.cjs` in 5e e con `SIMPLE=1`.
- Verifiche WebKit e CI in corso. Il rilascio del motore su Supabase e la verifica online della nuova capacità rientrano in M2 / REL-01. Nessuna modifica allo schema.

## Ripresa
Verificare WebKit e l’esito di CI, aggiornare ROADMAP.md e HANDOFF.md, chiudere M1 e fermarsi prima di REL-01. DEV-01 richiede Safari su iPad e due telefoni. SRC-01 richiede la fonte originale R2. Entrambi sono indipendenti da M1.
