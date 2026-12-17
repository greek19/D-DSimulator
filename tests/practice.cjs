const assert = require("node:assert/strict");
const { chromium, webkit } = require("playwright");

const base = "https://greek19.github.io/D-DSimulator/";
const button = (page, name) => page.getByRole("button", { name, exact: true });
const code = "unused-test-code-for-local-fixture";
const intro = "Cercate la lanterna. Potete chiedere aiuto o esaminare la porta.";
const ending = "La lanterna torna ad accendersi. Il porto è salvo.";

async function run() {
  const { LocalLobby } = await import("../src/lobby.ts");
  const values = new Map();
  const lobby = new LocalLobby({
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  });
  const ai = [];
  const browser = process.env.BROWSER === "webkit" ? webkit : chromium;
  const instance = await browser.launch({
    executablePath: browser === chromium ? process.env.CHROMIUM : undefined,
  });
  const errors = [];
  async function page(width) {
    const context = await instance.newContext({
      viewport: { width, height: 844 },
      hasTouch: true,
      reducedMotion: "reduce",
    });
    await context.route(base + "**", async (route) => {
      const file = route.request().url().slice(base.length) || "index.html";
      await route.fulfill({ path: "docs/" + file });
    });
    await context.route("https://**.supabase.co/functions/v1/*", async (route) => {
      const cors = { "access-control-allow-origin": new URL(base).origin };
      const body = route.request().postDataJSON();
      try {
        let json;
        if (route.request().url().endsWith("dd-campaign")) {
          assert.equal(body.accessCode, code);
          if (!body.op) {
            assert.equal(body.settings.practice, true);
            assert.equal(body.settings.hours, 20 / 60);
            assert.equal(body.settings.assistance, "tutorial");
            json = {
              title: "La lanterna",
              goal: "Riaccendere la lanterna",
              opening: intro,
              zones: ["Porto", "Torre", "Faro"].map((name, i) => ({
                name, description: "Vedete una porta.", parent: i - 1,
              })),
              memory: "v1." + "a".repeat(48),
            };
          } else {
            ai.push(body.context);
            assert.equal(body.context.assistance, "tutorial");
            if (body.context.practice === "finale") {
              json = { narration: ending, check: null, effect: { kind: "complete", value: "0" } };
            } else if (ai.length === 1) {
              json = {
                narration: "La porta è bloccata. Tira un dado per aprirla.",
                check: { ability: 0, dc: 10, reason: "Aprire la porta" },
              };
            } else {
              json = { narration: "La custode vi conduce avanti. Provate a chiamarla o a cercare la lanterna.", check: null };
            }
          }
        } else {
          const access = { ...body, mode: "local" };
          const args = {
            create: [body.names],
            save: [body.sheet],
            startGame: [body.session],
            sendHost: [body.revision, body.command],
            sendPlayer: [body.revision, body.command],
          };
          json = await lobby[body.op](access, ...(args[body.op] ?? []));
        }
        await route.fulfill({ json, headers: cors });
      } catch (e) {
        if (e instanceof assert.AssertionError) errors.push(e.message);
        await route.fulfill({ status: 400, json: { error: e.message }, headers: cors });
      }
    });
    const p = await context.newPage();
    p.on("pageerror", (e) => errors.push(e.message));
    return p;
  }
  try {
    const host = await page(900);
    const luna = await page(390);
    const ivo = await page(360);
    await host.goto(base);
    await button(host, "Prova guidata online con AI").click();
    assert.equal(await button(host, "Prova locale").count(), 0);
    await button(host, "Crea lobby online").click();
    for (const [seat, phone] of [luna, ivo].entries()) {
      await host.locator(".lobby-roster button").nth(seat).click();
      const invite = await host.getByLabel("Link di invito").inputValue();
      const params = new URLSearchParams(new URL(invite).hash.slice(1));
      assert.equal(params.get("seat"), String(seat));
      assert.equal(params.get("practice"), "1");
      await phone.goto(invite);
      await button(phone, "Sono pronto").click();
    }
    await button(host, "Tutti pronti · prepara campagna →").click();
    await host.getByLabel("Codice privato AI").fill(code);
    await button(host, "Genera e avvia la partita").click();
    for (const phone of [luna, ivo]) {
      await phone.locator(".table-tip").filter({ hasText: intro }).waitFor();
    }
    await host.getByRole("heading", { name: "Il Master racconta" }).waitFor();
    assert.equal(await button(ivo, "Invia al Master AI").isDisabled(), true);
    assert.equal(await button(host, "Scheda di turno").count(), 0);
    await luna.getByLabel("Azione del personaggio").fill("Apro la porta");
    await button(luna, "Invia al Master AI").click();
    await button(luna, "Lancia dado").click({ timeout: 35000 });
    await ivo.getByText(/È IL TUO TURNO/i).waitFor({ timeout: 35000 });
    assert.match(ai[0].action, /Luna.*Apro la porta/);
    assert.equal(typeof ai[1].outcome, "boolean");
    await ivo.getByLabel("Azione del personaggio").fill("Chiedo aiuto alla custode");
    await button(ivo, "Invia al Master AI").click();
    await luna.getByText(/È IL TUO TURNO/i).waitFor({ timeout: 35000 });
    assert.match(ai[2].action, /Ivo.*Chiedo aiuto alla custode/);
    // Simulate 16 minutes of play and reload. The code must be re-entered.
    await host.evaluate(() => {
      const saved = JSON.parse(localStorage.getItem("table-v2"));
      saved.clock.started -= 16 * 60000;
      localStorage.setItem("table-v2", JSON.stringify(saved));
    });
    await host.reload();
    await host.getByLabel("Codice privato AI").fill(code);
    await luna.getByLabel("Azione del personaggio").fill("Riaccendo la lanterna");
    await button(luna, "Invia al Master AI").click();
    for (const phone of [luna, ivo]) {
      await phone.locator(".table-tip").filter({ hasText: ending }).waitFor({ timeout: 35000 });
      await phone.getByText("SESSIONE CONCLUSA", { exact: true }).waitFor();
    }
    assert.equal(ai.at(-1).practice, "finale");
    assert.deepEqual(errors, []);
    console.log("Prova guidata verificata con tre profili isolati e API simulate.");
  } finally {
    await instance.close();
  }
}
run().catch((e) => { console.error(e); process.exitCode = 1; });
