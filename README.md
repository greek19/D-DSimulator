# Tavolo del Master

[Apri il tavolo](https://greek19.github.io/D-DSimulator/)

## Flusso del prototipo (sorgenti correnti)

Dal tablet scegli regolamento, assistenza, durata, giocatori, dadi, narrazione e atmosfera. Non occorre progettare una campagna o disegnare una mappa. Apri la lobby, scegli la prova locale, apri gli inviti personali in schede separate dello stesso browser e prepara i personaggi. Quando tutti sono pronti, prosegui alla generazione. Puoi saltare la lobby per una prova veloce. Il QR online richiede un backend configurato: vedi [supabase/README.md](supabase/README.md). Il servizio AI automatico non è ancora attivo: per una prova tecnica, copia il prompt in ChatGPT, importa il JSON generato e avvia la partita. La risposta contiene potenzialmente segreti del master: esegui l'importazione in privato. Il tablet non conserva le note riservate del master.

Seleziona un luogo sulla griglia e sposta il gruppo lungo i collegamenti. Il menu Dadi mostra il tiro digitale animato o registra un valore fisico. Il diario registra i risultati. Puoi cambiare assistenza, dadi e narrazione, mettere in pausa e riprendere la sessione salvata nello stesso browser. La voce legge solo il prologo tramite sintesi del dispositivo. Il regolamento 5e è una preferenza, non ancora un motore completo. Il QR è generato localmente, ma la lobby tra dispositivi non è attiva senza backend. Il multiplayer di gioco, la narrazione interattiva AI e le mappe illustrate multilivello sono ancora in sviluppo.

## Sviluppo

Node 24. Esegui `npm ci`, `npm run dev`, `npm test` e `npm run build`. Per provare la build usa `npm run preview`. Sorgenti React e TypeScript in src/, build Vite versionata in docs/ per GitHub Pages su main. Se la build non è stata rigenerata, il sito può mostrare una versione precedente: consultare ROADMAP.md per lo stato.

## Prova del gioco condiviso locale

Apri la lobby sul tablet e gli inviti in schede separate dello stesso browser. Compila i personaggi e conferma che siano pronti, quindi genera/importa la campagna. Le pagine dei giocatori passano automaticamente alla schermata di gioco. Il personaggio di turno può descrivere un'azione o lanciare un dado con il modificatore della propria caratteristica; il tablet riceve gli eventi nel diario. Il tablet controlla spostamenti, turni, pausa, ripresa e conclusione. I link per rientrare sono disponibili sul tavolo.

Il motore condiviso locale usa localStorage e Web Locks (browser compatibile, contesto sicuro HTTPS) per serializzare le scritture tra schede, con revisione per rifiutare comandi obsoleti. Non è un server sicuro né multiplayer tra dispositivi. Le schede iniziali sono bloccate all'avvio, l'inventario non è ancora gestibile durante la partita e le azioni libere sono annotate senza risposta AI. Il backend Supabase esistente riguarda solo la lobby: la partita remota resta disabilitata.

## Prova multiplayer online (beta)

Dal tablet configura la partita, scegli **Crea lobby online**, mostra a ciascun giocatore il suo QR, attendi le schede pronte e importa la campagna generata. I telefoni passano alla partita e possono inviare azioni e tiri. Il tablet riceve gli aggiornamenti entro pochi secondi. I dadi digitali dei giocatori sono estratti sul server; il tablet mantiene il proprio strumento di tiro/override. Il progetto Supabase Free è dedicato a D&D. Gli inviti e la sessione online scadono dopo 24 ore: non è ancora il salvataggio multi-sessione definitivo. Non usare dati personali reali. La generazione AI automatica e il combattimento non sono ancora attivi.

## Generazione automatica della campagna

Dopo la lobby, scegli **Avventura pronta** per avviare subito uno dei tre scenari ramificati locali (senza AI, nessun account necessario), **Dungeon Master AI** per generare una storia originale con Groq, oppure **Importa da ChatGPT** per il precedente flusso JSON. La modalità AI richiede l'attivazione descritta in [supabase/README.md](supabase/README.md). Non inviare dati personali nel tema. La narrazione interattiva AI durante il gioco e la memoria privata non sono ancora implementate.
