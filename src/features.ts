import type { Sheet } from "./lobby.ts";
import { profile } from "./rules.ts";

type Feature = {
  id: "wind" | "hands" | "rage" | "record" | "recovery";
  name: string;
  max: number;
  short: boolean;
  hint: string;
};
export function feature(sheet: Sheet, level: number): Feature | undefined {
  const record = (
    name: string,
    max: number,
    short: boolean,
    hint: string,
  ): Feature => ({ id: "record", name, max, short, hint });
  switch (sheet.className) {
    case "Guerriero":
      return {
        id: "wind",
        name: "Recuperare energie",
        max: 1,
        short: true,
        hint: "Recuperi 1d10 + livello PF come azione bonus.",
      };
    case "Paladino":
      return {
        id: "hands",
        name: "Imposizione delle mani",
        max: 5 * level,
        short: false,
        hint: "Tocca un alleato o te stesso per curare. In combattimento usi la tua azione.",
      };
    case "Barbaro":
      return {
        id: "rage",
        name: "Ira",
        max:
          level === 20
            ? Infinity
            : level >= 17
              ? 6
              : level >= 12
                ? 5
                : level >= 6
                  ? 4
                  : level >= 3
                    ? 3
                    : 2,
        short: false,
        hint: "In battaglia dimezzi i danni fisici dei predoni. Bonus ai danni da mischia con Forza. Niente armature pesanti.",
      };
    case "Mago":
      return {
        id: "recovery",
        name: "Recupero arcano",
        max: 1,
        short: false,
        hint: "Dopo un riposo breve, recupera slot di livello totale fino a metà del livello da mago arrotondata per eccesso. Massimo 5° per slot. Una volta al giorno.",
      };
    case "Bardo":
      return record(
        "Ispirazione bardica",
        Math.max(
          1,
          Math.floor((profile(sheet, true, level).scores[5] - 10) / 2),
        ),
        level >= 5,
        "Dona 1d" +
          (level >= 15 ? 12 : level >= 10 ? 10 : level >= 5 ? 8 : 6) +
          " a un alleato. Il tavolo decide quando aggiungerlo entro dieci minuti.",
      );
    case "Monaco":
      if (level >= 2)
        return record(
          "Punti ki",
          level,
          true,
          "Registra i punti spesi per le tecniche concordate. Il riposo richiede meditazione.",
        );
      break;
    case "Stregone":
      if (level >= 2)
        return record(
          "Punti stregoneria",
          level,
          false,
          "Registra il costo della metamagia o della conversione concordata.",
        );
      break;
    case "Chierico":
      if (level >= 2)
        return record(
          "Incanalare divinità",
          level >= 18 ? 3 : level >= 6 ? 2 : 1,
          true,
          "Concorda con il master il potere e il suo effetto.",
        );
      break;
    case "Druido":
      if (level >= 2)
        return record(
          "Forma selvatica",
          level === 20 ? Infinity : 2,
          true,
          "Il master gestisce statistiche e durata della forma scelta.",
        );
      break;
  }
}
export function rageBonus(level: number) {
  return level >= 16 ? 4 : level >= 9 ? 3 : 2;
}
export function sneakDice(s: Sheet, level: number) {
  return s.className === "Ladro" &&
    ["dagger", "shortbow", "shortsword", "rapier", "longbow"].includes(
      s.gear?.weapon ?? "",
    )
    ? Math.ceil(level / 2)
    : 0;
}

export type Follow = "martial" | "flurry" | "surge";
export const technique = {
  martial: "Arti marziali",
  flurry: "Raffica di colpi",
  surge: "Azione impetuosa",
};
export function surges(level: number) {
  return level >= 17 ? 2 : level >= 2 ? 1 : 0;
}
export function followOptions(s: Sheet, level: number): Follow[] {
  if (s.className === "Guerriero" && (s.surges ?? 0) < surges(level))
    return ["surge"];
  if (s.className !== "Monaco" || !profile(s, true, level).gear?.martialDie)
    return [];
  return level >= 2 && (s.abilityUses ?? 0) < level
    ? ["martial", "flurry"]
    : ["martial"];
}
export function canSmite(s: Sheet) {
  return (
    s.className === "Paladino" &&
    !["shortbow", "longbow"].includes(s.gear?.weapon ?? "base")
  );
}
export function smiteDice(rank: number) {
  return rank ? Math.min(5, rank + 1) : 0;
}
