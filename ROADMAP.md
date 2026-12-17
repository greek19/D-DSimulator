# Roadmap operativa

[Requisiti R1–R25, accordi originali, stime ed evidenze pregresse](ROADMAP-HISTORY.md) · [Checkpoint corrente](HANDOFF.md).
Gli ID R restano stabili. Nel registro storico le indicazioni datate descrivono lo stato di quel rilascio. Le priorità operative seguono i prossimi interventi del 17 dicembre. Il collaudo fisico è indipendente e si può registrare appena disponibile.

Stati: TODO, IN_PROGRESS, BLOCKED, DONE. P0 indica un prerequisito immediato, P1 il percorso pianificato, P2 una verifica indipendente. Per ogni riga la chiusura richiede il criterio specifico, evidenza ripetibile o verbale fisico, documentazione allineata e commit verificato sul remoto. La milestone chiude quando tutte le sue righe sono DONE e le verifiche di AGENTS.md sono superate.

| Milestone / ID | Priorità | Stato | Dipendenze | Attività e accettazione | Evidenza di chiusura |
|---|---|---|---|---|---|
| M0 / OPS-01 | P0 | DONE | HEAD main | Protocollo, architettura, ADR, guide selettive e roadmap tracciabile | Registro originario conservato integralmente, percorsi verificati |
| M0 / OPS-02 | P0 | IN_PROGRESS | OPS-01 | Ripresa da handoff e conservazione delle guide durante la build | Verifica automatica CI e SHA remoto, vedi handoff |
| M1 / SRD-01 | P1 | DONE | R16, R19 | Sfocatura, durata, interruzione e salvezza fuori turno dopo riconnessione | c22fcd6, CI 50021041986 |
| M1 / SRD-02 | P1 | TODO | SRD-01 | Scegliere dal perimetro capacità e magie delle classi singole la prossima capacità SRD verificabile, indicare fonte, livello, costo, durata e limiti del master prima del codice | Caso nominale, limite, vecchia scheda e modalità semplificata verificati; README aggiornato |
| M2 / REL-01 | P1 | TODO | SRD-02 | Integrare e rilasciare il blocco classi singole R16/R19 senza perdere sessioni | Unit, build, comandi online, multiplayer e confronto con asset Pages |
| M3 / DEV-01 | P2 | BLOCKED | Safari iPad e due telefoni reali | Eseguire il protocollo fisico nel registro, inclusi voce, QR separati, cambio rete e ripresa | Modelli, versioni ed esiti anonimizzati registrati |
| M4 / SRC-01 | P2 | BLOCKED | Fonte originale R2 | Confrontare accordi mancanti con conferme successive | Decisioni attribuite o conflitti espliciti, nessuna trascrizione privata |

## Baseline e proposte
Le prove di R1–R25, la demo R4 superata da R11, i limiti di R2 e i criteri originali restano nel registro collegato. Il percorso rapido semplificato è disponibile per la prova dell’utente. Il collaudo browser simulato non sostituisce DEV-01.
Il multiclasse rimane una proposta opzionale (prerequisiti, livelli separati, slot condivisi e retrocompatibilità). Le stime storiche non sono scadenze. Ulteriori estensioni SRD vanno delimitate prima dell’implementazione, senza promuovere automaticamente proposte a requisiti.
