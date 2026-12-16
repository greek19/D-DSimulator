# D&D Simulator · 16 dicembre 2026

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
