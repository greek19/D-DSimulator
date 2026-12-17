import { useState } from "react";
import { basicGear, choices, loadout, martialArtsDie } from "./gear.ts";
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
  const monk =
    sheet.className === "Monaco" && value.armor === "none" && !value.shield;
  const two = !!allowed.weapons.find((w) => w.id === value.weapon)?.two;
  const info = loadout({ ...sheet, gear: value }, scores, level);
  const sign = (n: number) => (n >= 0 ? "+" + n : String(n));
  return (
    <fieldset>
      <legend>Equipaggiamento attivo</legend>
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
          {allowed.weapons.map((w) => (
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
          {allowed.armor.map((a) => (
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
            disabled={two}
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
        Scegli solo gli oggetti posseduti. Il master verifica disponibilità e
        ingombro.
      </p>
    </fieldset>
  );
}
