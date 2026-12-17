# Architettura del Tavolo del Master

## Stato in produzione
React 19 e TypeScript, Vite 7 con base relativa, Three.js e qrcode-generator. Il tablet orchestra il tavolo in src/main.tsx; Setup e Lobby preparano partita e posti. Controls, Encounter, Map e DMPanel gestiscono la vista master, PlayerGame la scheda personale. DeviceCheck e Narrator consentono di provare voce, storage e telefoni.
 
La configurazione sceglie regole, assistenza, durata, giocatori, narrazione e dadi. Seguono lobby o schede locali, campagna pronta, importata o generata, prologo, esplorazione, prove e incontri, pausa/ripresa e riepilogo. La mappa dei luoghi è un grafo; la griglia tattica dello scontro è separata. Il diario registra azioni ed esiti.

## Stato, motore e confini
- src/game.ts e src/party.ts gestiscono campagna, giocatori, turni, luoghi e applicazione dei comandi. rules, progression, gear, combat, focus e arena implementano il sottoinsieme deterministico. Ogni scheda conserva risorse e preferenza dadi. Le regole lasciate al master sono elencate nel [manuale](README.md).
- src/lobbyTransport.ts collega le viste allo stato locale del browser o al servizio online. Web Locks coordina le schede locali. Online dd-table filtra le viste, controlla comandi e revisione; Postgres confronta la versione sotto lock. Il polling si sospende a pagina nascosta. Conservare compatibilità dei salvataggi e credenziali dopo ricarica e rotazione.
- src/campaignGenerator.ts tratta il JSON importato come input esterno. dd-campaign interroga Groq lato server. Il DM propone effetti strutturati; il motore ricontrolla stato e condizioni prima di applicarli. Testo e gioco locale restano fruibili senza AI.
- Supabase Edge Functions, RPC e schema privato con RLS separano accesso master e posto. Scadenze, budget, staging Deno, migrazioni e segreti sono documentati nel [runbook backend](supabase/README.md).

## Verifica e pubblicazione
Node 24 esegue i test TypeScript con node:test. La build comprende tsc --noEmit. tests/table.cjs esercita i flussi con Chromium e WebKit; supabase/smoke.mjs verifica il servizio reale. Il workflow build-docs pubblica gli asset verificati su main/docs; le funzioni Edge hanno un rilascio separato. docs/skills e docs/decisions contengono sorgenti pubbliche da preservare nella build.

## Evoluzioni
[Roadmap operativa](ROADMAP.md) per ulteriori capacità SRD, integrazione e prove fisiche. Il multiclasse è opzionale. L’edizione supportata è il sottoinsieme SRD 5.1 documentato.
