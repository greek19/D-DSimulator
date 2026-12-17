# D&D Simulator · 17 dicembre 2026

## Stato operativo · 17 dicembre 2026

[Apri il tavolo](https://greek19.github.io/D-DSimulator/) · [Uso e prove](README.md) · [Gestione del servizio](supabase/README.md)

Versione applicativa verificata [c22fcd6](https://github.com/greek19/D-DSimulator/commit/c22fcd63d9431e3d94aa56085b378d4701f3aa12) su main/docs. Questa tabella sostituisce le indicazioni di stato dei prototipi riportate più avanti. Gli accordi, le proposte e le motivazioni precedenti restano nel registro storico. Fonti dei requisiti R1–R13 nelle rispettive sezioni del registro e R14–R25 nella roadmap consolidata. Indicazioni aggiuntive del 16 dicembre da parte dell’utente per sviluppo autonomo, costo aggiuntivo zero e salvataggi frequenti su GitHub.

| Requisiti e fase | Risultato, dipendenze e criterio | Evidenza e stato |
|---|---|---|
| R1–R3 · 0–1 | Conservare accordi e avanzamento nel repository. La cronologia chiarisce tablet, pannelli, telefoni e ordine del gioco. | Commit iniziali da 4d71ccd, consolidamento 9d65c5d, salvataggi d9d8a00, 1d88f69, 384a631, 6e6e01e e 633e2b8. R2 parziale per mancanza della registrazione integrale della prima sessione. Nessuna trascrizione privata pubblicata. |
| R4–R5 · 2 | La cripta dimostrativa del commit 4385e2c è stata superata da R11. Restano scelte libere, guida e dadi fisici o digitali. | R4 storico, R5 verificato da dice.test.ts, party.test.ts, continuity.test.ts e tests/table.cjs. |
| R6, R8–R9, R15 · 3 | Dal tablet al riepilogo, con lobby, inviti individuali, personaggi, azioni, mappa e diario. Dipende da Setup.tsx, Lobby.tsx, main.tsx, Controls.tsx, PlayerGame.tsx e servizio dd-table. | tests/table.cjs locale e online, due QR decodificati da immagini, tre profili isolati. Restano i dispositivi fisici. |
| R7, R10, R24 · 4 | React e TypeScript in src/, build Vite versionata in docs/, pubblicazione da main/docs. | [CI 50021041986](https://github.com/greek19/D-DSimulator/actions/runs/50021041986) e [Pages 50021039035](https://github.com/greek19/D-DSimulator/actions/runs/50021039035) riusciti. 146 test superati al rilascio della concentrazione. Pagina, JavaScript, CSS e attribuzione SRD verificati byte per byte su Pages. |
| R11–R12, R18 · 3 | Partita indipendente dall’avventura. Grafo estendibile con passaggi alternativi, paesaggi SVG per ambiente, zoom, griglia locale 9×7, nebbia persistente e pedine. Il gruppo condivide la macrozona. | game.ts, atlas.ts, Relief.tsx e Map.tsx. game.test.ts e continuity.test.ts per collegamenti, percorsi e coordinate. L’host vede la mappa, il telefono solo la sua zona e posizione. |
| R13, R21 · 3 | Dadi animati d4–d20, movimento ridotto, preferenza individuale, modificatori e log. Valori fisici verificati anche per prove doppie, attacchi, danni e magie. | Die.tsx, dice.ts, poly.ts, rules.ts e combat.ts. Test del motore e prova browser. Iniziativa automatica o dalle schede. Tiri degli avversari e recupero al riposo automatici. |
| R14 · 3 | AI opzionale su server, personaggi non giocanti, azioni libere, note cifrate, memoria cumulativa, conseguenze strutturate e approvazione manuale oppure automatica. Dipende da dd-campaign, dm.ts, DMPanel.tsx, effects.ts e party.ts. | Generazione e narrazione Groq reali verificate sul server con dati sintetici. Test automaticCampaign, dm, party e continuity per validazione, memoria, esito e scarto delle risposte obsolete. Test browser separato con risposte simulate. Il tablet deve restare aperto per l’automazione. |
| R16 · 3 | Modalità semplificata oppure 12 profili 5e SRD 5.1 con livelli 1–20. Tutorial interattivo, suggerimenti, modalità libera e guida. Il motore risolve prove, competenze, vantaggio, salvezze, incontri personalizzabili, tecniche, stabilizzazione e recupero. | progression.ts, rules.ts, gear.ts, features.ts, combat.ts, encounters.ts, Encounter.tsx, Progress.tsx, Controls.tsx e test progression, encounters, continuity e combat. Copertura parziale del regolamento 5e. Perimetro e decisioni da arbitrare nel README. |
| R17 · 3 | Orologio 5e condiviso con riposi e viaggi, pausa, incontri, tempo previsto, ripresa dopo ricarica e su un altro tablet tramite credenziale host. Stato condiviso con PF, slot, inventario, posizioni, diario recente, combattimento e missioni. | timing.ts, sessionSetup.ts, party.ts, main.tsx e continuity.sql. Verifica transazionale oltre 24 ore, salvataggio e ripresa del combattimento da un altro profilo Chromium su Pages. Scadenza mobile di 90 giorni per le campagne. |
| R19–R20 · 3 | Scheda privata, inventario modificabile, equipaggiamento e risorse di classe. Il server valida i comandi e rifiuta i conflitti. L’host sospende, annulla prove, rettifica i PF anche durante lo scontro, applica danni o cure di gruppo e rinnova gli inviti. | lobbyTransport.ts, invitation.ts, dd-table, continuity.sql, verify-continuity.sql, smoke.mjs e tests/table.cjs. Verifiche HTTP e browser con identità distinte. Una risposta persa durante il salvataggio produce un solo avanzamento. Resta la prova con fotocamera e due telefoni reali. |
| R22 · 3 | Voce facoltativa con testo, velocità, pausa, ripresa e ripetizione. | Narrator.tsx, DeviceCheck.tsx e tests/table.cjs. Comandi controllati con sintesi simulata in Chromium e WebKit. Audio su Safari iPad ancora da ascoltare. |
| R23, R25 · 4 | Solo servizi già configurati, nessun nuovo piano. Aggiornare questa tabella e salvare su GitHub con ogni rilascio verificato. | Limiti e scadenze in supabase/README.md. Advisor di sicurezza dopo le modifiche con quattro INFO sulle tabelle private senza policy pubbliche, nessun avviso di livello superiore. |

### Perimetro della verifica

La cronologia conserva anche le caselle aperte e i passi successivi dei prototipi. Per riprendere il lavoro usare la tabella qui sopra. Il profilo 5e applica le regole del sottoinsieme documentato, con dodici classi singole, dieci incantesimi con slot e cinque trucchetti. Le altre opzioni del regolamento richiedono l’arbitraggio del master. I limiti di conservazione e di utilizzo dei servizi gratuiti sono scelte tecniche modificabili.

R2 resta limitato alle fonti disponibili. L’audio integrale iniziale non è stato recuperato. Nuove decisioni ricavate da quella fonte andranno confrontate con le conferme successive prima di modificare il gioco.

### Stima del lavoro residuo al 17 dicembre 2026

Stima tecnica in ore effettive per estendere il profilo SRD 5.1. Le voci sotto sono proposte di implementazione di R16 e R19. Il perimetro esclude la codifica integrale dei manuali e di tutti gli incantesimi.

| Prossimi interventi | Criterio di verifica | Ore |
|---|---|---:|
| Capacità e magie | Ulteriori capacità delle classi singole, concentrazione e durata degli effetti con salvataggi e interruzioni | 8–14 |
| Multiclasse opzionale | Controlli sui prerequisiti, livelli separati, slot condivisi e conservazione delle vecchie schede | 8–14 |
| Integrazione e rilascio | Regressioni su salvataggi, convalida dei comandi, prova multiplayer e confronto con Pages | 4–6 |

Zaino e munizioni verificati con 04158f4 e griglia tattica con 8db5185. Stima residua 12–20 ore per le classi singole, 20–34 ore includendo il multiclasse. Aggiungere 1–2 ore per il collaudo fisico sotto descritto, salvo difetti specifici dei dispositivi. Le attese di disponibilità dei dispositivi e delle quote gratuite non sono conteggiate. La fonte mancante di R2 resta indipendente da questi sviluppi.

### Verifica che richiede dispositivi fisici

Serve un iPad con Safari e due telefoni con fotocamera. Sul sito pubblico aprire Prova audio e telefoni, controllare la voce e il QR di prova. Poi selezionare una campagna con voce, creare la lobby online e inquadrare un QR distinto per telefono. Controllare che ogni partecipante veda solo la propria scheda. Eseguire una prova con vantaggio, confrontare l’esito sui tre dispositivi, cambiare rete su un telefono e riaprire l’invito. Sospendere la voce, riprenderla e ripeterla a velocità diversa. Chiudere un incontro con combattimento attivo e verificare la ripresa. Annotare browser, versioni e risultati senza pubblicare link di accesso.

### Registro storico delle decisioni


## Ripresa · 16 dicembre 2026 · R9

Fonte: richiesta vocale successiva a 5c01a8c. La priorità passa dall’incontro col custode al percorso completo per provare la partita dall’inizio. R8 e R9 richiedono avvio da tablet, scelta del tipo di partita, generazione della mappa, gioco fino alla conclusione. La cripta R4 resta accessibile separatamente. R7 mantiene main/docs. R5 conserva guida e dadi manuali o digitali. R6 rimane aperto.

Recupero R2 parziale. Consultati cronologia disponibile, archivio iniziale e repository. Mancano il parlato integrale della prima sessione e i dettagli della plancia. Domande aperte: quali pannelli erano previsti? Come entrano i telefoni? Non fissare architettura o edizione sulla base del prototipo.

P2, proposta reversibile. Gruppo locale a turni, esplorazione o corsa contro il tempo, mappa a bivi, esito e riepilogo. Verificare che ogni percorso arrivi al finale e che ricominciare azzeri la sessione.

## Registro storico iniziale

Leggere AGENTS.md e questa pagina. Eseguire `node --test` nella cartella estratta (verificato con Node 24, nessuna dipendenza). Controllare il ramo main di greek19/D-DSimulator prima di pubblicare. Al primo controllo era vuoto. Dopo un primo errore 403, il 16 dicembre la scrittura è riuscita. Vedi aggiornamento in fondo. Non sovrascrivere eventuali sviluppi successivi.

## Accordi del 16 dicembre

| ID | Richiesta dell’utente | Verifica |
|---|---|---|
| R1 | Riprendere lo sviluppo tra sessioni | Ogni consegna indica stato, prove, blocchi e prossima azione |
| R2 | Conservare tutte le decisioni dall’inizio alla fine | Collegare ogni decisione a una fase e a un test o controllo. Copertura ancora incompleta |
| R3 | Sviluppare e pubblicare sul repository indicato | Rileggere i file dal commit remoto. Scrittura confermata dal commit 4d71ccd |

## Fasi e criteri di chiusura

- [x] 0 · Continuità locale. ROADMAP.md e AGENTS.md presenti nel pacchetto.
- [ ] 1 · Recuperare gli accordi vocali mancanti. Acquisire il riepilogo della sessione precedente, identificare primo scenario, regole, piattaforma e vincoli tecnici. Assegnare un ID a ogni requisito e registrare eventuali conflitti prima delle scelte dipendenti.
- [x] 2 · Sul primo scenario confermato, descrivere stato iniziale, azione ed esito atteso. Implementare un percorso completo e un caso limite con test ripetibili.
- [ ] 3 · Per ciascun ulteriore scenario della fase 1 aggiungere una voce autonoma con dipendenze, file, stato e test. Verificare anche la compatibilità con gli scenari precedenti.
- [ ] 4 · Consegna. Verificare da una copia pulita, documentare avvio e limiti e controllare che ogni requisito abbia una prova. Pubblicare e verificare il commit remoto.

## Registro tecnico

16 dicembre · P1, proposta reversibile. dice.mjs espone roll(numero, facce, modificatore, generatore). Esempio di prova con Node nella directory del progetto

```sh
node --input-type=module -e "import {roll} from './docs/dice.mjs'; console.log(roll(2,6,3))"
```

dice.test.mjs copre estremi, penalità, bonus e input errati. Tre test superati. I limiti di 1000 dadi e un milione di facce sono tecnici. Nessuna edizione o architettura è stata fissata. Integrare P1 solo se coerente con la fase 1.

## Aggiornamento del 16 dicembre · dopo e066481

R3 verificato sui quattro file iniziali. Fase 1 parziale. La conferma vocale della cripta permette di sviluppare la fase 2 mentre restano aperte le scelte per le sessioni condivise.

- R4 · Accordo vocale, fase 2. Avventura guidata per principianti. Davanti alla porta si sceglie fra impronte e forza, si vede la regola e si entra anche dopo un fallimento. index.html e scene.mjs. Verifica in scene.test.mjs.
- R5 · Proposta accolta, fase 2. Scheda semplice e tiro digitale o manuale. P1 integrato. Scelte di prototipo reversibili: Lia, difficoltà 12, bonus +3 e +2, pagina web locale. Nessuna edizione fissata.
- R6 · Fase 3 aperta, dalla proposta vocale. Consentire idee libere oltre alle opzioni guidate e schede individuali sincronizzate. Verificare che due giocatori vedano la medesima conseguenza. Ora la narrazione è predefinita e si usa un solo dispositivo.
- Prossimo passo · Verificare su browser mobile e sviluppare l’incontro col custode conservando l’esito dell’ingresso.

Avvio dalla radice con Python 3: `python -m http.server 8000 --directory docs --bind 127.0.0.1`, poi http://127.0.0.1:8000. Test con Node 24: `node --test`, 8 superati, inclusi successi sulla soglia, fallimenti e tiro digitale con DOM simulato. Chromium locale assente, resa e validazione del modulo da verificare in browser.

## R7 · GitHub Pages · 16 dicembre 2026

Richiesta vocale, fase 4. Prima ipotesi tecnica superata: pubblicare dalla radice di main senza build. README.md collega il sito, .nojekyll evita elaborazioni Jekyll. Verifica di rilascio: aprire il link, seguire le impronte e completare un tiro. Al primo controllo l’URL rispondeva 404. Confermare il deploy prima di considerare il sito online.

R7 aggiornato il 16 dicembre per conferma dell’utente. La sorgente già configurata è main, cartella /docs. Sostituisce l’ipotesi della radice. Spostati index.html, scene.mjs, dice.mjs e .nojekyll in docs. Aggiornati entrambi i test e README.md. Verificare che il sito serva la scena e i due moduli relativi dal percorso /D-DSimulator/.
Verifica locale: 8 test superati e risposte HTTP 200 per pagina e moduli sotto /D-DSimulator/.

## R8 · Flusso dal tablet · 16 dicembre 2026

Fonte: conferma vocale dell’utente. R7 verificato per la demo pubblicata con e9707ea, apertura e funzionamento confermati dall’utente nel browser.

Priorità per le fasi 1 e 3, prima dell’incontro col custode: il flusso di gioco parte dall’interfaccia del tablet. Criterio di accettazione: un gruppo può avviare la sessione dal tablet prima di usare i telefoni per le schede personali (R6). Da verificare con prova su tablet. La demo attuale apre direttamente la cripta. Prossimo passo: ricostruire la prima schermata e i suoi comandi. Disposizione dei pannelli e modalità di collegamento dei telefoni ancora da confermare.


## Stato corrente · 16 dicembre 2026 · R9 e R10

- R9 · Conferma in questa chat. Plancia del master sul tablet con mappa centrale, diario laterale, accesso rapido a regole e dadi. Implementato in src/main.tsx, Map.tsx, game.ts, dice.ts e style.css. La scelta precede la mappa. Il tutorial è opzionale. P2 usa una soglia di punti in quattro turni invece di un timer. Nomi, composizione delle isole e punteggi sono scelte del prototipo.
- R10 · Ultima correzione vocale. React sostituisce la richiesta Vue appena ritirata. TypeScript e sorgenti in src/, build Vite in docs/ su main. Sostituisce i moduli JS scritti direttamente in docs. Comandi correnti nel README.
- Verifiche locali Node 24, 20 test inclusi tutti gli otto percorsi per modalità e prove estreme. Build con controllo TypeScript. Chromium touch simulato 1024×768, 768×1024 e 390×844, tutorial, rigenerazione, regole, dadi, sfida fino al risultato e nuova partita. Corretto overflow su schermo stretto. Da provare su iPad reale.
- Prossimo passo R6, collegamento schede personali alla sessione e azioni libere. Per ora dispositivo condiviso, nessuna persistenza, mappa a bivi con topologia fissa e luoghi variabili. Regole introduttive semplificate.

## Priorità corrente · 16 dicembre 2026 · R11–R13

- R11 · Decisione vocale del master, sostituisce R4 e la parte dimostrativa R9. Prima il motore indipendente dalla storia. Rimossi scenari preimpostati, percorsi fissi e obiettivi codificati. src/game.ts e src/main.tsx gestiscono creazione, turni, posizione, tiri, diario e riepilogo. Scelte provvisorie: una sessione locale nel browser e conclusione manuale. R6 ancora aperto.
- R12 · La mappa dipende dalla campagna del master. src/Map.tsx genera la griglia dal grafo dei luoghi con zoom e dettagli. Per ora un collegamento bidirezionale per ogni nuovo luogo. Prossime estensioni: percorsi ciclici, ambienti e cartografia locale illustrata in funzione dei dati di campagna. Le illustrazioni di prova sono escluse dalla build.
- R13 · Richiesta vocale di lancio animato. src/Die.tsx e src/poly.ts animano i sei poliedri sul valore estratto da src/dice.ts. Con movimento ridotto si mostra il risultato finale. I tiri fisici vengono registrati direttamente.
- Verifica: npm run build e 12 test in src/*.test.ts, comprese tutte le facce e la validazione delle connessioni. Chromium touch simulato 1024×768, 768×1024, 390×844: campagna vuota, aggiunta zona, zoom, movimento, turno, lancio, ricaricamento con verifica di posizione, risultato e giocatore, conclusione e riapertura configurazione. Il test non copre Safari su dispositivo reale.


## Roadmap consolidata · 16 dicembre 2026 · R14–R25

Questa sezione prevale sulle ipotesi dei prototipi storici. Le campagne dimostrative e l'editor manuale non costituiscono il flusso finale. Nessuna campagna fissa deve essere richiesta al gruppo. I requisiti sotto derivano dagli accordi recuperati nella conversazione; i dettagli tecnici non confermati sono proposte reversibili.

| ID | Requisito | Stato / criterio di accettazione |
|---|---|---|
| R14 | AI Dungeon Master: genera una campagna originale dalle impostazioni, narra, interpreta NPC, gestisce conseguenze e memoria | Parziale: contratto e validazione JSON in src/campaignGenerator.ts; nessun provider automatico, nessuna integrazione UI. Verificare generazione reale e azioni libere, senza editor obbligatorio. |
| R15 | Flusso tablet dall'inizio: nuova partita o ripresa, configurazione spiegata, lobby, generazione, gioco, conclusione | Aperto. Test end-to-end da nuova partita a riepilogo, senza dati di campagna inseriti a mano. |
| R16 | D&D 5e o modalità semplificata; tutorial, guidata o libera; spiegazioni delle regole anche durante il gioco | Aperto. Motore deterministico separato dall'AI; edizione SRD 2014/2024 da decidere, usare solo materiale autorizzato. Il selettore 5e non equivale a supporto 5e. |
| R17 | One-shot circa 2–3 ore o campagna su più sessioni; pausa e ripresa | Parziale: salvataggio locale del prototipo; verificare ripresa di stato, storia, inventario, posizioni, combattimento e missioni. |
| R18 | Tablet in orizzontale: mappa fantasy illustrata, griglia, macrozone esplorabili e mappe locali, zoom, token, diario, guida, pannello sessione | Parziale: grafo e zoom del prototipo. Generare ambienti e mappe dai dati della campagna, non da una storia fissa. Fog of war e informazioni riservate al master. |
| R19 | Ogni giocatore entra dal telefono via QR, crea il personaggio e gestisce azioni, statistiche, classe/specie/background, inventario, abilità e incantesimi | Aperto. Test con tablet e due telefoni, isolamento delle schede, riconnessione. |
| R20 | Multiplayer reale con stato autorevole e sincronizzato, convalida comandi, host può sospendere e correggere | Aperto. Verificare concorrenza, accessi e recupero dopo disconnessione. L'AI propone azioni strutturate, non scrive direttamente nel DB. |
| R21 | Dadi fisici (inserimento manuale) o digitali con animazione, modificatori e log; preferenze per giocatore | Parziale: R13, manca integrazione individuale e motore regole. |
| R22 | Narrazione del master testuale o vocale, modificabile durante il gioco; testo sempre disponibile | Aperto. Proposta: Web Speech API gratuita, play/pausa/ripeti/velocità, verifica su Safari iPad. |
| R23 | Nessun costo aggiuntivo; funziona senza PC, da browser iPad e telefoni | Aperto. Pages per frontend; valutare Supabase free per realtime e funzioni server, provider AI gratuito da verificare. Non attivare fatturazione senza approvazione. Nessuna chiave nel frontend. ChatGPT Plus non include API. |
| R24 | React + TypeScript, sorgenti in src/, build in docs/, Pages main/docs | Attivo. Non pubblicare build non verificata; mantenere sorgenti e build coerenti per ogni rilascio UI. |
| R25 | Continuità del progetto, roadmap con stati, criteri, decisioni, test e blocchi | Attivo. Prima di ogni modifica leggere roadmap e HEAD; non segnare completato senza evidenza. |

### Sequenza di sviluppo

1. Motore base e contratto AI: configurazione, schema validato, mappa generata dai dati, azioni, stato persistente, dadi animati. Eliminare l'editor manuale dal percorso principale; eventuale editor separato solo come strumento tecnico.
2. Lobby tablet, schede telefono e QR, sincronizzazione reale. Una demo sul singolo browser non è multiplayer.
3. Regole deterministiche, personaggi, combattimento, fog of war, cartografia a più livelli.
4. Provider AI gratuito verificato e server-side, narrazione interattiva, memoria e tutorial; prova con campagna generata realmente e conseguenze coerenti.
5. Campagne multi-sessione, voce, rifinitura visiva, test su iPad e telefoni reali.

Le fasi possono sovrapporsi ma la prima versione utilizzabile dal gruppo richiede generazione AI reale e collegamento multiplayer. L'importazione manuale di JSON generato in ChatGPT è solo un adapter di sviluppo/fallback senza costo, non il prodotto finale. Proposte future: editor mappe, audio ambientale, provider locale su PC. Non sono requisiti bloccanti.

### Stato della consegna

- Commit 3d5de97 e ce8a6f2: contratto di generazione e sette test. Eseguiti localmente con Node 22 e --experimental-strip-types, tutti superati. Vincoli provvisori: 1–12 giocatori, 1–12 ore per sessione, 3–24 zone con grafo ad albero. Non sono limiti finali del gioco.
- Il checkout diretto dal container non è disponibile (DNS GitHub); accesso tramite connettore funzionante. Nessuna nuova build UI in docs/ in questa consegna, nessuna integrazione automatica AI, nessun servizio esterno attivato.
- Prossimo passo: configuratore tablet con regole, assistenza, durata, giocatori, dadi e narrazione; collegarlo al contratto AI e alla mappa. Selezionare un provider gratuito con credenziali server-side e testarlo prima di dichiarare la generazione automatica operativa.


### Aggiornamento · configuratore tablet e sessione locale

- R14/R15: src/Setup.tsx sostituisce l'editor manuale nel percorso principale. Configurazione con descrizioni, riepilogo, generazione tramite adapter manuale temporaneo e avvio dalla risposta AI validata. Nessun provider automatico ancora. Il flusso non è completo senza lobby, QR e DM interattivo.
- R16/R21/R22: selezione tutorial/guidata/libera, preferenza dadi e voce, modificabili in sessione. Il tutorial è per ora un suggerimento contestuale, non un corso interattivo. La sintesi vocale legge il prologo su richiesta; Safari non verificato. Il regolamento 5e non è implementato.
- R17: src/sessionSetup.ts avvia la mappa dai dati generati, salva prologo e preferenze, conserva posizione/turni/diario con pausa e ripresa locale. Migrazione della sessione table-v1; le bozze dell'editor non vengono migrate. Note riservate del master non persistite sul tablet; saranno gestite dal backend. Non è ancora una persistenza multi-dispositivo o della memoria AI.
- R18: la mappa continua a usare il grafo esistente. Ambienti illustrati, livelli locali, fog of war e token individuali ancora aperti.
- Verifiche: 14 test dei moduli campaignGenerator e sessionSetup eseguiti con Node 22 e --experimental-strip-types, tutti passati. Non eseguiti i test UI, l'intera suite né la build Vite: container senza DNS verso GitHub/npm e dipendenze assenti. Sorgenti aggiornati in main; docs/ rimane la build precedente finché non viene generata una nuova build verificata.
- Decisioni provvisorie: quattro giocatori, tutorial, regole semplificate, tre ore, dadi digitali e testo come default; nomi provvisori modificabili. Importazione JSON solo per sviluppo, non per il flusso finale. Nessun servizio a pagamento attivato.
- Prossimo passo immediato: ripristinare compilazione e rilascio main/docs con CI GitHub, verificare UI e test su iPad. Poi definire lobby e modello di stato condiviso e il provider AI gratuito server-side, senza esporre credenziali.

### Verifica build e rilascio · aggiornamento successivo

- Blocco di compilazione superato tramite .github/workflows/build-docs.yml (GitHub Actions su repository pubblico; nessuna modifica alle impostazioni Pages). Il workflow esegue npm ci, npm test e npm run build prima di committare docs/; non forza push e non pubblica una build fallita.
- Run 49874805960: successo, 26 test superati, 0 falliti, TypeScript e Vite build riusciti. Commit build ca08e38; verificato docs/index.html con riferimenti relativi ai nuovi asset. I test su Safari/iPad reale e il deploy effettivo Pages non sono ancora verificati.
- Il push del bot Actions può non attivare Pages in modalità main/docs: per il rilascio viene aggiornato separatamente il marker docs/.nojekyll tramite il connettore, senza modificare gli asset compilati.
- Prossimo sviluppo: lobby tablet, identificatori di sessione e schede individuali; definire e testare trasporto realtime e provider AI automatico gratuito. Mantenere il flusso di importazione come fallback di sviluppo.

### Fase 2 · lobby e schede personali

- R15/R19: configurazione tablet → lobby → preparazione campagna → mappa. src/Lobby.tsx mostra posti, stato pronto, QR individuali generati nel browser e pagina mobile dedicata tramite invito. Le schede includono nome, classe, specie, background, sei caratteristiche con array standard, modificatori, inventario libero e preferenza dadi. La lobby passa i nomi dei personaggi alla generazione; non ancora le schede complete.
- R20: src/lobby.ts separa contratto e trasporto locale. Prova in più schede dello stesso browser, non cross-device. src/lobbyTransport.ts e supabase/lobby.sql preparano RPC per lobby remota con segreto host e token per posto, RLS e snapshot host ridotto. Nessun backend attivato o test SQL reale. Prima di attivare: rate limiting, scadenza/cancellazione, rotazione inviti, verifica isolamento e condizioni piano gratuito (supabase/README.md). La sincronizzazione di gioco è ancora aperta.
- Decisioni tecniche provvisorie: QR per posto (non un QR comune), token casuali 128 bit, lobby remota con polling 1,8 s, scadenza 24 ore, sei classi/specie/background iniziali e array standard. Non equivalgono a implementazione completa 5e. Nessuna credenziale privata nel frontend.
- Test aggiunti in src/lobby.test.ts: inviti, validazione, modificatori, isolamento tra posti, stato pronto, duplicati e limite tra browser. Esito da registrare dopo CI. Test UI e due telefoni ancora da fare.
- Prossimo passo: completare verifica backend e collegare le schede al modello autorevole di sessione, poi azioni giocatore e sincronizzazione mappa. Provider AI automatico ancora aperto. Nessun costo attivato.

- Verifica CI run 49876320348: 33 test superati, 0 falliti, compilazione TypeScript/Vite riuscita, build 4d97901 in docs/ verificata tramite index.html. Nessun test UI reale, nessuna verifica QR tramite fotocamera e nessun DB remoto. Deploy Pages richiesto separatamente dopo la build.

### Fase 2 · collegamento lobby e gioco condiviso locale

- R15/R19/R20: src/party.ts introduce stato condiviso, viste host/giocatore separate, revisione e comandi con controllo del turno. src/lobby.ts conserva lo stato nello stesso archivio della lobby, serializza scritture con Web Locks e verifica token. Il tablet avvia la campagna con le schede pronte e congelate, le pagine giocatore passano automaticamente dalla lobby alla partita. src/PlayerGame.tsx mostra posizione, turno, scheda, diario e azioni. Il tablet riceve azioni e tiri, controlla movimento del gruppo, turni, pausa/ripresa/fine. Ripristino host e inviti per rientro. I giocatori non ricevono le schede altrui né l'intera mappa tramite la vista; localStorage non è un confine di sicurezza.
- R21: tiri individuali digitali estratti dal motore locale e animati sul telefono, o fisici con valore convalidato; modificatore calcolato dalla caratteristica congelata. Non ancora prove complete con competenze, vantaggio/svantaggio, CD imposta dal DM o combattimento.
- Decisioni provvisorie: solo personaggio di turno può inviare azioni/tiri, host decide il passaggio; polling 700 ms per la prova locale; Web Locks richiesto per scritture tra schede, rifiuto delle revisioni obsolete; scheda iniziale bloccata. Le azioni libere vengono registrate, non risolte dall'AI. Nessuna modifica alle impostazioni Pages o ai costi.
- Limiti: non è multiplayer tra dispositivi. Supabase non attivato e schema precedente solo lobby; l'avvio remoto è esplicitamente disabilitato. Nessuna implementazione di combattimento, movimento individuale, inventario dinamico, AI o mappe illustrate in questa consegna. Verifica browser reale, animazione e riconnessione da fare.
- Test src/party.test.ts: 8 casi su identità, isolamento, revisioni, tiri, pause, trasporto e ripristino; esito da registrare dopo CI. Deploy precedente (lobby) run 49876458243 verificato con successo.
- Prossimo passo: portare il contratto di partita a un backend autorevole, con transazioni, rate limiting, scadenze e revoca; attivare un progetto gratuito solo dopo verifica condizioni e accesso. In parallelo motore regole/combattimento e generazione AI automatica.

- Verifica CI run 49877235878: 41 test superati, 0 falliti, TypeScript/Vite riusciti, build f2f5030 in docs/ verificata. Non eseguiti test browser reali, Web Locks cross-tab o rete tra dispositivi. Plugin Supabase disponibile ma non collegato: accesso utente necessario prima di creare/verificare un progetto dedicato gratuito. Nessuna risorsa cloud creata.

### Fase 2 · backend online beta

- Progetto Supabase D-DSimulator, Francoforte, Free, costo creazione verificato 0; progetto FOOD non modificato. Migrazione server_only_lobby_foundation e shared_game_server applicate. Schema dd_private con RLS, RPC service_role-only security invoker, token hash SHA-256, scadenza 24h, limite creazione 20/h e 100 attive, limite scritture 120/min per stanza, cancellazione scadute alla creazione, CAS su versione DB. Test SQL transazionale passato: accessi separati, hash, salvataggio, CAS, blocco scheda dopo avvio, scadenza e permessi anon/authenticated negati. Advisor: solo due INFO RLS senza policy (intenzionale).
- Edge Function dd-table v1 attiva, verifica JWT legacy, token host/posto, CORS Pages, riusa game.ts/party.ts/lobby.ts/dice.ts, convalida campagna e comandi, estrae dadi digitali giocatore sul server, viste ridotte, log limitato a 300. Il tablet resta operatore con override dei tiri. Nessuna service_role key pubblicata. src/backendConfig.ts contiene solo URL e chiave anon pubblica legacy per gateway JWT. Trasporto remoto abilitato nel flusso tablet/telefono, polling 3s, pausa in tab nascosta, backoff 10s in errore. Nessun servizio a pagamento attivato.
- Limiti: beta, non WebSocket/realtime push, nessuna rotazione inviti, nessun rate limit globale delle letture/traffico non autorizzato, nessun account o protezione antiabuso completa. Scadenza 24h non adatta alle campagne lunghe; salvataggio permanente e memoria AI restano aperti. Test UI/QR su dispositivi reali ancora da fare. AI automatica, combattimento, mappe illustrate ancora aperti. Il workflow esegue smoke HTTP prima della build; esito da registrare. Non segnare R20 completo finché non verificato su due dispositivi.

- CI 49879356261: 41 test passati, 0 falliti, smoke HTTP reale con due credenziali indipendenti passato (creazione, isolamento, salvataggi concorrenti, avvio, dadi, revisioni, turni, pausa, ripresa, fine), TypeScript/Vite riusciti. Build e84460b in docs/ verificata. Deploy Pages richiesto separatamente. Test iPad e smartphone reali non eseguito. Prossimo passo: test QR su dispositivi, poi generazione AI automatica e mappe multilivello; parallelamente persistenza oltre 24h e protezioni antiabuso.

### Fase 3 · generazione automatica della campagna

- Deploy Pages precedente verificato: run 49879521422 success. R14/R15: src/proceduralCampaign.ts genera senza AI tre scenari fantasy ramificati, con numero zone adattato alla durata, suggerimenti secondo assistenza e selezione tema per parole chiave. Setup offre avventura pronta, AI Groq o importazione JSON; tutte usano lo stesso validatore e avvio locale/remoto. Nessuna copia/incolla obbligatoria.
- Decisione tecnica provvisoria: Groq Free, modello openai/gpt-oss-20b, JSON Schema strict (https://console.groq.com/docs/structured-outputs e /docs/rate-limits). src/aiProvider.ts convalida risposta, anonimizza nomi inviati al provider, limita output e gestisce errori/quota. Edge dd-campaign v1 deployata con JWT legacy, codice privato di almeno 24 caratteri e chiave provider in secrets server-side. Nessun segreto nel repo. Il tema e le impostazioni sono inviati a Groq; non inserire dati personali. Le note master vengono ancora scartate, non sono persistenti.
- supabase/ai-budget.sql applicato, limite globale 30 richieste/giorno UTC e 15s tra chiamate, service_role-only. Test SQL con rollback riuscito: prima prenotazione, cooldown, cap, reset e permessi. Nessun costo attivato. Groq non ancora configurato: l'utente deve creare una chiave Free e impostare GROQ_API_KEY e DD_AI_ACCESS_CODE in Supabase; non passare segreti in chat o GitHub. Nessun test di inferenza reale fino all'attivazione.
- Test src/automaticCampaign.test.ts con 5 casi, smoke HTTP di rifiuto senza codice aggiunto. Esito CI da registrare. R14 resta parziale: il DM non risponde ancora alle azioni, non controlla combattimento, non conserva memoria privata. R18 mappe illustrate, R17 persistenza multi-sessione, R16 motore 5e e test dispositivi reali ancora aperti. Prossimo: attivare Groq, poi narrazione interattiva con stato strutturato e prove di abilità; in parallelo mappa e persistenza.

- CI 49880321862 completata con successo: 46 test superati, 0 falliti, smoke multiplayer reale e rifiuto endpoint AI senza codice riusciti; TypeScript/Vite riusciti. Build 59813cc in docs/ verificata. Advisor: tre INFO RLS senza policy intenzionali. Nessuna chiamata Groq reale; attivazione secrets necessaria. Deploy Pages richiesto separatamente. Prossimo: test reale Groq, DM interattivo con memoria privata e prove di abilità, oppure avanzare su mappa e persistenza se attivazione non disponibile.

### Fase 3 · DM interattivo beta
- Utente conferma generazione Groq reale riuscita dopo configurazione secrets (16 dicembre). Non verificata indipendentemente la qualità della storia.
- R14/R22: src/dm.ts, src/DMPanel.tsx, src/main.tsx, Edge dd-campaign v5. Il tablet può inviare azione/domanda o ultimo evento, contesto zona e ultimi 12 eventi, ricevere narrazione e proposta di prova FOR/DES/COS/INT/SAG/CAR CD 5–30, confermare o scartare. Pubblicazione tramite comando nota esistente, CAS multiplayer, lettura vocale opzionale. Nessuna modifica diretta a HP/inventario/turno. Proposte obsolete scartate. Codice privato in memoria, non salvato. Stesso budget 30 richieste/giorno, 15s cooldown. Il diario può contenere nomi e testo libero: avviso privacy nel pannello. Nessun costo attivato.
- Decisione provvisoria: conferma umana dal tablet, non DM autonomo; prove suggerite, risoluzione manuale con dadi esistenti, nessun esito automatico, nessuna memoria privata persistente. Test mock aggiunti, CI da verificare; test reale narrazione e dispositivi ancora da fare. Prossimo: collegare prove al turno e al tiro autorevole del telefono, memoria privata e mappe multilivello.

### Fase 3 · prove di abilità condivise
- CI DM precedente 49885445607 success. R14/R16/R20/R21: proposta AI confermata dal tablet crea prova pendente autorevole, vincolata al turno e alla caratteristica. Telefono usa d20 e modificatore scheda, CD verificata dal motore, successo/fallimento nel diario. Blocco spostamento/turno/tiro host durante prova, annullamento host, CAS impedisce doppia risoluzione. Compatibile con dadi fisici e digitali. Aggiornati party.ts, sessionSetup.ts, DMPanel.tsx, main.tsx, PlayerGame.tsx e test party. Edge dd-table ridistribuita. Modalità senza lobby resta manuale; niente competenza, vantaggio/svantaggio o esito narrativo automatico. Test CI e dispositivi da verificare. Prossimo: narrazione esito e automazione DM, memoria privata, combattimento e mappe. Nessun costo attivato.

### Fase 3 · ciclo DM automatico beta
- CI 49885761144: 52 test e smoke passati, build TS fallita per narrowing HostCommand in modalità standalone; corretto in main.tsx. R14: modalità automatica opt-in sul tablet, lavoro DM persistito nel party (azione/esito), risoluzione atomica con revisione, proposta prova oppure narrazione e avanzamento turno, esito deterministico passato a Groq, vietata seconda prova per lo stesso esito. DMPanel avvia richieste automaticamente con cooldown locale 16s, retry manuale in caso errore, codice solo in memoria. Edge dd-table e dd-campaign aggiornate. Test aggiunti. Limiti: tablet aperto e codice inserito necessari, nessun worker autonomo, quota globale invariata 30/giorno, nessuna memoria privata, nessun combattimento, nessuna modifica automatica mappa/inventario. Modalità manuale resta disponibile. CI nuova e prova reale da verificare. Nessun costo attivato. Prossimo: verificare build e Pages, test ciclo reale, memoria privata e combattimento.

### Fase 4 · combattimento semplificato beta
- CI ciclo DM 49886210977 success, build 1707cc3. R16/R20: combat.ts motore puro, PF e CA da scheda, iniziativa, d20 contro CA, 1 manca/20 critico, danni d6, ordine e round, esclusione KO, vittoria/sconfitta. Incontro manuale host 1–6 predoni, attacco giocatore da telefono, nemico attivato dal tablet, stato condiviso e CAS. Edge dd-table v7 usa RNG server anche per host. Test unitari aggiunti; CI nuova da verificare. Decisioni provvisorie: attacchi digitali anche per chi usa dadi fisici, statistiche semplificate, PF ripristinati a ogni incontro, nessuna magia/equipaggiamento/guarigione, nessuna iniziativa o scelta bersaglio AI, niente memoria privata persistente. Non è 5e completo. Prossimo: verificare CI/Pages, integrare memoria privata e persistenza PF, poi mappe e combattimento AI. Nessun costo attivato.

### Fase 4 · salute persistente e recupero
- CI combattimento 49886681674 success. R16/R20: PF persistenti nel party tra incontri, KO esclusi da iniziativa, riposo breve recupera metà PF massimi una volta per riposo lungo, riposo lungo recupera tutti PF. Tablet e telefono mostrano PF. Turni nemici automatici se DM automatico attivo (timer tablet 1,2s, CAS). Edge dd-table v8. Test persistenza e recupero aggiunto; nuova CI da verificare. Regole recupero provvisorie, nessun limite temporale al riposo lungo, KO non equivale a morte, attacchi ancora digitali, nessuna memoria privata AI. Prossimo: memoria privata e persistenza oltre 24h, mappe. Nessun costo attivato.

## 16 dicembre 2026 · R14–R25 · salvataggio intermedio

Fonte delle priorità: requisiti consolidati e richiesta di sviluppo autonomo con salvataggi su GitHub. Base controllata 53246da. Scelte di implementazione reversibili, senza piani aggiuntivi.

- R14, R15, R17. In src/dm.ts, effects.ts, party.ts, DMPanel.tsx, supabase/memory.ts e dd-campaign, le note del master e il riepilogo cumulativo sono cifrati sul server e vincolati al titolo. La risposta può proporre una prova, oggetto, missione, viaggio o incontro. Validazione e revisione precedono gli effetti. Il test server con dati sintetici ha verificato generazione Groq, cifratura, risposta dopo un esito e aggiornamento della memoria. Dopo un primo errore è stato imposto check nullo nello schema degli esiti. Ripetizione completa riuscita. Funzione ordinaria dd-campaign v13 ripristinata e verifica temporanea rimossa.
- R16, R19, R21. src/rules.ts, combat.ts, PlayerGame.tsx e Controls.tsx implementano profili SRD 5.1 di livello 1, prove, competenze, vantaggio, salvezze, correzioni PF, attacchi fisici o digitali, due magie con slot, inventario individuale e riposi. Attribuzione in public/SRD.txt. Gli incontri restano ridotti e il manuale completo resta esterno.
- R17–R20. src/atlas.ts, Relief.tsx, Map.tsx, game.ts e main.tsx aggiungono mappe illustrate, esplorazione per pedina, nebbia, percorsi alternativi, missioni, archivio e ripresa. supabase/continuity.sql applicato, verify-continuity.sql superato con rollback. dd-table v9, rotazione inviti, limite globale, campagne per 90 giorni dall’ultima modifica. Le one-shot mantengono le 24 ore. Prova multiplayer HTTP estesa superata.
- R22. src/Narrator.tsx offre pausa, ripresa, ripetizione e velocità. Il testo resta visibile.
- R23–R25. 69 test Node superati, build TypeScript/Vite riuscita, funzioni controllate con Deno. tests/table.cjs superato in Chromium e WebKit locali e in WebKit su tre profili isolati con due QR e API reali. Nessun dispositivo fisico verificato. Prossimo controllo su copia pulita, CI e Pages. Conservare il registro precedente come cronologia.

### Secondo salvataggio · durata, schede e build riproducibile

- R7, R10, R24. Il commit d9d8a00 ha superato la verifica da checkout pulito (npm ci, 69 test, build), la CI 49920899815 e il deploy Pages 49920897010. Sul sito reale è passato il flusso locale in WebKit e il flusso online in Chromium con un tablet e due telefoni emulati, QR decodificati, riconnessione ed esito condiviso. Il commit automatico 358e8d4 cambiava l'hash JS per due variabili Vite vuote. .env.production allinea i valori predefiniti e contiene esclusivamente due stringhe vuote. Ora la build locale e quella con le variabili CI vuote producono gli stessi nomi degli asset.
- R15, R17, R19, R21. src/timing.ts, main.tsx, sessionSetup.ts e DMPanel.tsx aggiungono durata indicativa per incontro, esclusione delle pause e suggerimento al master nella parte finale. Il tempo è misurato dal tablet e non impone la fine della partita. src/invitation.ts, Setup.tsx e Lobby.tsx precompilano la preferenza del tavolo per le schede nuove, mostrano il profilo 5e e gestiscono la revoca. I dati del link non autorizzano modifiche alle regole. Riformattati i componenti, i test browser e lo smoke HTTP.
- 71 test Node superati e build verificata. Prossimi controlli sui comandi voce, documentazione corrente, CI e versione online.

### Verifica della versione 1d88f69

README.md e supabase/README.md sostituiscono le istruzioni obsolete. tests/table.cjs esercita i controlli vocali e la pubblicazione di una conseguenza AI con risposte simulate, senza consumare quota del provider. Prova superata in Chromium e WebKit. Da checkout pulito, npm ci, 71 test e build rigenerano docs/ senza differenze. Sul sito reale la partita locale Chromium è riuscita. In WebKit una richiesta online di salvataggio durante uno scontro è scaduta dopo 12 secondi. R17 e R20 richiedono un recupero affidabile sulla rete lenta e una nuova prova pubblica.

### R17, R20, R24 · riconnessione dopo la perdita di una risposta

Il timeout di 12 secondi osservato nella prova WebKit ha motivato il nuovo limite di 20 secondi per tentativo in src/lobbyTransport.ts. Il client può ripetere una sola volta le letture e le scritture protette. dd-table v10 identifica l’ultima richiesta già applicata a parità di posto, azione, revisione e dati e continua a rifiutare i conflitti. Nessuna nuova tabella o dipendenza. Verifiche superate con Deno, 74 test Node, build e flussi locali su entrambi i browser. src/transport.test.ts copre la ripetizione selettiva. supabase/smoke.mjs ha eseguito in rete due salvataggi simultanei identici e una ritrasmissione dopo la conferma, ottenendo un solo avanzamento. Un comando diverso con la revisione precedente è stato rifiutato. tests/table.cjs aggiunge la prova con perdita della risposta. Passo successivo di rilascio, verificare il nuovo bundle sul sito e aggiornare lo stato in testa.

### R17, R20, R24 · ricarica durante la sincronizzazione

Nel collaudo di 6e6e01e con il backend reale, WebKit ha segnalato una seconda lettura dalla pagina del tablet che si stava chiudendo. In src/lobbyTransport.ts le letture interrotte attendono il prossimo aggiornamento e le pagine nascoste evitano di ripetere le richieste. Restano il recupero delle scritture con identificatore e il singolo nuovo tentativo sugli errori temporanei del gateway. Aggiornati supabase/README.md, src/transport.test.ts e la build in docs/. Superati 76 test Node e la build TypeScript e Vite. Prossimo controllo sulla ricarica del tablet e del telefono in partita e sulla perdita della conferma di salvataggio.

### R6, R15, R17, R19–R25 · verifica pubblica di 633e2b8 · 16 dicembre 2026

- Da una copia pulita, npm ci, 76 test Node e npm run build superati. Nessuna differenza in docs/. Deno ha controllato le due funzioni preparate da supabase/stage.mjs. Su GitHub, CI 49923539720 con prova API reale e deploy Pages 49923536317 riusciti. Verificata la corrispondenza dei file pubblicati con la build locale.
- Sul sito pubblico, WebKit ha completato la partita dalla configurazione al riepilogo con tre profili touch isolati, due inviti decodificati da QR, schede private, movimento sulle due mappe, prova con vantaggio, ricarica del telefono e ripresa del combattimento dopo ricarica del tablet. Le due letture interrotte dalle ricariche sono ripartite nella pagina nuova senza errori JavaScript.
- Chromium ha completato la prova locale su Pages e la partita online sullo stesso sito con il backend reale. La simulazione ha interrotto la conferma di un salvataggio già riuscito. Il secondo invio ha mantenuto lo stesso identificatore e aperto un solo nuovo incontro. Il test aggiuntivo in tests/table.cjs ha scaricato il file del master, chiuso il profilo originale, importato il file in un quarto profilo vuoto e ripreso lo scontro fino al riepilogo. La voce e i controlli AI sono stati provati separatamente con risposte simulate su entrambi i browser. La verifica del provider reale è documentata in R14.
- Per ripetere anche il trasferimento usare le dipendenze del README ed eseguire `ONLINE=1 PAGES=1 NODE_NETWORK=1 DROP_ACK=1 TRANSFER=1 node tests/table.cjs`. Nessun file di accesso viene incluso nel repository. La prova finale su hardware rimane quella descritta in testa. Nessun piano a pagamento attivato.

## 17 dicembre 2026 · R16, R17, R19–R21 · progressione 5e

Ripresa da 24afd78 su richiesta dell’utente. Scelte tecniche per il tavolo 5e basate sullo SRD 5.1. Il master assegna la stessa esperienza a ogni partecipante o passa alla soglia successiva. Il livello da 1 a 20 determina PF a incremento fisso, competenza, aumenti di caratteristica, dadi vita, attacchi extra e slot per rango. Le campagne precedenti senza PE conservano il primo livello e gli slot residui. In src/progression.ts, rules.ts, party.ts, combat.ts, lobby.ts e game.ts sono implementati 12 profili monoclasse. supabase/classes.sql estende il controllo delle classi e stage.mjs prepara il pacchetto aggiornato. 82 test Node superati, inclusi ripresa, vecchi dati, limiti e risorse. Build TypeScript/Vite e controllo Deno superati. Salvataggio intermedio su ramo di sviluppo. Mancano ancora interfaccia, distribuzione e verifica online. Nessuna attivazione a pagamento.

### R16, R17, R19, R20, R24 · esperienze condivise e schede individuali

Salvataggio del motore su GitHub in 4f5b40d. In src/Progress.tsx, Controls.tsx, PlayerGame.tsx, Setup.tsx e DMPanel.tsx il master assegna i PE, ogni personaggio sceglie gli aumenti disponibili e il livello entra nel contesto della narrazione. I salvataggi non validi vengono scartati da sessionSetup.ts. Il collaudo ha rilevato che il master locale poteva rimanere indietro di una revisione dopo una modifica in scheda. Lobby.tsx e main.tsx ora riallineano la plancia alla conferma.

Aggiornati i README e l’attribuzione SRD. Migrazione classes.sql applicata al progetto dedicato dopo aver confrontato la funzione precedente. verify-classes.sql ha controllato le dodici classi, i privilegi, il rifiuto della classe inesistente e il filtro dei dati privati con rollback. dd-table v11 attiva con controllo JWT. 82 test Node, build e flusso locale in Chromium e WebKit superati, inclusi avanzamento a livello 5, aumento COS e ripresa in combattimento. Prossime verifiche sul sito pubblico e sulle regole a zero PF.

### R16, R17, R20, R21 · salvezze e soccorso

Il rilascio e866844 ha superato CI 49929154325 e Pages 49929151691. File online identici alla build. La prova Chromium con backend reale ha verificato la scheda Druido, i PE, l’aumento individuale, la perdita di una conferma e il passaggio a un secondo tablet simulato.

Per gli incontri rapidi 5e, src/combat.ts, party.ts, sessionSetup.ts, Controls.tsx e PlayerGame.tsx distinguono svenimento, salvezze, stabilizzazione, cure e morte. Chi è già a zero all’avvio è considerato stabile. I nemici scelgono bersagli coscienti. Se restano solo i tiri salvezza, l’iniziativa scorre tra i personaggi che devono ancora tirare. Le decisioni di ritorno in vita sono del master e richiedono una rettifica motivata. I combattimenti già iniziati con il motore precedente conservano il comportamento originario.

Verificati 87 test Node in totale con casi in src/progression.test.ts, build, controllo Deno e prove di tests/table.cjs in Chromium e WebKit. Il test locale riproduce la caduta del personaggio, la ricarica e il recupero con un 20 fisico. Prossimo passo, preparare il controllo della voce sul dispositivo, poi distribuire il motore e verificare il sito. Il limite di 20 nuove stanze in un’ora resta attivo anche per i test.

### R6, R19, R22, R23 · prova sul dispositivo

Dopo il salvataggio a0d0b42, src/DeviceCheck.tsx, Lobby.tsx, Narrator.tsx e main.tsx aggiungono un test facoltativo di memoria locale, Web Locks, voce e QR senza creare una stanza. Il codice di prova usa il solo frammento #prova-telefono e non contiene le credenziali del tavolo. La pagina del telefono conferma il tocco. La sintesi attende l’evento di avvio e segnala un eventuale blocco. Test locale in Chromium e WebKit con QR estratto dall’immagine, profilo 360×780 senza dati persistiti, sintesi simulata e partita completa. Build e 87 test Node superati. Resta necessario il riscontro fisico per fotocamere e ascolto. Prossimo passo, convalida finale del server e pubblicazione.

### R16, R19–R21, R24 · trucchetti e verifica del motore

Dopo 2ee4288, src/rules.ts, combat.ts, party.ts e PlayerGame.tsx aggiungono cinque trucchetti a sei classi, con tiri contro CA o salvezze automatiche, danni ai livelli 5, 11 e 17 e svantaggio per il prossimo attacco dopo Beffa crudele. I profili dei predoni usano DES +1 e SAG +0. Incontri astratti, senza gestione automatica di resistenze, distanze o effetti su bersagli assenti dal bestiario. Il server valida i dadi e mantiene gli slot. Aggiornati README, progression.test.ts e supabase/smoke.mjs. Verifiche superate con 90 test Node, build TypeScript e Vite, Deno e prove browser locali in Chromium e WebKit. dd-table v12 attiva con JWT. La CI dovrà confermare nello stesso test online anche il filtro dei bonus privati, due nuove classi e la progressione.

### 17 dicembre · R16, R19–R21 · equipaggiamento attivo

4f5a739 verificato su GitHub e su Pages. La CI 49930526313 ha confermato il multiplayer con nuovi profili e progressione. Deploy 49930523696 riuscito. In Chromium e WebKit sul sito pubblico sono riusciti il QR di prova e un critico con Dardo di fuoco da una scheda locale separata.

Nuovo passaggio su richiesta di proseguire. src/gear.ts, Loadout.tsx, lobby.ts, rules.ts, party.ts, combat.ts, PlayerGame.tsx e supabase/stage.mjs implementano la scelta di arma, armatura e scudo per i profili 5e. Server e browser calcolano CA, attacco e dadi, compresi critici, vantaggio annullato dalle armature rumorose e attacchi con due dadi base. Le schede senza equipaggiamento mantengono il comportamento precedente. La scelta presuppone che il master abbia verificato il possesso. Rimangono manuali ingombro, portata e munizioni.

Superati 92 test Node, build e Deno. tests/table.cjs con Chromium e WebKit ha verificato l’esclusione dello scudo, il salvataggio, la ricarica e i quattro dadi del critico. Salvataggio intermedio prima delle risorse di classe e della verifica del nuovo server.

### R16, R17, R19–R21 · risorse di classe tra gli incontri

Salvataggio equipaggiamento 747dd25. In src/features.ts, ClassPanel.tsx, PlayerGame.tsx, party.ts, combat.ts, gear.ts e lobby.ts le azioni verificano classe, livello, bersaglio, riserve, stato, turno e revisione. Il server conserva gli usi nelle schede private. Recuperare energie, Imposizione delle mani, Ira, attacco furtivo e Recupero arcano hanno effetti meccanici. La scheda registra anche incantesimi a risoluzione manuale e i costi per Bardo, Chierico, Druido, Monaco e Stregone. Modalità e limiti nel README. Le condizioni narrative, l’avanzare del tempo in gioco e gli effetti non implementati sono affidati al master.

98 test Node superati con controlli su riposo, spese eccessive e ripresa, build verificata, Deno e prove di tests/table.cjs in Chromium e WebKit. Il Guerriero ha potuto curarsi con un d10 fisico dopo la salvezza e conservare l’attacco. dd-table v13 distribuita dal pacchetto preparato con stage.mjs. Aggiunti a supabase/smoke.mjs i casi per equipaggiamento non ammesso, isolamento tra le due schede, spesa e ripristino degli slot e dei poteri. Passo successivo, verificare gli esiti remoti prima del rilascio.

### R17, R20, R24 · conferma del salvataggio in rete

Salvataggio risorse di classe 1f851d2. Su dd-table v13 sono passate le prove HTTP di supabase/smoke.mjs, inclusi i controlli su schede, equipaggiamento e risorse. In tests/table.cjs il controllo di una risposta persa attende che il comando dell’host sia terminato. L’aggiornamento periodico poteva mostrare la pausa prima del secondo invio. In Chromium, sulla build collegata al server reale, confermati due invii con lo stesso identificativo, un solo avanzamento, aumento al livello 5 e trasferimento dell’host a un profilo pulito. Prossimo controllo su Pages dopo la pubblicazione.

### R16, R17, R19–R21, R24 · equipaggiamento e capacità su Pages

Rilascio 125d47d verificato con CI 50007789093 e Pages 50007786360. Confronto della pagina, dei due asset e della licenza con docs/. Prova pubblica in WebKit con due profili telefonici e un tablet simulati, due inviti decodificati dalle immagini, schede isolate, livello 5, ripresa dell’incontro e riepilogo. In Chromium verificati anche il QR di prova, l’interazione touch e il critico del trucchetto.

### R16, R19, R21 · difesa del Monaco e colpo senz’armi

Rilevata CA 13 invece di 15 per un Monaco elfo con arco corto. Il bonus di Saggezza era legato all’arma. In src/gear.ts difesa senza armatura e arti marziali sono ora distinte. L’arco mantiene la difesa e la spada lunga elfica usa Forza e il dado ordinario. Colpo senz’armi è disponibile al Monaco, con dado crescente mostrato anche in src/Loadout.tsx. Regole nel README. L’attacco aggiuntivo come azione bonus resta al master.

100 test superati, tra cui due nuovi casi in src/progression.test.ts con controllo dei critici fisici dal livello 1 al 20. Build TypeScript e Vite, controllo Deno e prove di tests/table.cjs in Chromium e WebKit con modifica dell’arma da telefono simulato, verifica della CA e ricarica. Prossimo controllo sulla build pulita, sul server e su Pages.

### R16, R17, R19–R25 · verifica pubblica del 17 dicembre 2026

- [bfc2113](https://github.com/greek19/D-DSimulator/commit/bfc21138563924cf2728f2115fb3ff3e6a69538a) verificato da una copia pulita con npm ci, 100 test, TypeScript e Vite. Confronto della build e dei moduli del server senza differenze. Controlli Deno riusciti. CI 50008601540 e Pages 50008598980 riusciti. Riletti su GitHub istruzioni, roadmap, guida, moduli modificati e test. I file pubblicati coincidono byte per byte con docs/.
- Su dd-table v14 con convalida JWT attiva, verifica HTTP con personaggi di prova. Per lo stesso Monaco il server calcola CA 15 con arco corto (d6), colpo senz’armi a livello 1 (d4) e colpo senz’armi a livello 17 (d10). La partita di prova è stata conclusa.
- Su Pages in Chromium e WebKit, confermati avanzamento, difesa con l’arco, colpo senz’armi dopo ricarica, salvezza contro morte, cura del Guerriero e critico dello spadone con quattro dadi fisici inseriti. In Chromium con server reale e risposta di rete scartata dal test, una sola chiusura dell’incontro, trasferimento a un profilo senza dati precedenti e riepilogo finale.
- Nessun servizio a pagamento attivato. Per chiudere le verifiche di R6, R19 e R22 resta il collaudo con iPad e due telefoni fisici descritto in apertura. R2 dipende dalla disponibilità della prima registrazione o di un suo riepilogo. La copertura delle regole R16 segue il perimetro del README.

### R14, R16, R17, R19–R21 · avversari e iniziativa individuale · 17 dicembre

Estensione tecnica del combattimento rapido. Il master può modificare fino a sei avversari distinti, inclusi danni, salvezze e numero di attacchi. Le proposte del DM dal livello 2 producono un gruppo in funzione del livello. Quattro profili originali in src/encounters.ts, senza stima ufficiale della difficoltà. I tiri di iniziativa dalle schede sono facoltativi. Sostituiscono l’obbligo di iniziativa automatica per gli incontri preparati dal master. Restano automatici i tiri nemici e quelli degli incontri generati dal DM. Il tablet può completare i tiri mancanti. Il numero di posti e il livello sono condivisi, le schede rimangono private.

Interventi in src/combat.ts, party.ts, Encounter.tsx, Controls.tsx, PlayerGame.tsx, main.tsx, style.css e supabase/stage.mjs. Guida nel README. 106 test superati, inclusi i casi di src/encounters.test.ts su limiti, ordine, ripresa, salvezze e bersagli. Build e Deno riusciti. In tests/table.cjs Chromium e WebKit hanno conservato nel salvataggio un capitano personalizzato da 73 PF. Passo successivo, prova in rete di un d20 fisico e uno digitale e confronto su Pages.

### R16, R17, R19–R21, R24 · incontro personalizzato su Pages

Rilascio caded80, CI 50010635366, Pages 50010632092. Verifiche da copia pulita, controlli Deno e confronto byte per byte di docs/ su Pages. Con dd-table v15, Chromium collegato al server reale ha completato iniziativa fisica e digitale, trasferimento del master, risposta persa e conclusione. WebKit sul sito pubblico ha verificato il tiro dalla scheda e il completamento dal tablet.

### R16, R17, R19–R21 · tecniche di combattimento e aggiornamento delle schede

In src/features.ts, gear.ts, combat.ts, lobby.ts, party.ts e PlayerGame.tsx aggiunti colpo bonus e Raffica di colpi del Monaco, Azione impetuosa per attaccare, Punizione divina, Schivare e fine turno volontaria. La scelta del Monaco sostituisce la precedente gestione manuale del colpo bonus per le armi supportate. Costi e limiti nel README. Durante il test di ricarica una modifica locale della scheda ha preceduto l’aggiornamento del tablet. In src/lobbyTransport.ts, Lobby.tsx e main.tsx lettura immediata dopo una modifica in un’altra scheda locale, al ritorno in primo piano e al ripristino della rete. Confermato il controllo della revisione senza reinviare comandi obsoleti.

115 test superati, inclusi progression.test.ts e transport.test.ts. Build e Deno riusciti. In tests/table.cjs entrambi i browser hanno ripreso una Raffica dopo la ricarica, registrato il critico su d4 fisici e mantenuto il costo di un solo ki. Aggiunti a supabase/smoke.mjs i controlli in rete per incontro, iniziativa, Schivare e rifiuto della tecnica di una classe diversa. Prossimo passo, controlli sulla versione del server e su Pages.

### R16, R17, R19–R21, R24 · tecniche su Pages

Versione ccf478b. CI 50011897655 e Pages 50011895079 riusciti. Build pulita identica alla pubblicazione. WebKit e Chromium hanno completato il percorso in locale su Pages. Con Chromium e server reale verificati anche due inviti, iniziativa mista, un solo salvataggio dopo la perdita della risposta e ripresa su profilo vuoto. Su dd-table v16 il critico del Paladino ha consumato un solo slot e la Raffica del Monaco ha conservato il costo di un ki dopo il cambio di incontro. Il riposo breve lo ha ripristinato.

### R16, R21 · calcolo dei tiri visibile al tavolo

La verifica visiva su telefono ha mostrato una somma ambigua nel diario. In src/combat.ts i modificatori hanno segno esplicito, la somma del d20 compare prima del confronto e i trucchetti segnalano il critico. In src/Encounter.tsx e style.css ogni iniziativa espone dado e bonus per i nuovi incontri, conservando il totale dei salvataggi precedenti. I comandi per attaccare e rinunciare sono distanziati. 116 test superati, inclusi i modificatori negativi in encounters.test.ts. Chromium e WebKit hanno verificato in tests/table.cjs i testi del critico e dell’iniziativa dopo il ripristino. Build Vite, TypeScript e controllo Deno riusciti. Passo successivo, controllo della pubblicazione.

### R21, R24 · diario su Pages

Versione 6b5da4f, CI 50012471635 e Pages 50012468294 riusciti. Verificati in Chromium e WebKit sul sito pubblico il critico del Monaco e il calcolo di iniziativa. Build da copia pulita, controlli Deno e confronto byte per byte degli asset riusciti.

### R16, R17, R20 · interventi del master in battaglia

Il limite delle rettifiche a incontro chiuso è superato. In src/Encounter.tsx, Controls.tsx, main.tsx e style.css il master dispone di un’anteprima. In combat.ts e party.ts il motore applica tutti i bersagli insieme, ricalcola lo stato e registra il motivo. Regole e limiti nel README. 122 test superati, compresi sei casi di encounters.test.ts su autorizzazione, ripresa, attacchi, morte, PF temporanei e vittoria. In tests/table.cjs Chromium e WebKit hanno confermato i PF di due avversari e il mantenimento del turno. TypeScript, Vite e Deno riusciti. Verificare su server reale con supabase/smoke.mjs e su Pages.

### R16, R17, R19–R25 · verifica pubblica del 17 dicembre

- Versione [cd5872b](https://github.com/greek19/D-DSimulator/commit/cd5872bbb3bab1a4a54bdabc852e398b39bda474) su main/docs. Dalla copia pulita, npm ci, 122 test, TypeScript, Vite e Deno riusciti. CI 50013545774 e Pages 50013543501 completati. Pagina, JavaScript, CSS e attribuzione uguali alla build. Riletti i file remoti e confrontati con il repository locale.
- Con dd-table v18 il test HTTP ha confermato il rifiuto della rettifica inviata da un giocatore e la propagazione dei PF modificati dal master. In Chromium e WebKit su Pages, 9 danni contemporanei a due avversari, rispettivamente da 73 a 64 e da 17 a 8 PF, senza cambio di turno. Confermati anche critico, consumo del ki e ripristino della Raffica.
- In Chromium sul sito collegato al server reale, iniziativa digitale e fisica da due profili isolati. Risposta di salvataggio scartata dal test e singolo avanzamento. Ripresa del combattimento da un nuovo profilo del master con 64 PF su 73 e conclusione della campagna.
- Nessun piano a pagamento attivato. Per le prove su dispositivi fisici seguire la sezione in apertura. Restano il recupero della fonte originaria R2 e i limiti di automazione del regolamento esplicitati nel README.

### R16, R17, R19–R21 · magie di gruppo e dominio della Vita

Estensione del sottoinsieme SRD in src/groupMagic.ts, MagicPanel.tsx, PlayerGame.tsx, party.ts e combat.ts. Sei magie aggiuntive, salvezze individuali sul danno comune, slot superiori e ripartizione delle cure del Chierico con costo condiviso. Scelta tecnica per gli incontri rapidi, il giocatore seleziona i nemici nell’area e il master verifica geometria ed effetti aggiuntivi. Guida nel README. Il dominio della Vita va concordato al tavolo.

128 test superati, compresi sei in encounters.test.ts sulle nuove azioni. In tests/table.cjs Chromium e WebKit hanno verificato Mani brucianti con tre d6 fisici contro due nemici e uno slot residuo dopo ricarica. Build e Deno riusciti. Aggiornati supabase/stage.mjs e smoke.mjs per verificare nel rilascio Tempesta di ghiaccio con bersagli multipli e rifiuto dei duplicati. Prossimo controllo su server e Pages.

### R16, R19–R21 · Magie di gruppo

18609a0 su main e Pages, dd-table v19. groupMagic.ts, MagicPanel.tsx, combat.ts e party.ts gestiscono sei incantesimi aggiuntivi e Preservare la vita. Il tavolo decide area e bersagli. CI 50015476874 e Pages 50015473981 riusciti. Chromium e WebKit hanno verificato su Pages il tiro fisico, due bersagli e un solo slot consumato dopo la ricarica.

### R16, R17 · Tempo di gioco

game.ts, party.ts, Controls.tsx e PlayerGame.tsx condividono il tempo della storia e distanziano i benefici dei riposi lunghi. encounters.test.ts verifica il confine al minuto, la ripresa, i permessi e la modalità semplificata. 131 test locali e build riusciti. tests/table.cjs superato in Chromium e WebKit. Da verificare il rilascio e lo scambio online in smoke.mjs.

### R16, R17, R20, R24 · Rilascio dell’orologio

4151f95 su main e Pages, dd-table v20 attiva con verifica JWT. Installazione pulita, 131 test, build riproducibile, controlli Deno e confronto dei pacchetti riusciti. CI 50016434793 con prova multiplayer reale del rifiuto del secondo riposo e dell’orario letto dal giocatore. Pages 50016431465 riuscito. File pubblicati identici alla build e prova del viaggio tra due riposi superata su Pages in Chromium e WebKit con profili locali. Prossimo intervento proposto su inventario e munizioni.

### R6, R15–R17, R19 · Prova semplificata del 17 dicembre

Priorità richiesta per la prova di oggi. Setup.tsx avvia Il faro delle nebbie sul solo tablet con Luna e Ivo, tutorial, dadi digitali e nessuna richiesta AI. main.tsx elimina solo il riferimento alla lobby avviata. README.md descrive un turno di esempio. tests/table.cjs con SIMPLE=1 verifica azione, spostamento, prova, cambio turno, pausa, ricarica, ripresa e riepilogo. Build e 131 test superati. Percorsi semplificato e 5e verificati in Chromium e WebKit sulla build locale. Seguono verifica Pages e percorso online con due QR. Rimane il collaudo con dispositivi reali. Il piano 5e resta invariato.

### R15–R17, R19–R21, R24 · Esito della prova semplificata

0631a2a su main, CI 50017683893 e Pages 50017681617 riusciti. Test SIMPLE=1 sul sito pubblico completato in Chromium e WebKit sul solo tablet simulato. Con ONLINE=1, tre profili Chromium isolati, due QR decodificati da immagine, schede individuali e API reali. Confermati viaggio, azione libera, prova con vantaggio e dadi fisici inseriti, sincronizzazione, cambio turno, pausa, ricarica, ripresa e riepilogo. Nessuna chiamata al generatore AI. Restano le prove fisiche indicate sopra. Prossimo sviluppo previsto su inventario e munizioni.

### R16, R19–R21 · Zaino e munizioni

gear.ts, lobby.ts, party.ts, Loadout.tsx e PlayerGame.tsx aggiungono quantità, peso e capacità, possesso degli oggetti attivi e consumo delle frecce in 5e. Acquisizioni e recuperi dichiarati dal giocatore d’accordo col master. Per compatibilità le vecchie schede con arco ricevono 20 frecce una sola volta. Appunti e modalità semplificata conservati. progression.test.ts verifica anche mancati, critici, attacchi extra, comando obsoleto e ripresa. 136 test e build superati. tests/table.cjs superato in Chromium e WebKit per entrambi i regolamenti. Seguono verifica online di isolamento in supabase/smoke.mjs e controllo Pages.

### R16, R19–R21 · Rilascio dello zaino

04158f4 su main, dd-table v21. CI 50019124830 e Pages 50019121718 riusciti. Verificata la riservatezza dello zaino online. Build pubblicata identica e prove su Pages completate nei due browser, sia in modalità semplificata sia 5e.

### R16, R18–R21 · Griglia tattica per le armi

arena.ts, combat.ts, party.ts, Encounter.tsx, PlayerGame.tsx e style.css gestiscono una griglia opzionale separata dalla mappa di esplorazione. Velocità base per specie, ostacoli, mischia, mezza copertura e svantaggio degli archi, avvicinamento dei nemici. Area e gittata delle magie e reazioni restano al master. 141 test e build riusciti, inclusi progression.test.ts e le prove locali in Chromium e WebKit. Seguono verifica delle coordinate sul server con smoke.mjs e controllo Pages.

### R16, R18–R21 · Verifica della griglia

8db5185 su main, dd-table v22. CI 50019951468 riuscita con rifiuto di movimento su barriera e controllo della posizione da parte del master. Pages 50019948966 riuscito. Build pubblicata identica e attacco in mischia sbloccato dopo il movimento in Chromium e WebKit.

### R16, R19–R21 · Concentrazione in combattimento

focus.ts, arena.ts, combat.ts, party.ts, ClassPanel.tsx, main.tsx, Controls.tsx, Encounter.tsx e PlayerGame.tsx gestiscono Sfocatura, durata, interruzione e tiri su Costituzione anche fuori turno. Effetti personalizzati e persistenza fuori incontro al master. Vite separa React per riusare la cache. 146 test locali inclusi progression.test.ts ed encounters.test.ts, build, prove del telefono ricaricato e prova semplificata in Chromium e WebKit superati. Seguono verifica delle API in smoke.mjs e controllo Pages.

### R16, R19–R21 · Concentrazione verificata

c22fcd6 su main, dd-table v23. CI 50021041986 e Pages 50021039035 riusciti. Tiro fisico fuori turno e interruzione verificati sul server. Dopo un timeout di navigazione, prove Pages completate su entrambi i browser con attesa di navigazione estesa. Prova semplificata locale riuscita. Da ripetere la prova semplificata con due QR sulla build finale.

### R16, R19, R21 · Capacità di classe

rules.ts, party.ts, combat.ts, arena.ts e PlayerGame.tsx applicano Factotum, Dote affidabile, competenza di Anima adamantina e movimento aggiuntivo. progression.test.ts verifica livelli, iniziativa, salvezze, dado reale e risultato effettivo. 150 test, build e prove locali Chromium e WebKit completati, compresa la progressione del Monaco da telefono. Restano verifiche di pubblicazione e integrazione.
