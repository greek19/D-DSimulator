import { Relief } from "./Relief";
import { useState, useRef, useEffect, type ReactNode } from "react";
import { generateMap, adjacent, type Session } from "./game.ts";
import {
  cols,
  rows,
  position,
  near,
  revealed,
  terrain,
  terrainNames,
  isInterior,
  discovered,
  type Terrain,
} from "./atlas.ts";

const palette: Record<Terrain, string> = {
  forest: "#496854",
  town: "#887350",
  coast: "#346773",
  peak: "#596876",
  ruin: "#805e50",
  cave: "#484759",
};
function Landscape({ kind }: { kind: Terrain }) {
  return (
    <svg viewBox="0 0 120 64" aria-hidden="true" className="landscape">
      <circle cx="87" cy="21" r="15" fill="#ffd18c" />
      <path
        d="M0 50L17 24L28 36L49 10L78 43L97 29L120 49V64H0"
        fill="#182e33"
        opacity=".6"
      />
      <path d="M0 57Q48 42 70 53T120 50V64H0" fill="#132f30" />
      {kind === "coast" ? (
        <>
          <path d="M0 53Q22 50 50 55T120 54V64H0" fill="#549097" />
          <path
            d="M5 57h35m9 4h39m-20-4h39M40 22L5 34M50 22l51 10"
            stroke="#ffe0a2"
          />
          <path d="M36 53l5-30h8l6 30" fill="#e1c494" />
          <path
            d="M36 23l9-10 9 10zM34 53h23"
            fill="#2c2025"
            stroke="#2c2025"
          />
          <path d="M44 24h3v5h-3z" fill="#ffe49f" />
        </>
      ) : kind === "forest" ? (
        <>
          {[18, 88, 67, 36, 101, 55].map((x, i) => (
            <path
              key={x}
              transform={
                "translate(" + x + " 61) scale(" + (0.6 + i * 0.1) + ")"
              }
              d="M0 -47L-12 -24H-7L-17 -9H-10L-17 0H17L10 -9H17L7 -24H12Z"
              fill="#102c28"
              stroke="#9bab77"
              strokeWidth="1.3"
            />
          ))}
        </>
      ) : kind === "cave" ? (
        <path
          fill="#101d26"
          stroke="#ba9981"
          d="M12 61L20 43L31 23L51 14L74 18L100 44L108 61H82L73 42L60 35L46 37L35 51L32 61Z"
        />
      ) : kind === "peak" ? (
        <>
          <path d="M18 60L59 3L105 60" fill="#263e4d" />
          <path d="M39 31L59 3L81 31L66 25L60 32L54 21Z" fill="#f3e5c4" />
        </>
      ) : kind === "ruin" ? (
        <g fill="#d2ae7b">
          <path d="M19 54h83v6H19zm7-2V27h9v25zm24 0V17h10v35zm26 0V22h9v30zM22 18l34-13 34 15H70L56 14H22z" />
          <path
            fill="#6e5346"
            d="M28 34h4v17h-4zm24-10h4v28h-4zm26 3h4v24h-4z"
          />
        </g>
      ) : (
        <g fill="#cb9d68" stroke="#19282a" strokeWidth="2">
          <path d="M18 57V34H35V45H49V21H66V39H78V31H95V57Z" />
          <path
            d="M14 34L26 19L39 34ZM44 21L57 4L71 21ZM74 31L86 16L100 31Z"
            fill="#753a2c"
          />
          <path d="M51 58V49Q56 38 62 49V58M26 40v6m60-9v7M57 27v6" />
        </g>
      )}
    </svg>
  );
}
const sceneArt = {
  interior: new URL("./assets/local-map/interior.webp", import.meta.url).href,
  town: new URL("./assets/local-map/town.webp", import.meta.url).href,
  forest: new URL("./assets/local-map/forest.webp", import.meta.url).href,
  coast: new URL("./assets/local-map/coast.webp", import.meta.url).href,
  peak: new URL("./assets/local-map/peak.webp", import.meta.url).href,
  ruin: new URL("./assets/local-map/ruin.webp", import.meta.url).href,
  cave: new URL("./assets/local-map/cave.webp", import.meta.url).href,
  marsh: new URL("./assets/local-map/marsh.webp", import.meta.url).href,
};

export function MapBoard({
  s,
  move,
  step,
  link,
  locked,
  viewControls,
  notice,
}: {
  s: Session;
  move: (id: number) => void;
  step: (seat: number, cell: number) => void;
  link: (id: number) => void;
  locked: boolean;
  viewControls: ReactNode;
  notice?: string;
}) {
  const nodes = generateMap(s.campaign.zones),
    zones = s.campaign.zones;
  const [zoom, set] = useState(1),
    [id, pick] = useState(s.current),
    [local, level] = useState(false),
    [master, reveal] = useState(false);
  const [seat, select] = useState(s.turn % s.campaign.players.length);
  const [rotations, setRotations] = useState<Record<number, number>>({});
  const focus = useRef<HTMLButtonElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const activeCell = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    pick(s.current);
    reveal(false);
  }, [s.current]);
  useEffect(() => {
    select(s.turn % s.campaign.players.length);
  }, [s.turn]);
  useEffect(() => {
    if (!local)
      focus.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [s.current, local, zoom]);
  const z = zones[id] ?? zones[s.current],
    here = zones[s.current],
    kind = terrain(here),
    seen = revealed(s),
    token = position(s, seat);
  const scene = isInterior(here)
    ? "interior"
    : /palud|acquitrin|torbier|pantan/.test(here.name.toLowerCase())
      ? "marsh"
      : kind;
  const rotation = rotations[s.current] ?? 0;
  const quarterTurn = rotation === 90 || rotation === 270;
  const artCols = quarterTurn ? rows : cols;
  const artRows = quarterTurn ? cols : rows;

  useEffect(() => {
    const pane = viewport.current;
    const cell = activeCell.current;
    if (!local || !pane || !cell) return;
    const view = pane.getBoundingClientRect();
    const tile = cell.getBoundingClientRect();
    pane.scrollBy({
      left: tile.left + tile.width / 2 - view.left - pane.clientWidth / 2,
      top: tile.top + tile.height / 2 - view.top - pane.clientHeight / 2,
      behavior: "instant",
    });
  }, [local, s.current, token, zoom]);

  const mapped = nodes.filter((n) => master || s.ended || discovered(s, n.id));
  const pitch = mapped.length <= 3 ? 244 : 175;
  const width = local
    ? cols * 62
    : Math.max(570, pitch * (1 + Math.max(...mapped.map((n) => n.x))));
  const height = local
    ? rows * 62
    : Math.max(346, 148 * (1 + Math.max(...mapped.map((n) => n.y))));
  const center = nodes.map((n) => ({
    x: ((n.x + 0.5) * width) / (1 + Math.max(...mapped.map((v) => v.x))),
    y:
      ((mapped.filter((v) => v.x === n.x && v.id < n.id).length + 0.5) *
        height) /
      Math.max(1, mapped.filter((v) => v.x === n.x).length),
  }));
  const visible = (n: number) => master || s.ended || discovered(s, n);
  const visited = (n: number) =>
    s.ended || master || (s.visited ?? [s.current]).includes(n);
  const color = palette[kind];
  return (
    <section className="atlas">
      <nav>
        <div>
          <button aria-pressed={!local} onClick={() => level(false)}>
            Regione
          </button>{" "}
          <button aria-pressed={local} onClick={() => level(true)}>
            Mappa locale
          </button>
        </div>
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
        <div>
          {local && (
            <button
              onClick={() =>
                setRotations((previous) => ({
                  ...previous,
                  [s.current]: ((previous[s.current] ?? 0) + 90) % 360,
                }))
              }
            >
              Ruota illustrazione
            </button>
          )}
          {viewControls}
        </div>
      </nav>
      {notice && <p role="alert">{notice}</p>}
      <div ref={viewport} className="viewport" aria-label="Mappa scorrevole">
        <div
          style={{
            width: width * zoom,
            height: height * zoom,
            overflow: "hidden",
            margin: "auto",
          }}
        >
          <div
            className={"world " + (local ? "tiles" : "region")}
            style={{ width, height, transform: "scale(" + zoom + ")" }}
          >
            {local ? (
              Array.from({ length: cols * rows }, (_, i) => {
                const x = i % cols,
                  y = Math.floor(i / cols),
                  coord = String.fromCharCode(65 + x) + (y + 1),
                  open = seen.includes(i) || master || s.ended;
                // Find the source tile by undoing the rotation of the scene.
                let artX = x;
                let artY = y;
                if (rotation === 90) {
                  artX = y;
                  artY = cols - 1 - x;
                } else if (rotation === 180) {
                  artX = cols - 1 - x;
                  artY = rows - 1 - y;
                } else if (rotation === 270) {
                  artX = rows - 1 - y;
                  artY = x;
                }
                const chars = s.campaign.players
                  .map((n, j) => ({ n, j }))
                  .filter(({ j }) => position(s, j) === i);
                return (
                  <button
                    key={i}
                    ref={token === i ? activeCell : undefined}
                    style={open ? { backgroundColor: color } : undefined}
                    aria-label={coord + " " + chars.map((v) => v.n).join(", ")}
                    className={"tile" + (token === i ? " occupied" : "") + (open ? "" : " unexplored")}
                    disabled={locked || !near(token, i)}
                    onClick={() => step(seat, i)}
                  >
                    {open && (
                      <span
                        aria-hidden="true"
                        className="local-terrain"
                        style={{
                          backgroundImage: `url("${sceneArt[scene]}")`,
                          backgroundSize: `${artCols * 100}% ${artRows * 100}%`,
                          backgroundPosition: `${(artX * 100) / (artCols - 1)}% ${(artY * 100) / (artRows - 1)}%`,
                          transform: `rotate(${rotation}deg)`,
                        }}
                      />
                    )}
                    <span className="tile-coordinate" aria-hidden="true">
                      {coord}
                    </span>
                    {!!chars.length && (
                      <strong>
                        {chars.length > 1
                          ? chars.length
                          : chars[0].n.slice(0, 2)}
                      </strong>
                    )}
                  </button>
                );
              })
            ) : (
              <>
                <svg width={width} height={height} aria-hidden="true">
                  <Relief
                    title={s.campaign.title}
                    width={width}
                    height={height}
                  />
                  <defs>
                    <pattern
                      id="survey"
                      patternUnits="userSpaceOnUse"
                      width="38"
                      height="38"
                    >
                      <path
                        fill="none"
                        stroke="#9ab49b"
                        opacity=".12"
                        d="M0 38V0H38"
                      />
                    </pattern>
                  </defs>
                  <rect width="100%" height="100%" fill="url(#survey)" />
                  {nodes.flatMap((n) =>
                    [n.parent, ...(zones[n.id].links ?? [])]
                      .filter((i) => i >= 0 && visible(n.id) && visible(i))
                      .map((i) => {
                        const a = center[i],
                          b = center[n.id],
                          mid = (a.x + b.x) / 2;
                        return (
                          <path
                            key={n.id + "-" + i}
                            d={`M${a.x},${a.y} C${mid},${a.y} ${mid},${b.y} ${b.x},${b.y}`}
                            fill="none"
                            stroke="#f6c680"
                            strokeWidth="3"
                            strokeDasharray={
                              visited(i) && visited(n.id) ? undefined : "5 6"
                            }
                          />
                        );
                      }),
                  )}
                </svg>
                {nodes
                  .filter((n) => visible(n.id))
                  .map((n) => {
                    const known = visited(n.id),
                      current = n.id === s.current,
                      theme = terrain(zones[n.id]);
                    return (
                      <button
                        ref={current ? focus : undefined}
                        key={n.id}
                        aria-pressed={id === n.id}
                        className={"land " + (current ? "here" : "")}
                        style={{
                          left: center[n.id].x - 66,
                          top: center[n.id].y - 54,
                          background: known ? palette[theme] : "#253d42",
                        }}
                        onClick={() => pick(n.id)}
                      >
                        {known ? (
                          <Landscape kind={theme} />
                        ) : (
                          <span className="fog">?</span>
                        )}
                        <span>
                          {current ? "◆ " : ""}
                          {known ? n.name : "Via " + n.id}
                        </span>
                      </button>
                    );
                  })}
              </>
            )}
          </div>
        </div>
      </div>
      <nav>
        <small>
          {(s.visited ?? [s.current]).length} / {zones.length} ZONE ·{" "}
          {terrainNames[kind]}
        </small>
        {!s.ended && (
          <button
            aria-pressed={master}
            onClick={() => {
              reveal(!master);
              pick(s.current);
            }}
          >
            {master ? "Nascondi zone" : "Vista master"}
          </button>
        )}
      </nav>
      {local ? (
        <article>
          <h2>{here.name}</h2>
          <label>
            Pedina da spostare
            <select
              value={seat}
              onChange={(e) => select(Number(e.target.value))}
            >
              {s.campaign.players.map((name, i) => (
                <option value={i} key={i}>
                  {name} · {String.fromCharCode(65 + (position(s, i) % cols))}
                  {1 + Math.floor(position(s, i) / cols)}
                </option>
              ))}
            </select>
          </label>
          <p>
            Scegli una casella vicina. Un numero indica più personaggi nella
            stessa casella.
          </p>
        </article>
      ) : (
        <article>
          <small>
            {id === s.current
              ? "POSIZIONE DEL GRUPPO"
              : visited(id)
                ? "MACROZONA"
                : "VIA INESPLORATA"}
          </small>
          <h2>{visited(id) ? z.name : "Via " + id}</h2>
          <p>
            {visited(id)
              ? z.description
              : "Raggiungi questa zona per rivelare il paesaggio."}
          </p>
          {id === s.current && (
            <nav>
              {s.campaign.players.map((name, i) => (
                <button
                  key={i}
                  onClick={() => {
                    select(i);
                    level(true);
                  }}
                >
                  {name}
                </button>
              ))}
            </nav>
          )}
          {!s.ended &&
            id !== s.current &&
            (adjacent(s, id) ? (
              <button
                disabled={locked}
                className="gold"
                onClick={() => move(id)}
              >
                Sposta il gruppo
              </button>
            ) : master ? (
              <button disabled={locked} onClick={() => link(id)}>
                Apri passaggio
              </button>
            ) : (
              <p>Raggiungi prima una zona collegata.</p>
            ))}
        </article>
      )}
    </section>
  );
}
