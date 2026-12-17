# Backend del tavolo

Il sito usa il progetto dedicato D-DSimulator in Francoforte, il gateway JWT e inviti personali. Il browser contiene solo URL e chiave anon pubblica. Il progetto usa le quote gratuite esistenti. Non abilitare fatturazione, upgrade o risorse a pagamento.

## Schema e funzioni

Per un ambiente nuovo applica nell’ordine `lobby-server.sql`, `shared-game-server.sql`, `ai-budget.sql`, `continuity.sql` e `classes.sql`. Questi passaggi sono già stati eseguiti sul progetto attivo. `lobby.sql` è una bozza storica incompatibile. Esegui `verify-continuity.sql` in una singola transazione per verificare scadenza, rotazione, concorrenza, permessi e limite globale con rollback. Ripeti con `verify-classes.sql` per controllare i dodici profili, il rifiuto di una classe inesistente e la rimozione dei bonus dichiarati in fase di creazione.

- Le tabelle in dd_private usano RLS senza policy pubbliche. Solo il ruolo di servizio esegue le RPC. Le credenziali host e posto sono confrontate tramite hash. Il file accesso host e il QR sono credenziali al portatore.
- dd-table verifica posto, turno, tipo di comando e revisione. Il database confronta la versione sotto blocco della riga. Anche la revoca dell’invito cambia versione. Il giocatore riceve la propria scheda, lo stato pubblico e il diario recente. Il tablet può arbitrare i tiri e vede la mappa completa.
- Le viste si aggiornano a intervalli di circa 5 secondi, 20 in pausa online e 10 dopo un errore. Le schede nascoste sospendono le richieste. Una lobby o one-shot dura 24 ore. Le campagne multi-sessione avviate durano 90 giorni dall’ultima scrittura di gioco e 24 ore dalla conclusione definitiva. I dati scaduti diventano inaccessibili e vengono rimossi alla successiva creazione.
- Limiti globali di 20 nuove stanze in un’ora e 100 stanze attive. Il servizio ammette 480 operazioni di tavolo al minuto e 120 scritture al minuto per stanza. I limiti applicativi intervengono dopo l’arrivo della richiesta alla funzione. Non garantiscono disponibilità in caso di esaurimento delle quote del progetto.
- dd-campaign usa Groq con schema strutturato. Il browser non può scrivere nel database. Il master accetta la proposta manualmente o abilita l’automazione. Il motore ricontrolla i valori e rifiuta azioni obsolete. Le note e la sintesi vengono cifrate con AES-GCM e una chiave derivata sul server, associando il titolo alla memoria. La rotazione del segreto di servizio richiede di pianificare la migrazione della memoria prima del cambio. Le note delle avventure importate o procedurali sono cifrate dal server solo in modalità online.

## Configurazione e verifica

In Supabase mantieni `GROQ_API_KEY` e `DD_AI_ACCESS_CODE` tra i secrets delle funzioni. Il codice di accesso privato deve essere lungo da 24 a 200 caratteri. Non inserire mai le credenziali in Git, in una variabile Vite o nel diario. Il budget globale è di 30 richieste al giorno UTC, distanziate di almeno 15 secondi. Anche un tentativo autorizzato fallito può consumare una richiesta.

Dalla radice prepara le due cartelle di distribuzione in una directory temporanea vuota.

```sh
node supabase/stage.mjs ../dd-stage
deno check ../dd-stage/dd-table/index.ts ../dd-stage/dd-campaign/index.ts
```

Per ciascuna funzione distribuisci i file adiacenti della cartella corrispondente con entrypoint `index.ts` e verifica JWT attiva. Usa il progetto dedicato. Il CORS del sito è limitato a https://greek19.github.io. Non cambiare l’origine di produzione per le prove locali.

Esegui `node supabase/smoke.mjs` con Node 24. Il test usa due stanze temporanee. Nella prima verifica due identità, tiri, rotazione e ripresa. Nella seconda verifica il Talento affidabile del Ladro ai livelli 10 e 11 con dadi fisici e ripresa da checkpoint. Controlla anche il rifiuto delle chiamate AI prive di codice. Per verificare l’inferenza reale usa una campagna di prova con dati di fantasia e il codice privato del tavolo. Controlla che l’esito di una prova produca una conseguenza senza una seconda prova. Non pubblicare dati di gioco, codici o file di accesso.

## Connessioni lente

Il client attende fino a 20 secondi per richiesta. Se la pagina è visibile, ritenta una volta le letture e le scritture di partita protette quando riceve 502, 503 o 504 dal gateway. Dopo un’interruzione di rete ritenta immediatamente solo le scritture protette. Le letture periodiche riprendono al ciclo successivo. Gli errori di autorizzazione, conflitto e quota non vengono ritentati. Ogni comando di partita ha un identificatore casuale. Il server confronta l’impronta dell’ultima scrittura autenticata prima di restituire la conferma di un duplicato. Se il gioco è già avanzato oltre quella revisione, prevale il controllo delle versioni. Il client richiede di verificare il diario dopo la riconnessione se manca ancora la conferma.

Per simulare la perdita della conferma di salvataggio, con le dipendenze browser del README esegui dalla radice `ONLINE=1 NODE_NETWORK=1 DROP_ACK=1 node tests/table.cjs`. La prova usa una stanza reale con personaggi di test. Interrompe la risposta solo dopo che il server ha accettato il comando.
