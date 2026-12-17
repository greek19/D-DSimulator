# Testing e rilascio

**Scopo e utilizzo.** Scelta dei controlli, checkpoint e chiusura milestone.

**Principi e convenzioni.** Node 24. Esegui node --test src/<modulo>.test.ts durante il blocco; npm ci da lockfile, npm test e npm run build per modifiche applicative. La build comprende il type check. Non esiste uno script lint dedicato.

**Vincoli ed errori da evitare.** Non confondere API reali, browser simulati e dispositivi fisici. Evita chiamate Groq reali ripetute e nuovi piani a pagamento. Registra esito e motivo di ogni prova omessa.

## Checklist di verifica

- Per UI e regole verifica tests/table.cjs anche con SIMPLE=1 e BROWSER=webkit secondo README. Per backend segui supabase/README.md. Per release controlla CI, Pages e asset del commit; per documentazione verifica link, ID, guide indicizzate, conservazione della build e remoto.
- Registra nel checkpoint il comando o la prova osservata e i limiti residui.
