export type Effect = {
  kind: "item" | "quest" | "encounter" | "travel" | "complete";
  value: string;
};
export function effect(v: unknown): Effect | undefined {
  if (v == null) return;
  const e = v as Effect;
  if (
    !["item", "quest", "encounter", "travel", "complete"].includes(e.kind) ||
    typeof e.value !== "string" ||
    !e.value.trim() ||
    e.value.length > 120 ||
    (e.kind === "encounter" && !/^[1-6]$/.test(e.value)) ||
    (["travel", "complete"].includes(e.kind) &&
      !/^([0-9]|[12][0-9]|3[01])$/.test(e.value))
  )
    throw Error("Conseguenza non valida");
  return { kind: e.kind, value: e.value.trim() };
}
export function memoryToken(v: unknown) {
  if (
    typeof v !== "string" ||
    v.length > 44000 ||
    !/^v1\.[a-zA-Z0-9+/]{40,}={0,2}$/.test(v)
  )
    throw Error("Memoria non valida");
  return v;
}
