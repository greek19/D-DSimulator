import { useState } from "react";
import { generateMap, adjacent, type Session } from "./game.ts";
export function MapBoard({
  s,
  move,
}: {
  s: Session;
  move: (id: number) => void;
}) {
  const nodes = generateMap(s.campaign.zones);
  const [zoom, set] = useState(1),
    [id, pick] = useState(s.current);
  const w = 180 * (1 + Math.max(...nodes.map((n) => n.x))),
    h = 112 * (1 + Math.max(...nodes.map((n) => n.y)));
  const z = s.campaign.zones[id];
  return (
    <section>
      <nav>
        <small>MAPPA · {nodes.length} ZONE</small>
        <div>
          <button
            aria-label="Riduci"
            onClick={() => set(Math.max(0.6, zoom - 0.2))}
          >
            −
          </button>
          <button onClick={() => set(1)}>{Math.round(zoom * 100)}%</button>
          <button
            aria-label="Ingrandisci"
            onClick={() => set(Math.min(2, zoom + 0.2))}
          >
            +
          </button>
        </div>
      </nav>
      <div className="viewport">
        <div style={{ width: w * zoom, height: h * zoom, overflow: "hidden" }}>
          <div
            className="world"
            style={{ width: w, height: h, transform: "scale(" + zoom + ")" }}
          >
            <svg width={w} height={h}>
              {nodes.slice(1).map((n) => {
                const p = nodes[n.parent],
                  x = p.x * 180 + 160,
                  y = p.y * 112 + 56;
                return (
                  <path
                    key={n.id}
                    d={"M" + x + " " + y + "h20V" + (n.y * 112 + 56) + "h20"}
                    stroke="#efc685"
                    strokeWidth="2"
                    fill="none"
                  />
                );
              })}
            </svg>
            {nodes.map((n) => (
              <button
                key={n.id}
                aria-pressed={id === n.id}
                className={n.id === s.current ? "gold" : ""}
                style={{ left: n.x * 180 + 20, top: n.y * 112 + 20 }}
                onClick={() => pick(n.id)}
              >
                {n.id === s.current ? "◆ " : ""}
                {n.name}
              </button>
            ))}
          </div>
        </div>
      </div>
      <article>
        <small>{id === s.current ? "POSIZIONE DEL GRUPPO" : "MACROZONA"}</small>
        <h2>{z.name}</h2>
        <p>{z.description}</p>
        {!s.ended &&
          id !== s.current &&
          (adjacent(s, id) ? (
            <button onClick={() => move(id)}>Sposta il gruppo</button>
          ) : (
            <p>Raggiungi prima una zona collegata.</p>
          ))}
      </article>
    </section>
  );
}
