# Checkpoint · 17 dicembre 2026

**Branch** main. **Milestone chiusa** M0, OPS-01 e OPS-02. **Prossima attività** M1 / SRD-02 (TODO). Ultimo sviluppo funzionale verificato: c22fcd6, concentrazione e salvezze fuori turno. Ultimo commit tecnico verificato: 96c5c8d.

## Modifiche e verifiche
- 78d08a2 ha introdotto protocollo, roadmap con archivio integrale, architettura, ADR e cinque skill selettive. Verificati collegamenti e uguaglianza del registro con la roadmap originaria.
- La prima CI 50068125590 ha rilevato due import Node senza tipi. 96c5c8d sposta la pulizia di docs/assets in npm prebuild; Vite conserva skill e ADR.
- [CI 50068487475](https://github.com/greek19/D-DSimulator/actions/runs/50068487475): 146/146 test, API multiplayer reale, controllo TypeScript, build e confronto dei Markdown dopo la build superati. [Pages 50068484076](https://github.com/greek19/D-DSimulator/actions/runs/50068484076) riuscito.
- Test browser applicativi e SQL non rieseguiti per M0: nessuna modifica a flussi, motore o schema. Le precedenti verifiche Chromium/WebKit sono nel registro. Lint dedicato non configurato.

## Ripresa
Leggere M1 nella roadmap, docs/skills/motore.md, la sezione capacità di classe del README e src/features.ts. Individuare una capacità di classe singola ancora arbitrata, delimitare fonte SRD, livello, costo e limiti prima del codice. Verificare in particolare compatibilità delle schede precedenti e modalità semplificata. src/focus.ts gestisce già la concentrazione.

DEV-01 richiede iPad Safari e due telefoni. La prova semplificata prevista dall’utente non ha ancora un esito registrato. SRC-01 richiede la fonte originale R2. Entrambi indipendenti da M1. Multiclasse solo proposta.
