# Backend D&D beta

Progetto dedicato Free in Francoforte. Il file lobby.sql è la vecchia bozza, **non applicarlo**. Schema attivo: lobby-server.sql e shared-game-server.sql. Le RPC sono security invoker e accessibili soltanto al service_role, tabelle private con RLS senza policy pubbliche. L'Edge Function dd-table usa le credenziali server preconfigurate da Supabase, con gateway JWT legacy e token individuali. Il frontend contiene soltanto URL e anon key pubblica. Il codice funzione è in functions/dd-table/index.ts; per deploy includere come file adiacenti game.ts, dice.ts, lobby.ts e party.ts presi da src/ della stessa revisione. Non pubblicare service_role o chiavi AI.

Test SQL effettuati con rollback: isolamento token, hash, versione CAS, blocco modifica schede, scadenza, permessi. Advisor INFO per RLS senza policy intenzionale. Smoke HTTP: node supabase/smoke.mjs (Node 24, crea una stanza di test che scade dopo 24 ore). CI lo esegue prima della build. Verificare sempre due telefoni e tablet reali.

Limiti beta: polling 3 secondi, stop su tab nascosta e fine partita, scadenza 24h, pulizia scaduti alla creazione, cap 20 nuove stanze/ora, 100 attive, 120 scritture/minuto per stanza. Nessuna rotazione inviti, rate limit globale letture o protezione antiabuso completa. Chi possiede il link può agire come quel posto. Non usare dati personali. Prima di un rilascio pubblico stabile aggiungere protezioni e persistenza multi-sessione, monitoraggio quote, auth e revoca. La generazione AI automatica non è attiva.

## Attivazione AI (opzionale, Free)

1. Crea una chiave API in https://console.groq.com/keys, mantenendo il piano Free. Non aggiungere fatturazione.
2. In https://supabase.com/dashboard/project/ofsznxzjgdykqonlhtyt/functions/secrets aggiungi **GROQ_API_KEY** con la chiave e **DD_AI_ACCESS_CODE** con una passphrase casuale privata di almeno 24 caratteri (max 200). Non incollare la chiave in chat, nel repo o nel frontend.
3. Sul tablet seleziona Dungeon Master AI e inserisci solo il codice privato, non la chiave Groq. Il codice non viene salvato dal frontend.
4. La funzione dd-campaign è già deployata; non serve un nuovo deploy per impostare secrets. Il codice è in functions/dd-campaign/index.ts, da distribuire con aiProvider.ts, campaignGenerator.ts e game.ts di src/. Il budget globale in ai-budget.sql è già applicato: 30 richieste al giorno UTC, minimo 15s tra richieste. Ogni tentativo autorizzato conta, anche se il provider fallisce. Non è un limite monetario del provider: mantenere Groq Free.
5. Testare una generazione reale dopo attivazione. I test mock e il rifiuto senza codice non dimostrano l'inferenza reale. Il provider riceve impostazioni e tema, nomi sostituiti con segnaposto. Non inserire dati personali nel tema. Le note private non sono ancora conservate; la funzione restituisce solo campagna pubblica e prologo.
