# Frontend, accessibilità e prestazioni

**Scopo e utilizzo.** UI tablet/telefono, mappa, dadi o voce.

**Principi e convenzioni.** Parti dal componente proprietario e da src/style.css. Mantieni testo italiano e interazione touch. Usa stato del motore per abilitare i comandi.

**Vincoli ed errori da evitare.** Evita informazioni master nel DOM del giocatore e render o polling ridondanti. Confronta dimensione dei chunk se cambi import pesanti.

## Checklist di verifica

- Verifica focus, etichette, movimento ridotto, layout orizzontale e telefono stretto. Per Narrator prova assenza di voci e ripetizione. Per Map controlla zoom e riservatezza.
- Registra nel checkpoint il comando o la prova osservata e i limiti residui.
