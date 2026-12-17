# Stato, persistenza e sicurezza multiplayer

**Scopo e utilizzo.** Comandi, inviti, proiezioni, migrazioni o ripresa.

**Principi e convenzioni.** Segui lobbyTransport, party e dd-table fino alla RPC. Controlla ruolo, posto, turno e revisione. Aggiorna i default compatibili con gli stati precedenti.

**Vincoli ed errori da evitare.** Evita segreti nelle fixture e nei log. Non inviare campi privati alla vista altrui né migrare usando lobby.sql storico.

## Checklist di verifica

- Verifica due identità isolate, richiesta obsoleta, retry dopo risposta persa, revoca e ripresa. Per SQL usa le transazioni di verifica del runbook.
- Registra nel checkpoint il comando o la prova osservata e i limiti residui.
