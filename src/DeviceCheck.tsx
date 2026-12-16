import { useEffect, useState } from "react";
import { QR } from "./Lobby";
import type { useNarrator } from "./Narrator";

function Capabilities() {
  const [storage, save] = useState(false);
  const [locks, lock] = useState<boolean>();
  useEffect(() => {
    let active = true;
    // An isolated temporary key. Never open a game slot or a saved credential.
    const name = "dd-test-" + crypto.randomUUID();
    try {
      localStorage.setItem(name, "ok");
      const read = localStorage.getItem(name);
      localStorage.removeItem(name);
      save(read === "ok");
    } catch {
      save(false);
    }
    if (navigator.locks?.request)
      void navigator.locks
        .request(name, () => true)
        .then(
          (result) => {
            if (active) lock(result);
          },
          () => {
            if (active) lock(false);
          },
        );
    else lock(false);
    return () => {
      active = false;
    };
  }, []);
  return (
    <div className="checks">
      <p>
        <b>Salvataggio nel browser</b> ·{" "}
        {storage
          ? "scrittura e lettura riuscite"
          : "non disponibile. Controlla le impostazioni del browser prima di iniziare."}
      </p>
      <p>
        <b>Modalità locale</b> ·{" "}
        {locks === undefined
          ? "verifica in corso…"
          : locks && storage
            ? "archivio e sincronizzazione disponibili"
            : "usa una lobby online per giocare con altri dispositivi"}
      </p>
    </div>
  );
}

export function DeviceCheck({
  voice,
}: {
  voice: ReturnType<typeof useNarrator>;
}) {
  const [open, show] = useState(false);
  const link = new URL(location.pathname, location.origin);
  link.hash = "prova-telefono";
  return (
    <details
      onToggle={(e) => {
        show(e.currentTarget.open);
        if (!e.currentTarget.open) voice.stop();
      }}
    >
      <summary>Prova audio e telefoni</summary>
      {open && (
        <>
          <Capabilities />
          <div className="invite-panel">
            <QR url={link.href} label="QR di prova senza invito" />
            <div>
              <h2>Controlla la fotocamera</h2>
              <p>
                Inquadra questo codice da ogni telefono e apri il collegamento.
                Sul telefono comparirà una pagina di prova. Il codice non
                contiene inviti e non crea una lobby.
              </p>
            </div>
          </div>
          {voice.preview()}
        </>
      )}
    </details>
  );
}
export function TestPhone() {
  const [tap, mark] = useState(false);
  return (
    <article className="player-page">
      <small>VERIFICA DEL TELEFONO</small>
      <h1>Pagina di prova aperta</h1>
      <p>
        Questo telefono ha raggiunto il sito. Per entrare nella partita userai
        il QR personale del tuo posto.
      </p>
      <Capabilities />
      <button className="gold" disabled={tap} onClick={() => mark(true)}>
        {tap ? "Tocco ricevuto" : "Prova il tocco"}
      </button>
      <p>Puoi chiudere questa scheda e tornare al tavolo.</p>
    </article>
  );
}
