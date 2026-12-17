# Protocollo per gli agenti di D-DSimulator

## Avvio e ripresa
GitHub è la fonte persistente. Per «Prosegui», «Continua» e «Prosegui con la roadmap», verifica HEAD remoto e branch indicato in HANDOFF.md, controlla il lavoro locale e sincronizza in fast-forward. Preserva ogni modifica concorrente.
Leggi questo file, HANDOFF.md e solo la milestone pertinente di ROADMAP.md. Scegli la prima attività prioritaria con dipendenze soddisfatte. Carica dall’indice docs/skills/INDEX.md solo la guida pertinente. Usa ARCHITECTURE.md per i confini coinvolti.

## Esecuzione
- Procedi autonomamente in blocchi piccoli fino alla chiusura della stessa milestone. Conserva priorità, requisiti R1–R25 e compatibilità di partite e inviti esistenti.
- Segui nomi, tipi e convenzioni del modulo. React presenta, il motore TypeScript risolve, il server autorizza. Mantieni UI italiana e distinzione fra modalità semplificata e 5e.
- Riusa dipendenze e API esistenti. Motiva ogni nuova dipendenza, verifica licenza, impatto sul bundle e manutenzione, sincronizza il lockfile. Nessuna fatturazione senza autorizzazione.
- Controlla input, ruolo, turno e revisione al confine appropriato. Proteggi schede, segreti e credenziali anche in screenshot, log, fixture e documenti pubblicati su Pages.
- Registra le decisioni significative in docs/decisions/ con contesto, scelta, motivazione, alternative e conseguenze. Per una sostituzione collega decisione precedente, fonte e data.

## Contesto e ragionamento
- Cerca prima per ID, percorso o simbolo. Leggi intervalli mirati, raggruppa letture indipendenti e riusa risultati a SHA invariato. Esegui diff circoscritti. Apri log dettagliati quando occorre diagnosticare un errore.
- Profondità ordinaria Medium per sviluppo, refactoring e test. Instant per testo, CSS e piccoli ritocchi. High per motore, sicurezza, architettura e debugging complesso. Extra High solo in casi eccezionali. Se il selettore è indisponibile, adatta il metodo e suggerisci cambi manuali solo con beneficio concreto.
- Evita scansioni e controlli ripetuti senza variazioni rilevanti. In chat riporta esiti, commit, blocchi e prossima azione in breve. Evita copie del codice e stime dei token residui.

## Checkpoint e interruzioni
- Segna IN_PROGRESS all’avvio. Esegui verifiche mirate tramite la skill di testing. Per modifiche funzionali esegui npm test e npm run build prima del rilascio, includendo gli artefatti verificati. Non editare manualmente gli asset generati.
- Aggiorna ROADMAP.md e sostituisci lo stato obsoleto in HANDOFF.md. Registra test superati, falliti, in corso o non eseguiti e perché. Per ogni blocco indica dipendenza e azione di sblocco.
- Commit circoscritti con ID attività, push incrementale e verifica dello SHA remoto e dei file. Se HEAD è cambiato, integra e riverifica le parti interessate. Vietato force push senza autorizzazione.
- Prima di perdere accesso o contesto salva anche il lavoro parziale coerente, identifica ciò che resta e verifica il push. Se la verifica remota fallisce, comunicalo. Suggerisci una nuova chat anticipata solo in presenza di un limite concreto.
- Chiedi intervento per azioni distruttive, scelte architetturali rilevanti, variazioni sostanziali di requisiti, costi, permessi, conflitti o ambiguità realmente bloccanti.

## Chiusura e reset
Verifica tutti i criteri e la suite completa pertinente alla milestone. Aggiorna roadmap e handoff, architettura, skill e ADR quando interessati. Esegui commit, push e verifica remota. Solo allora comunica:

**MILESTONE COMPLETATA** — milestone, funzionalità, test e risultati, commit e push verificati, problemi residui, avanzamento roadmap, prossima milestone e modello/livello consigliato.

**CONTEXT RESET CONSIGLIATO** — Apri una nuova conversazione nel progetto D&D e invia «Prosegui autonomamente con la roadmap di D-DSimulator, seguendo AGENTS.md e ripartendo dall’ultimo checkpoint HANDOFF.md.»

Fermati prima della milestone successiva.
