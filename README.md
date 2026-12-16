# La cripta delle maree

[Gioca su GitHub Pages](https://greek19.github.io/D-DSimulator/)

Avventura guidata per un dispositivo. Segui le impronte o forza la porta. Puoi usare il dado digitale o inserire un risultato da 1 a 20.

## Pubblicazione

In [Settings → Pages](https://github.com/greek19/D-DSimulator/settings/pages) seleziona **Deploy from a branch**, **main** e **/docs**, quindi **Save**. Dopo la prima attivazione ogni push su main aggiorna il sito. Nessuna compilazione richiesta.

## Sviluppo

Esegui `python -m http.server 8000 --directory docs --bind 127.0.0.1` e apri http://127.0.0.1:8000/. Per i test usa `node --test` con Node 24.
