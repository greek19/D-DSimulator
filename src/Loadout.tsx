import { useState } from "react";
import {
  carried,
  weight,
  usesArrows,
  supplies,
  basicGear,
  choices,
  loadout,
  martialArtsDie,
} from "./gear.ts";
import type { Sheet } from "./lobby.ts";

export function Loadout({
  sheet,
  scores,
  level,
  prof,
}: {
  sheet: Sheet;
  scores: number[];
  level: number;
  prof: number;
}) {
  const [value, set] = useState(sheet.gear ?? basicGear);
  const allowed = choices(sheet);
  const [pack, store] = useState(() => carried(sheet));
  const [item, pick] = useState("arrows");
  const total = weight(pack),
    limit = 15 * scores[0];
  const format = (n: number) =>
    Number.isFinite(n) ? n.toLocaleString("it-IT") : "—";
  const owns = (id: string) =>
    ["base", "unarmed", "none"].includes(id) || Object.hasOwn(pack, id);
  const adjust = (id: string, n: number) => {
    const next = { ...pack, [id]: n };
    if (!n) delete next[id];
    store(next);
    set({
      ...value,
      ...(!n && value.weapon === id ? { weapon: "base" } : {}),
      ...(!n && value.armor === id ? { armor: "none" } : {}),
      ...(!n && id === "shield" ? { shield: false } : {}),
    });
  };

  const monk =
    sheet.className === "Monaco" && value.armor === "none" && !value.shield;
  const two = !!allowed.weapons.find((w) => w.id === value.weapon)?.two;
  const info = loadout({ ...sheet, gear: value }, scores, level);
  const sign = (n: number) => (n >= 0 ? "+" + n : String(n));
  return (
    <fieldset>
      <legend>Zaino ed equipaggiamento</legend>
      <p className="table-tip" role="status">
        Peso · {format(total)} / {limit} lb · {format(total * 0.45359237)} kg
        {total > limit ? " · Riduci il carico prima di salvare." : ""}
      </p>
      <label>
        Oggetto da aggiungere
        <select value={item} onChange={(e) => pick(e.target.value)}>
          {supplies.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name} · {format(o.lb)} lb
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        disabled={(pack[item] ?? 0) >= 999}
        onClick={() => adjust(item, (pack[item] || 0) + 1)}
      >
        Aggiungi allo zaino
      </button>
      {supplies
        .filter((o) => Object.hasOwn(pack, o.id) && pack[o.id] !== 0)
        .map((o) => (
          <div key={o.id}>
            <label>
              {o.name} · {format(pack[o.id] * o.lb)} lb
              <input
                aria-label={"Quantità · " + o.name}
                name={"qty." + o.id}
                type="number"
                min={1}
                max={999}
                required
                value={Number.isNaN(pack[o.id]) ? "" : pack[o.id]}
                onChange={(e) => {
                  const n = e.target.valueAsNumber;
                  if (Number.isInteger(n) && n >= 1 && n <= 999)
                    adjust(o.id, n);
                  else if (!e.target.value) store({ ...pack, [o.id]: NaN });
                }}
              />
            </label>
            <button type="button" onClick={() => adjust(o.id, 0)}>
              Rimuovi {o.name}
            </button>
          </div>
        ))}
      <p>
        Concorda gli oggetti con il master. Puoi equipaggiare solo quelli nello
        zaino compatibili con la classe. Rimuovere un oggetto attivo lo
        disequipaggia.
      </p>
      <label>
        Arma
        <select
          name="weapon"
          value={value.weapon}
          onChange={(e) => {
            const weapon = e.target.value;
            set({
              ...value,
              weapon,
              shield:
                value.shield &&
                !allowed.weapons.find((w) => w.id === weapon)?.two,
            });
          }}
        >
          {allowed.weapons
            .filter((w) => owns(w.id))
            .map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} · {w.count ?? 1}d
                {Math.max(w.sides, martialArtsDie(w, monk, level))}
                {w.two ? " · 2 mani" : ""}
              </option>
            ))}
        </select>
      </label>
      <label>
        Armatura
        <select
          name="armor"
          value={value.armor}
          onChange={(e) => set({ ...value, armor: e.target.value })}
        >
          {allowed.armor
            .filter((a) => owns(a.id))
            .map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
        </select>
      </label>
      {allowed.shield && (
        <label>
          <input
            name="shield"
            type="checkbox"
            checked={value.shield}
            disabled={two || !owns("shield")}
            onChange={(e) => set({ ...value, shield: e.target.checked })}
          />{" "}
          Scudo · +2 CA{two ? " · servono entrambe le mani" : ""}
        </label>
      )}
      <p role="status" className="table-tip">
        CA {info.ac} · Attacco {sign(prof + info.bonus)} · Danni {info.count}d
        {info.sides}
        {sign(info.bonus)}
        {info.noisy ? " · Svantaggio in Furtività" : ""}
      </p>
      {monk && (
        <p>
          Difesa senza armatura include la Saggezza anche con l’arco. Per le
          arti marziali scegli colpo senz’armi, pugnale, bastone, mazza o spada
          corta.
        </p>
      )}
      <p>
        {usesArrows(value.weapon) &&
          "Frecce disponibili · " +
            (pack.arrows ?? 0) +
            ". Ogni attacco ne consuma una. "}
        Gli appunti non modificano il peso.
      </p>
    </fieldset>
  );
}
