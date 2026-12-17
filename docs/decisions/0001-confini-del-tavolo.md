# ADR 0001 · Stato autorevole e narrazione opzionale

Stato: consolidata. Fonte: R10, R14, R16, R20, R23 e R24 del [registro](../../ROADMAP-HISTORY.md).

**Contesto.** Il gruppo gioca da tablet e telefoni, con schede private, regole ripetibili e costo aggiuntivo zero.
**Decisione.** Frontend React/TypeScript su main/docs, motore separato dalla narrazione, comandi online autorizzati da dd-table e verificati su revisione. L’AI propone conseguenze; il tavolo può proseguire localmente o manualmente.
**Motivazione.** Il tablet mantiene il flusso di gioco e il server arbitra accessi e concorrenza senza esporre chiavi al browser.
**Alternative.** Il prototipo solo locale copriva un dispositivo condiviso. La precedente ipotesi Vue è stata sostituita da R10. Scritture dirette dell’AI avrebbero aggirato la convalida dei comandi.
**Conseguenze.** Rilasciare separatamente sito e funzioni. Verificare identità isolate, riconnessione, risposte obsolete e compatibilità con sessioni salvate.
