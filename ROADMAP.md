# D&D Simulator · 16 dicembre 2026

## Ripresa immediata

Leggere AGENTS.md e questa pagina. Eseguire `node --test` nella cartella estratta (verificato con Node 24, nessuna dipendenza). Controllare il ramo main di greek19/D-DSimulator prima di pubblicare. Al primo controllo era vuoto. Dopo un primo errore 403, il 16 dicembre la scrittura è riuscita. Prossima attività per lo sviluppo: fase 1. Non sovrascrivere eventuali sviluppi successivi.

## Accordi del 16 dicembre

| ID | Richiesta dell’utente | Verifica |
|---|---|---|
| R1 | Riprendere lo sviluppo tra sessioni | Ogni consegna indica stato, prove, blocchi e prossima azione |
| R2 | Conservare tutte le decisioni dall’inizio alla fine | Collegare ogni decisione a una fase e a un test o controllo. Copertura ancora incompleta |
| R3 | Sviluppare e pubblicare sul repository indicato | Rileggere i file dal commit remoto. Scrittura confermata dal commit 4d71ccd |

## Fasi e criteri di chiusura

- [x] 0 · Continuità locale. ROADMAP.md e AGENTS.md presenti nel pacchetto.
- [ ] 1 · Recuperare gli accordi vocali mancanti. Acquisire il riepilogo della sessione precedente, identificare primo scenario, regole, piattaforma e vincoli tecnici. Assegnare un ID a ogni requisito e registrare eventuali conflitti prima delle scelte dipendenti.
- [ ] 2 · Sul primo scenario confermato, descrivere stato iniziale, azione ed esito atteso. Implementare un percorso completo e un caso limite con test ripetibili.
- [ ] 3 · Per ciascun ulteriore scenario della fase 1 aggiungere una voce autonoma con dipendenze, file, stato e test. Verificare anche la compatibilità con gli scenari precedenti.
- [ ] 4 · Consegna. Verificare da una copia pulita, documentare avvio e limiti e controllare che ogni requisito abbia una prova. Pubblicare e verificare il commit remoto.

## Registro tecnico

16 dicembre · P1, proposta reversibile. dice.mjs espone roll(numero, facce, modificatore, generatore). Esempio di prova con Node nella directory del progetto

```sh
node --input-type=module -e "import {roll} from './dice.mjs'; console.log(roll(2,6,3))"
```

dice.test.mjs copre estremi, penalità, bonus e input errati. Tre test superati. I limiti di 1000 dadi e un milione di facce sono tecnici. Nessuna edizione o architettura è stata fissata. Integrare P1 solo se coerente con la fase 1.
