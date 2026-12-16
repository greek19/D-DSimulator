import { useState, useRef, useEffect } from "react";
const sample =
  "La torre è avvolta nella nebbia. Dal porto arriva il rintocco di una campana. Il custode accende la lanterna e vi invita a entrare.";
const unavailable =
  "Voce non disponibile su questo dispositivo. Puoi proseguire con il testo.";
const failed =
  "Lettura non riuscita. Riprova con un tocco oppure leggi il testo.";
export function useNarrator() {
  const [rate, speed] = useState(1),
    [status, set] = useState(""),
    [voices, list] = useState<SpeechSynthesisVoice[]>([]),
    [chosen, select] = useState(""),
    [last, save] = useState("");
  const current = useRef<SpeechSynthesisUtterance | null>(null);
  const pending = useRef<number | undefined>(undefined);
  function stop() {
    window.clearTimeout(pending.current);
    const playing = current.current;
    current.current = null;
    if (playing) {
      try {
        window.speechSynthesis?.cancel();
      } catch {
        /* The transcript stays visible. */
      }
    }
    set("");
  }
  useEffect(() => {
    const speech = window.speechSynthesis;
    const update = () => {
      try {
        list(
          (speech?.getVoices?.() ?? []).filter((v) =>
            /^it(-|$|_)/i.test(v.lang),
          ),
        );
      } catch {
        list([]);
      }
    };
    update();
    speech?.addEventListener?.("voiceschanged", update);
    return () => {
      speech?.removeEventListener?.("voiceschanged", update);
      stop();
    };
  }, []);
  function speak(text: string) {
    stop();
    if (!text || !window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      set(unavailable);
      return;
    }
    save(text);
    try {
      const speech = window.speechSynthesis;
      const utterance = new SpeechSynthesisUtterance(text);
      current.current = utterance;
      const chosenVoice = voices.find((v) => v.voiceURI === chosen);
      if (chosenVoice) utterance.voice = chosenVoice;
      utterance.lang = chosenVoice?.lang ?? "it-IT";
      utterance.rate = rate;
      const finish = (message: string) => {
        if (current.current !== utterance) return;
        window.clearTimeout(pending.current);
        current.current = null;
        set(message);
      };
      utterance.onstart = () => {
        if (current.current !== utterance) return;
        window.clearTimeout(pending.current);
        set("In lettura");
      };
      utterance.onerror = () => finish(failed);
      utterance.onend = () => finish("");
      set("In attesa della voce");
      pending.current = window.setTimeout(() => {
        if (current.current !== utterance) return;
        if (speech.speaking) set("In lettura");
        else {
          stop();
          set(failed);
        }
      }, 8000);
      if (speech.paused) speech.resume();
      speech.speak(utterance);
    } catch {
      stop();
      set(failed);
    }
  }
  function toggle() {
    try {
      if (status === "Sospesa") {
        window.speechSynthesis.resume();
        set("In lettura");
      } else {
        window.speechSynthesis.pause();
        set("Sospesa");
      }
    } catch {
      stop();
      set(failed);
    }
  }
  function buttons(text: string, event?: string) {
    return (
      <>
        {voices.length > 0 && (
          <label>
            Voce italiana
            <select value={chosen} onChange={(e) => select(e.target.value)}>
              <option value="">Automatica</option>
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} · {v.lang}
                  {v.localService ? " · locale" : ""}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Velocità · {rate}×
          <input
            type="range"
            min=".6"
            max="1.6"
            step=".1"
            value={rate}
            onChange={(e) => speed(Number(e.target.value))}
          />
        </label>
        <nav>
          <button type="button" onClick={() => speak(text)}>
            {event === undefined ? "Prova la voce" : "Ascolta prologo"}
          </button>
          {event !== undefined && (
            <button type="button" onClick={() => speak(event)}>
              Ultimo evento
            </button>
          )}
          <button type="button" disabled={!last} onClick={() => speak(last)}>
            Ripeti
          </button>
          {(status === "In lettura" || status === "Sospesa") && (
            <button type="button" onClick={toggle}>
              {status === "Sospesa" ? "Riprendi voce" : "Sospendi voce"}
            </button>
          )}
          <button type="button" onClick={stop}>
            Ferma
          </button>
        </nav>
        <p role="status">{status}</p>
      </>
    );
  }
  function preview() {
    return (
      <>
        <h2>Ascolta il master</h2>
        <p>
          Prova la voce e la velocità prima di giocare. Per usarle durante la
          partita scegli Voce e testo.
        </p>
        <p className="table-tip">{sample}</p>
        {buttons(sample)}
      </>
    );
  }
  function controls(opening: string, event: string) {
    return (
      <details>
        <summary>Voce del master {status && "· " + status}</summary>
        {buttons(opening, event)}
      </details>
    );
  }
  return { controls, preview, stop, speak };
}
