# Lobby remota (bozza di integrazione)

Il frontend statico su Pages non può sincronizzare dispositivi da solo. Il trasporto locale usa localStorage e serve esclusivamente a provare la lobby con più schede dello stesso browser. Il trasporto remoto usa RPC PostgREST e polling ogni 1,8 secondi, senza dipendenze SDK.

## Prima di attivare

1. Creare un progetto Supabase separato, verificando condizioni e limiti del piano gratuito. Non attivare fatturazione.
2. Revisionare e applicare lobby.sql nel SQL editor. Le tabelle hanno RLS, nessuna policy di accesso diretto e permessi revocati; le RPC controllano segreti host e token per posto. Gli inviti scadono dopo 24 ore. Non sono ancora implementati rate limiting, cancellazione programmata delle righe scadute, rotazione/revoca degli inviti e monitoraggio abusi: completare prima dell'esposizione pubblica.
3. Eseguire i test di isolamento su un progetto di prova: token A non legge/scrive B, token giocatore non legge snapshot host, accesso diretto alle tabelle negato, inviti scaduti rifiutati, due salvataggi su posti diversi non si sovrascrivono.
4. Solo dopo le verifiche, configurare le variabili repository Actions VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY (legacy anon JWT pubblico, **mai service_role**). Avviare il workflow Test and build docs. Per sviluppo locale usare .env.local con le stesse variabili. La build rende pubblici entrambi i valori: non inserire credenziali private.
5. Provare tablet e due telefoni: scansione QR diversi, modifica schede, stato pronto, ricaricamento e riconnessione. Verificare che un invito non permetta accesso ad altri posti. Il polling è solo per la lobby, non per il gioco.

## Limiti

Nessun progetto Supabase è stato creato o collegato. SQL non eseguito su un DB reale. Il token è una credenziale al portatore: chiunque abbia il link può modificare quella scheda. Il QR è generato localmente senza servizi esterni. Non usare dati personali reali nella prova. Il trasporto locale non è un confine di sicurezza: chi accede allo storage del browser può leggere i dati. Il server non gestisce ancora stato di gioco, azioni, dadi, combattimento o memoria AI. La lobby non è ancora una sessione multiplayer completa.
