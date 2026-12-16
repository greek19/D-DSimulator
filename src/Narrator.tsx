import { useState, useRef, useEffect } from "react";
export function useNarrator() {
  const [rate, speed] = useState(1),
    [status, set] = useState(""),
    [last, save] = useState("");
  const current = useRef<SpeechSynthesisUtterance | null>(null);
  function stop() {
    current.current = null;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    set("");
  }
  useEffect(() => stop, []);
  function speak(text: string) {
    stop();
    if (
      !text ||
      !("speechSynthesis" in window) ||
      !("SpeechSynthesisUtterance" in window)
    ) {
      set("Voce non disponibile su questo dispositivo.");
      return;
    }
    save(text);
    const utterance = new SpeechSynthesisUtterance(text);
    current.current = utterance;
    utterance.lang = "it-IT";
    utterance.rate = rate;
    utterance.onerror = () => {
      if (current.current === utterance)
        set("Lettura non riuscita. Riprova oppure leggi il testo.");
    };
    utterance.onend = () => {
      if (current.current === utterance) set("");
    };
    set("In lettura");
    window.speechSynthesis.speak(utterance);
  }
  function controls(opening: string, event: string) {
    return (
      <details>
        <summary>Voce del master {status && "· " + status}</summary>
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
          <button onClick={() => speak(opening)}>Ascolta prologo</button>
          <button onClick={() => speak(event)}>Ultimo evento</button>
          <button disabled={!last} onClick={() => speak(last)}>
            Ripeti
          </button>
          {status === "In lettura" ? (
            <button
              onClick={() => {
                window.speechSynthesis.pause();
                set("Sospesa");
              }}
            >
              Sospendi voce
            </button>
          ) : (
            status === "Sospesa" && (
              <button
                onClick={() => {
                  window.speechSynthesis.resume();
                  set("In lettura");
                }}
              >
                Riprendi voce
              </button>
            )
          )}
          <button onClick={stop}>Ferma</button>
        </nav>
      </details>
    );
  }
  return { controls, stop, speak };
}
