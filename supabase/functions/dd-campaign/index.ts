import { seal, unseal } from "./memory.ts";
import { validateSettings } from "./campaignGenerator.ts";
import { generateWithGroq, ProviderError } from "./aiProvider.ts";
import { narrate, validateDM } from "./dm.ts";
const origin = "https://greek19.github.io";
const cors = {
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
  Vary: "Origin",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
async function equal(a: string, b: string) {
  const [x, y] = await Promise.all(
    [a, b].map((v) =>
      crypto.subtle.digest("SHA-256", new TextEncoder().encode(v)),
    ),
  );
  const u = new Uint8Array(x),
    v = new Uint8Array(y);
  let diff = 0;
  for (let i = 0; i < u.length; i++) diff |= u[i] ^ v[i];
  return diff === 0;
}
async function reserve() {
  const url = Deno.env.get("SUPABASE_URL"),
    key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new ProviderError("Budget AI non disponibile.", 503);
  const r = await fetch(url + "/rest/v1/rpc/dd_ai_reserve", {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: "{}",
    signal: AbortSignal.timeout(5000),
  });
  if (!r.ok) throw new ProviderError("Budget AI non disponibile.", 503);
  if ((await r.json()) !== true)
    throw new ProviderError(
      "Limite AI temporaneo o giornaliero raggiunto.",
      429,
    );
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS")
    return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return reply({ error: "Metodo non valido" }, 405);
  if (req.headers.get("origin") && req.headers.get("origin") !== origin)
    return reply({ error: "Origine non consentita" }, 403);
  const key = Deno.env.get("GROQ_API_KEY"),
    code = Deno.env.get("DD_AI_ACCESS_CODE");
  if (!key || !code || code.length < 24)
    return reply(
      { error: "AI non configurata. Usa l’avventura senza AI." },
      503,
    );
  try {
    const raw = await req.text();
    if (raw.length > 85000)
      return reply({ error: "Richiesta troppo grande" }, 413);
    const body = JSON.parse(raw);
    if (
      typeof body?.accessCode !== "string" ||
      body.accessCode.length > 200 ||
      !(await equal(body.accessCode, code))
    )
      return reply({ error: "Codice AI non valido" }, 403);
    const master = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    if (body.op === "narrate") {
      const input = validateDM(body.context);
      const notes = body.memory
        ? await unseal(body.memory, input.title, master)
        : { plot: "", recap: "" };
      await reserve();
      const { recap, ...result } = await narrate(input, key, fetch, notes);
      const memory = await seal(
        { ...notes, recap: recap || notes.recap },
        input.title,
        master,
      );
      return reply({ ...result, memory });
    }
    const s = validateSettings(body.settings);
    await reserve();
    const generated = await generateWithGroq(s, key);
    const { title, goal, zones } = generated.campaign;
    return reply({
      title,
      goal,
      zones,
      opening: generated.opening,
      memory: await seal(
        { plot: generated.masterNotes, recap: "" },
        title,
        master,
      ),
    });
  } catch (e) {
    return reply(
      {
        error:
          e instanceof ProviderError
            ? e.message
            : "Richiesta AI non valida o servizio temporaneamente non disponibile.",
      },
      e instanceof ProviderError ? e.status : 400,
    );
  }
});
