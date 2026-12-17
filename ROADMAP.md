# Roadmap operativa

[Requisiti R1–R25, accordi originali, stime ed evidenze pregresse](ROADMAP-HISTORY.md) · [Checkpoint corrente](HANDOFF.md).
Gli ID R restano stabili. Nel registro storico le indicazioni datate descrivono lo stato di quel rilascio. Le priorità operative seguono i prossimi interventi del 17 dicembre. Il collaudo fisico è indipendente e si può registrare appena disponibile.

Stati: TODO, IN_PROGRESS, BLOCKED, DONE. P0 indica un prerequisito immediato, P1 il percorso pianificato, P2 una verifica indipendente. Per ogni riga la chiusura richiede il criterio specifico, evidenza ripetibile o verbale fisico, documentazione allineata e commit verificato sul remoto. La milestone chiude quando tutte le sue righe sono DONE e le verifiche di AGENTS.md sono superate.

| Milestone / ID | Priorità | Stato | Dipendenze | Attività e accettazione | Evidenza di chiusura |
|---|---|---|---|---|---|
| M0 / OPS-01 | P0 | DONE | HEAD main | Protocollo, architettura, ADR, guide selettive e roadmap tracciabile | Registro originario conservato integralmente, percorsi verificati |
| M0 / OPS-02 | P0 | DONE | OPS-01 | Ripresa da handoff e conservazione delle guide durante la build | Verifica automatica CI e SHA remoto, vedi handoff |
| M0 / OPS-03 | P2 | DONE | OPS-02 | Pulizia delle stanze di prova e ripristino locale selettivo su richiesta | Database verificato con zero stanze e posti. Ripristino, annullamento e conservazione dei dati estranei verificati su Chromium e WebKit |
| M1 / SRD-01 | P1 | DONE | R16, R19 | Sfocatura, durata, interruzione e salvezza fuori turno dopo riconnessione | c22fcd6, CI 50021041986 |
| M1 / SRD-02 | P1 | DONE | SRD-01 | Talento affidabile del Ladro dal livello 11 in 5e. Fonte, costo, durata e limiti del master nel README | 5510b0f, 147 test e [CI 50070386885](https://github.com/greek19/D-DSimulator/actions/runs/50070386885). Caso nominale, limite, vecchia scheda e modalità semplificata verificati |
| M2 / REL-01 | P1 | DONE | SRD-02 | Integrare e rilasciare il blocco classi singole R16/R19 senza perdere sessioni | dd-table v25, ripresa da v24, 147 test, build e asset Pages identici, multiplayer online e [CI 50072525070](https://github.com/greek19/D-DSimulator/actions/runs/50072525070) |
| M3 / DEV-01 | P2 | BLOCKED | Safari iPad e due telefoni reali | Eseguire il protocollo fisico nel registro, inclusi voce, QR separati, cambio rete e ripresa | Modelli, versioni ed esiti anonimizzati registrati |
| M4 / SRC-01 | P2 | BLOCKED | Fonte originale R2 | Confrontare accordi mancanti con conferme successive | Decisioni attribuite o conflitti espliciti, nessuna trascrizione privata |
| M5 / MAP-01 | P1 | DONE | REL-01 | Mappa master a schermo intero, chat a scomparsa e illustrazioni di interni e boschi nelle caselle rivelate | 147 test, build e collaudo Chromium/WebKit su bozza chat, layout a 360 px, interni, foreste e nebbia |
| M5 / MAP-02 | P1 | DONE | MAP-01 | Ambienti continui e distinti sulla griglia locale, con nebbia, zoom e pedine leggibili | Otto scenari WebP, verifica visiva della costa con/senza nebbia, build, 147 test e Chromium/WebKit in 5e e semplificato |
| M5 / MAP-03 | P1 | DONE | MAP-02 | Orientamento originale delle illustrazioni e rotazione manuale a scatti di 90° per zona, anche a schermo intero | 147 test, build e collaudo Chromium/WebKit, inclusa la rotazione completa a 360 px con pedine e nebbia |
| M6 / AUTH-01 | P1 | BLOCKED | Modello di accesso per host e ospiti, provider OAuth configurato e hosting protetto | Limitare l'accesso al portale alle persone autorizzate con Google e lista di accesso verificata dal server. Conservare una modalità di ingresso via QR approvata per gli ospiti | Verificare utenti autorizzati, utenti esclusi, inviti già emessi e ripresa |
| M7 / TRY-01 | P1 | BLOCKED | BASE-03, BASE-07 | One-shot guidata per due principianti con tablet del Master AI e due telefoni, durata massima 20 minuti | Build e flusso WebKit con tre profili isolati superati. Resta il collaudo fisico con inferenza reale e codice privato. |

## Milestone pregresse consolidate

BASE rappresenta il perimetro software già verificato nelle fasi storiche 0–4. La sua chiusura riguarda le evidenze elencate; R2, le prove fisiche e le estensioni SRD mantengono le proprie righe operative. Per ogni riga la priorità è quella già evasa, lo stato è DONE e le dipendenze operative sono i moduli e i servizi indicati nella tabella iniziale del registro per i relativi requisiti.

| ID in BASE | Requisiti | Accettazione | Evidenza di completamento |
|---|---|---|---|
| BASE-01 | R1, R3, R25 | Repository e checkpoint recuperabili | Commit storici da 4d71ccd e protocollo M0 |
| BASE-02 | R4, R5, R11 | Percorso introduttivo e azioni libere su motore indipendente dalla storia | Demo 4385e2c superata da R11; test game, party e continuità |
| BASE-03 | R6, R8, R9, R15 | Avvio da tablet, lobby, turni condivisi e riepilogo | tests/table.cjs con profili isolati; prova fisica in DEV-01 |
| BASE-04 | R7, R10, R24 | Compilare React/TS e servire main/docs | CI e Pages di c22fcd6 |
| BASE-05 | R12, R18 | Grafo con percorsi alternativi, mappa locale, nebbia e pedine | Test game e continuity; rilascio tattico 8db5185 |
| BASE-06 | R13, R21 | Dadi fisici e animati, modificatori e log individuale | Test dice, combat e prova browser |
| BASE-07 | R14 | Generare campagne e validare le conseguenze proposte dal DM | Verifiche Groq storiche e test dm, automaticCampaign e continuity |
| BASE-08 | R16 | Offrire modalità semplificata e sottoinsieme 5e con assistenza selezionabile | Test progression, encounters e combat; ampliamento in M1 |
| BASE-09 | R17 | Pausa, ripresa, scadenze e trasferimento del master | Verifica transazionale e trasferimento fra profili Chromium |
| BASE-10 | R19, R20 | Isolare le schede, validare comandi concorrenti, consentire correzioni host | Prove HTTP e multiplayer; percorso fisico in DEV-01 |
| BASE-11 | R22 | Voce facoltativa con testo, pausa e velocità | Chromium/WebKit con sintesi simulata; ascolto reale in DEV-01 |
| BASE-12 | R23 | Usare i servizi già configurati e documentare quote e limiti | Runbook Supabase e verifiche del registro storico |

## Proposte e limiti
Le prove di R1–R25, la demo R4 superata da R11, i limiti di R2 e i criteri originali restano nel registro collegato. Il percorso rapido semplificato è disponibile per la prova dell’utente. Il collaudo browser simulato non sostituisce DEV-01.
Il multiclasse rimane una proposta opzionale (prerequisiti, livelli separati, slot condivisi e retrocompatibilità). Le stime storiche non sono scadenze. Ulteriori estensioni SRD vanno delimitate prima dell’implementazione, senza promuovere automaticamente proposte a requisiti.
