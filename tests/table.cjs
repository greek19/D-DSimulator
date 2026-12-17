// Optional acceptance checks. Use disposable profiles only, no real player data.
const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict");

const base = "https://greek19.github.io/D-DSimulator/";
const live = process.env.PAGES === "1",
  remote = process.env.ONLINE === "1";
const browserName = process.env.BROWSER ?? "chromium";
const click = (p, t) => p.getByText(t, { exact: true }).first().click();
const button = (p, t) =>
  p.getByRole("button", { name: t, exact: true }).click();
const width = async (p) =>
  assert.equal(
    await p.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
    true,
    "overflow",
  );
async function run() {
  const browser = await (browserName === "webkit" ? webkit : chromium).launch({
    executablePath: browserName === "webkit" ? undefined : process.env.CHROMIUM,
    headless: true,
  });
  let lostId;
  const dropAck =
    remote && process.env.NODE_NETWORK === "1" && process.env.DROP_ACK === "1";
  const acknowledgements = [];
  const errors = [],
    pages = [];
  async function page(w, h) {
    const context = await browser.newContext({
      viewport: { width: w, height: h },
      hasTouch: true,
      isMobile: true,
      reducedMotion: "reduce",
    });
    const p = await context.newPage();
    pages.push(p);
    p.setDefaultTimeout(30000);
    p.on("pageerror", (e) => errors.push(e.message));
    if (!live)
      await context.route(base + "**", async (route) => {
        const path =
          new URL(route.request().url()).pathname.slice(
            "/D-DSimulator/".length,
          ) || "index.html";
        if (!/^(index\.html|assets\/[A-Za-z0-9_\-.]+|SRD\.txt)$/.test(path))
          return route.abort();
        return route.fulfill({ path: "docs/" + path });
      });
    if (process.env.NODE_NETWORK === "1")
      await p.route("https://**.supabase.co/functions/v1/*", async (route) => {
        const req = route.request();
        try {
          const r = await fetch(req.url(), {
            method: req.method(),
            headers: { ...req.headers(), origin: new URL(base).origin },
            body: req.postData(),
          });
          if (
            dropAck &&
            req.postDataJSON()?.command?.type === "checkpoint" &&
            r.ok
          ) {
            const requestId = req.postDataJSON().requestId;
            acknowledgements.push(requestId);
            if (!lostId) {
              lostId = requestId;
              await r.arrayBuffer();
              return route.abort("connectionreset");
            }
          }
          await route.fulfill({
            status: r.status,
            headers: {
              "content-type": "application/json",
              "access-control-allow-origin": new URL(base).origin,
            },
            body: await r.text(),
          });
        } catch {
          await route.abort();
        }
      });
    p.on("dialog", (d) => d.accept());
    return p;
  }
  let p = await page(1024, 768);
  try {
    await p.goto(base);
    const simple = process.env.SIMPLE === "1";
    let players = [];
    if (simple && !remote) {
      await button(p, "Prova semplificata sul tablet");
    } else {
      if (!simple) {
        await click(p, "D&D 5e");
        await click(p, "Campagna");
      }
      await p.getByLabel("Numero di giocatori").selectOption("2");
      await p.getByPlaceholder(/Lascia vuoto/).fill("Mare");
      if (process.env.PREVIEW)
        await p.screenshot({ path: process.env.PREVIEW + "setup.png" });
      await width(p);
      await button(p, "Apri lobby →");
      if (remote) {
        const jsQR = require("jsqr"),
          { PNG } = require("pngjs");
        await button(p, "Crea lobby online");
        for (let i = 0; i < 2; i++) {
          await p.locator(".lobby-roster button").nth(i).click();
          const svg = p.locator(".invite-qr");
          const img = PNG.sync.read(await svg.screenshot());
          const data = jsQR(
            new Uint8ClampedArray(img.data),
            img.width,
            img.height,
          );
          assert.ok(
            data &&
              data.data === (await p.getByLabel("Link di invito").inputValue()),
            "QR",
          );
          const phone = await page(i ? 360 : 390, 844);
          await phone.goto(data.data);
          await phone
            .getByLabel("Nome del personaggio")
            .fill(["Luna", "Ivo"][i]);
          if (!i) {
            await phone.getByLabel("Preferenza dadi").selectOption("physical");
            await phone.getByLabel("Classe").selectOption("Mago");
          } else await phone.getByLabel("Classe").selectOption("Druido");
          await phone.getByLabel("Inventario / appunti").fill("Appunti " + i);
          await button(phone, "Sono pronto");
          await phone.getByText(/Personaggio pronto!/).waitFor();
          players.push(phone);
          await width(phone);
        }
        await button(p, "Tutti pronti · prepara campagna →");
      } else await button(p, "Continua senza lobby (prova locale)");
      await button(p, "Genera e avvia la partita");
    }
    await p.locator(".world").waitFor();
    await width(p);
    console.log(
      "started",
      browserName,
      remote ? "online" : "local",
      live ? "Pages" : "build",
    );
    if (process.env.PREVIEW)
      await p.screenshot({ path: process.env.PREVIEW + "board.png" });
    if (simple) {
      assert.equal(
        await p.getByText(/Progressione del gruppo · livello/).count(),
        0,
      );
    } else {
      await click(p, "Progressione del gruppo · livello 1");
      await p.getByLabel("Avanzamento", { exact: true }).selectOption("xp");
      await p.getByLabel("PE per personaggio").fill("6500");
      await p.getByLabel("Traguardo raggiunto").fill("Ponte ripristinato");
      await button(p, "Assegna 6500 PE · livello 5");
      await p
        .getByText("Progressione del gruppo · livello 5", { exact: true })
        .waitFor();
      if (!remote) await button(p, "Scheda di turno");
      const sheet = remote ? players[0] : p.locator("dialog");
      await sheet
        .getByText(/5E · LIV. 5/)
        .first()
        .waitFor();
      await sheet.getByLabel("Punto 1").selectOption("2");
      await sheet.getByLabel("Punto 2").selectOption("2");
      await button(sheet, "Conferma aumenti");
      await sheet
        .getByText("Migliora la scheda")
        .waitFor({ state: "detached" });
      await sheet
        .getByText(/Competenza \+3/)
        .first()
        .waitFor();
      if (remote) {
        await players[1]
          .getByText(/Druido · 5E · LIV. 5/)
          .first()
          .waitFor();
        await p
          .getByText(/Luna migliora le caratteristiche/)
          .first()
          .waitFor();
        await players[0].reload();
        await players[0]
          .getByText(/5E · LIV. 5/)
          .first()
          .waitFor();
        assert.equal(
          await players[0].getByText("Migliora la scheda").count(),
          0,
        );
      } else await button(p, "Torna alla mappa");
      console.log("PASS level 5 and personal ability increase");
    }
    await p.locator(".land").nth(1).click();
    await button(p, "Sposta il gruppo");
    await p
      .locator(".land.here")
      .filter({ hasText: "Mercato coperto" })
      .waitFor();
    await button(p, "Mappa locale");
    await p.locator(".tile:enabled").first().click();
    await p.locator(".tile.occupied").first().waitFor();
    await button(p, "Regione");
    if (simple) {
      if (!remote) await button(p, "Scheda di turno");
      const actor = remote ? players[0] : p.locator("dialog");
      if (remote) await actor.reload();
      await actor
        .getByLabel("Azione del personaggio")
        .fill("Cerco tracce sul molo");
      await button(actor, "Invia al tavolo");
      await p
        .locator("aside")
        .getByText(/Luna vuole: Cerco tracce sul molo/)
        .first()
        .waitFor();
      if (!remote) await button(p, "Torna alla mappa");
    }
    await p.getByText("Richiedi una prova", { exact: true }).click();
    await p.getByLabel("Motivo", { exact: true }).fill("Seguire le tracce");
    await p.getByLabel("Modalità della prova").selectOption("vantaggio");
    await button(p, "Invia prova");
    await p.getByText(/Prova in attesa/).waitFor();
    if (remote) {
      const [a, b] = players;
      await a.getByText(/Prova richiesta/).waitFor();
      assert.ok(!(await a.content()).includes("Appunti 1"));
      await a.locator("input[name=face]").nth(0).fill("3");
      await a.locator("input[name=face]").nth(1).fill("19");
      await button(a, "Registra risultato");
      await a
        .locator("output")
        .getByText(/Successo/)
        .waitFor();
      await b
        .getByText(/CD 12 superata/)
        .first()
        .waitFor();
      await a.reload();
      await a
        .getByText(/CD 12 superata/)
        .first()
        .waitFor();
    } else {
      await button(p, "Scheda di turno");
      await button(p, "Lancia dado");
      await p.locator("dialog output").waitFor();
      await button(p, "Torna alla mappa");
    }
    await button(p, "Prossimo turno");
    if (simple) {
      await p.getByText("TURNO 2", { exact: true }).waitFor();
      await button(p, "Metti in pausa");
      await p.getByText("SESSIONE IN PAUSA", { exact: true }).waitFor();
      await p.reload();
      await button(p, "Riprendi la partita");
      await p.getByText("TURNO 2", { exact: true }).waitFor();
      await button(p, "Concludi sessione");
      await p.getByText("RIEPILOGO", { exact: true }).waitFor();
      assert.deepEqual(errors, []);
      console.log(
        "PASS simplified action, travel, roll, turn, pause, reload, resume and summary",
      );
      return;
    }
    await p.getByText("Combattimento e riposo", { exact: true }).click();
    await p.locator("select[name=enemies]").selectOption("2");
    await p.getByLabel("Personalizza gli avversari").check();
    await p.locator(".encounter summary").first().click();
    await p.getByLabel("Applica profilo").first().selectOption("Campione");
    await p.getByLabel("Nome dell’avversario 1").fill("Capitano del guado");
    await p.getByLabel("Punti ferita", { exact: true }).first().fill("73");
    await p.getByLabel("Tira l’iniziativa dalle schede").check();
    await width(p);
    await button(p, "Avvia incontro");
    await p
      .locator(".initiative")
      .filter({ hasText: "Capitano del guado" })
      .waitFor();
    if (remote) {
      await players[0].getByLabel("Iniziativa · d20").fill("17");
      await button(players[0], "Registra iniziativa");
      await button(players[1], "Tira iniziativa");
    } else {
      await button(p, "Scheda di turno");
      await button(p, "Tira iniziativa");
      await p
        .locator("dialog")
        .getByText(/Iniziativa · tocca a/)
        .waitFor();
      await button(p, "Torna alla mappa");
      await p
        .locator("aside")
        .getByText(/Tiri in attesa · 1/)
        .waitFor();
      await button(p, "Completa i tiri mancanti");
    }
    await p.getByText(/Round 1/).waitFor();
    await p
      .locator(".initiative")
      .getByText(/73\/73/)
      .waitFor();
    const current = await p
      .locator(".initiative [aria-current] strong")
      .innerText();
    await button(p, "Gestisci PF in battaglia");
    await p.getByLabel(/Capitano del guado · 73/).check();
    await p.getByLabel(/Esploratrice 2 · 17/).check();
    await p.getByLabel("Valore PF").fill("9");
    await p.getByLabel("Motivo intervento").fill("Caduta di massi");
    await p.getByText(/73 → 64 PF/).waitFor();
    await width(p);
    await button(p, "Applica ai bersagli");
    await p
      .locator(".initiative")
      .getByText(/64\/73/)
      .waitFor();
    await p.locator(".initiative").getByText(/8\/17/).waitFor();
    assert.equal(
      await p.locator(".initiative [aria-current] strong").innerText(),
      current,
    );
    console.log("PASS multi-target damage retains initiative");
    console.log("PASS custom enemies, individual initiative and turn order");
    await button(p, "Salva e chiudi incontro");
    await p.getByText("SESSIONE IN PAUSA").waitFor({ timeout: 50000 });
    // Polling can display the committed pause while the retry is still in flight.
    // Wait until the host command settles before inspecting both requests.
    await p
      .getByRole("button", {
        name: "Riprendi la partita",
        exact: true,
        disabled: false,
      })
      .waitFor({ timeout: 50000 });
    if (dropAck) {
      assert.ok(lostId);
      assert.deepEqual(acknowledgements, [lostId, lostId]);
      await p
        .getByText(/INCONTRO 2/)
        .first()
        .waitFor();
      console.log("PASS lost acknowledgement: single checkpoint");
    }
    await p.reload();
    if (remote && process.env.TRANSFER === "1") {
      await click(p, "Accesso su un altro tablet");
      const [download] = await Promise.all([
        p.waitForEvent("download"),
        button(p, "Scarica accesso master"),
      ]);
      const chunks = [];
      for await (const chunk of await download.createReadStream())
        chunks.push(chunk);
      await download.delete();
      await p.context().close();
      p = await page(1024, 768);
      await p.goto(base);
      await click(p, "Riprendi da un altro tablet");
      await p.getByLabel("File di accesso del master").setInputFiles({
        name: "test.json",
        mimeType: "application/json",
        buffer: Buffer.concat(chunks),
      });
      await p.getByText("SESSIONE IN PAUSA").waitFor();
      await p
        .getByText(/INCONTRO 2/)
        .first()
        .waitFor();
      console.log("PASS host transfer to a clean profile");
    }
    await button(p, "Riprendi la partita");
    await p.getByText(/Round 1/).waitFor();
    await p
      .getByText("Progressione del gruppo · livello 5", { exact: true })
      .waitFor();
    await p
      .locator(".initiative")
      .getByText(/64\/73/)
      .waitFor();
    await button(p, "Termina incontro");
    if (!remote) {
      const rest = p.getByRole("button", { name: "Riposo lungo", exact: true });
      if (!(await rest.isVisible()))
        await p.getByText("Combattimento e riposo", { exact: true }).click();
      await rest.click();
      await p.getByText(/Prossimo riposo lungo da Giorno 2/).waitFor();
      assert.equal(await rest.isDisabled(), true);
      await p
        .locator("summary")
        .filter({ hasText: "Tempo di gioco · Giorno 1 · 16:00" })
        .click();
      await p.getByLabel("Ore di gioco").fill("16");
      await p.getByLabel("Evento trascorso").fill("Viaggio");
      await button(p, "Avanza nel tempo");
      await p
        .getByText("Tempo di gioco · Giorno 2 · 08:00", { exact: true })
        .waitFor();
      assert.equal(await rest.isDisabled(), false);
      console.log("PASS game clock and rest interval");
    }
    await button(p, "Metti in pausa");
    await button(p, "Nuova partita");
    await p.getByRole("button", { name: /Il faro delle nebbie/ }).click();
    await button(p, "Riprendi la partita");
    await p.setViewportSize({ width: 768, height: 1024 });
    await width(p);
    await p.setViewportSize({ width: 390, height: 844 });
    await width(p);
    await button(p, "Concludi campagna");
    await p.getByText("RIEPILOGO", { exact: true }).waitFor();
    await button(p, "Nuova campagna");
    await button(p, "Apri lobby →");
    await width(p);
    if (!remote) {
      const tablet = await page(1024, 768);
      await tablet.goto(base);
      await click(tablet, "D&D 5e");
      await tablet.getByLabel("Numero di giocatori").selectOption("1");
      await button(tablet, "Apri lobby →");
      await button(tablet, "Prova locale");
      const monk = await tablet.context().newPage();
      pages.push(monk);
      monk.on("pageerror", (e) => errors.push(e.message));
      await monk.setViewportSize({ width: 360, height: 800 });
      await monk.goto(await tablet.getByLabel("Link di invito").inputValue());
      await monk.getByLabel("Nome del personaggio").fill("Riva");
      await monk.getByLabel("Classe").selectOption("Monaco");
      await monk.getByLabel("Preferenza dadi").selectOption("physical");
      await monk.getByLabel("SAG", { exact: true }).selectOption("15");
      await button(monk, "Sono pronto");
      await button(tablet, "Tutti pronti · prepara campagna →");
      await button(tablet, "Genera e avvia la partita");
      const weapon = monk.locator("select[name=weapon]");
      await monk.getByLabel("Oggetto da aggiungere").selectOption("shortbow");
      await button(monk, "Aggiungi allo zaino");
      await monk.getByLabel("Oggetto da aggiungere").selectOption("arrows");
      await button(monk, "Aggiungi allo zaino");
      await monk.getByLabel("Quantità · Frecce").fill("20");
      await monk.getByText(/Peso · 3 /).waitFor();
      await weapon.selectOption("shortbow");
      await monk.getByText(/CA 15 · Attacco .*Danni 1d6/).waitFor();
      await weapon.selectOption("unarmed");
      await monk.getByText(/CA 15 · Attacco .*Danni 1d4/).waitFor();
      await button(monk, "Salva modifiche");
      await monk.getByText("Scheda aggiornata").waitFor();
      await monk.reload();
      await monk.getByText(/CA 15 · Attacco .*Danni 1d4/).waitFor();
      assert.equal(await weapon.inputValue(), "unarmed");
      assert.equal(
        await monk.getByLabel("Quantità · Frecce").inputValue(),
        "20",
      );
      console.log("PASS inventory weight and saved ammunition");
      await width(monk);
      await click(tablet, "Progressione del gruppo · livello 1");
      await tablet.getByLabel("Traguardo raggiunto").fill("La torre");
      await button(tablet, "Assegna 300 PE · livello 2");
      await tablet
        .getByText("Progressione del gruppo · livello 2", { exact: true })
        .waitFor();
      await click(tablet, "Combattimento e riposo");
      await tablet.getByLabel("Tira l’iniziativa dalle schede").check();
      await button(tablet, "Avvia incontro");
      await monk.getByLabel("Iniziativa · d20").fill("20");
      await button(monk, "Registra iniziativa");
      await monk.locator('select[name="technique"]').selectOption("flurry");
      await monk.getByLabel("Attacco · d20").fill("1");
      await button(monk, "Attacca");
      await monk.getByText(/Raffica di colpi · 2 colpi disponibili/).waitFor();
      await monk.reload();
      await monk
        .locator("summary")
        .filter({ hasText: "Punti ki · 1/2" })
        .waitFor();
      await monk.getByLabel("Attacco · d20").fill("20");
      await monk.getByLabel("Dado 1 · d4").fill("1");
      await monk.getByLabel("Dado 2 · d4").fill("2");
      await button(monk, "Attacca");
      await monk.getByText(/Raffica di colpi · 1 colpo disponibile/).waitFor();
      await monk
        .locator("output")
        .filter({ hasText: "5 danni (1 + 2 + 2)" })
        .waitFor();
      await monk
        .locator(".initiative-roll")
        .filter({ hasText: "d20 20 + 2 = 22" })
        .waitFor();
      await width(monk);
      await button(monk, "Rinuncia ai colpi rimasti");
      await tablet
        .getByRole("button", { name: "Attacco nemico", exact: true })
        .waitFor();
      console.log(
        "PASS flurry, ki, resumed physical critical and early end of turn",
      );
      await tablet.context().close();
      console.log("PASS monk defense, unarmed die and saved phone loadout");

      const master = await page(1024, 768);
      await master.addInitScript(() => {
        Math.random = () => 0.5;
      });
      await master.goto(base);
      await click(master, "D&D 5e");
      await master.getByLabel("Numero di giocatori").selectOption("1");
      await button(master, "Apri lobby →");
      await button(master, "Prova locale");
      const mage = await master.context().newPage();
      pages.push(mage);
      mage.on("pageerror", (e) => errors.push(e.message));
      await mage.setViewportSize({ width: 360, height: 800 });
      await mage.goto(await master.getByLabel("Link di invito").inputValue());
      await mage.getByLabel("Nome del personaggio").fill("Nora");
      await mage.getByLabel("Classe").selectOption("Mago");
      await mage.getByLabel("Preferenza dadi").selectOption("physical");
      await button(mage, "Sono pronto");
      await button(master, "Tutti pronti · prepara campagna →");
      await button(master, "Genera e avvia la partita");
      await click(master, "Combattimento e riposo");
      await master.locator("select[name=enemies]").selectOption("2");
      await button(master, "Avvia incontro");
      await mage
        .locator("summary")
        .filter({ hasText: "Magie di gruppo" })
        .click();
      await mage.locator("input[name=victim]").nth(0).check();
      await mage.locator("input[name=victim]").nth(1).check();
      for (const field of await mage.locator("input[name=groupDie]").all())
        await field.fill("6");
      await width(mage);
      await button(mage, "Lancia magia di gruppo");
      await mage
        .locator("output")
        .filter({ hasText: "Mani brucianti" })
        .waitFor();
      await master
        .locator('[aria-label="Ordine di iniziativa"]')
        .getByText(/Vittoria/)
        .waitFor();
      await mage.reload();
      await mage.getByText(/Dardo incantato · 1\/2 slot/).waitFor();
      console.log(
        "PASS physical area spell, two opponents, one slot after reload",
      );
      await button(master, "Termina incontro");
      await click(master, "Combattimento e riposo");
      await master.locator("select[name=enemies]").selectOption("1");
      await button(master, "Avvia incontro");
      await mage.getByText(/Round 1 · Turno di Nora/).waitFor();
      await mage
        .locator("summary")
        .filter({ hasText: "Altri incantesimi" })
        .click();
      await mage.getByLabel("Nome incantesimo").fill("Luce guida");
      await mage.getByLabel("Round di concentrazione").fill("10");
      await button(mage, "Consuma slot e annota");
      await master.getByText(/Round 1 · Turno di Predone/).waitFor();
      await button(master, "Gestisci PF in battaglia");
      await master.getByRole("checkbox", { name: /Nora · [0-9]/ }).check();
      await master.getByLabel("Valore PF").fill("1");
      await master.getByLabel("Motivo intervento").fill("Schegge");
      await button(master, "Applica ai bersagli");
      await master.getByText(/Concentrazione in attesa/).waitFor();
      await mage.reload();
      await mage.getByLabel("Concentrazione · d20").fill("20");
      await button(mage, "Tira per mantenere la concentrazione");
      await mage
        .locator("output")
        .filter({ hasText: "concentrazione mantenuta" })
        .waitFor();
      await button(mage, "Interrompi concentrazione");
      await master
        .getByText(/concentrazione interrotta/)
        .first()
        .waitFor();
      console.log(
        "PASS concentration on phone across reload outside active turn",
      );
      await master.context().close();
      const rescue = await page(1024, 768);
      await rescue.addInitScript(() => {
        Math.random = () => 0.5;
      });
      await rescue.goto(base);
      await click(rescue, "D&D 5e");
      await click(rescue, "Fisici");
      await rescue.getByLabel("Numero di giocatori").selectOption("1");
      await button(rescue, "Apri lobby →");
      await button(rescue, "Continua senza lobby (prova locale)");
      await button(rescue, "Genera e avvia la partita");
      await button(rescue, "Scheda di turno");
      await rescue
        .getByLabel("Oggetto da aggiungere")
        .selectOption("greatsword");
      await button(rescue, "Aggiungi allo zaino");
      await rescue
        .locator("dialog select[name=weapon]")
        .selectOption("greatsword");
      assert.equal(
        await rescue.locator("dialog input[name=shield]").isDisabled(),
        true,
      );
      await button(rescue, "Salva modifiche");
      await rescue.getByText("Scheda aggiornata").waitFor();
      await button(rescue, "Torna alla mappa");
      await click(rescue, "Combattimento e riposo");
      await rescue.getByLabel("PF attuali").fill("1");
      await rescue.getByLabel("Motivo rettifica").fill("Prova di recupero");
      await button(rescue, "Correggi PF");
      await rescue
        .getByText(/Rettifica · .* · 1 PF/)
        .first()
        .waitFor();
      await rescue.getByLabel(/Griglia tattica · movimento/).check();
      await button(rescue, "Avvia incontro");
      await button(rescue, "Scheda di turno");
      const attackButton = rescue.getByRole("button", {
        name: "Attacca",
        exact: true,
      });
      assert.ok(await attackButton.isDisabled());
      await button(rescue, "Muovi in G4 · 5");
      await rescue
        .locator("dialog")
        .getByText(/Movimento rimasto 1\/6/)
        .waitFor();
      assert.ok(await attackButton.isEnabled());
      console.log("PASS tactical movement and melee range");
      await rescue.getByLabel("Attacco · d20").fill("1");
      await button(rescue, "Attacca");
      await rescue.locator("dialog output").waitFor();
      await button(rescue, "Torna alla mappa");
      await button(rescue, "Attacco nemico");
      await rescue
        .getByText(/salvezze 0\/3/)
        .first()
        .waitFor();
      await rescue.reload();
      await button(rescue, "Scheda di turno");
      await rescue.locator("dialog input[name=face]").fill("20");
      await button(rescue, "Salvezza contro morte");
      await rescue
        .locator("dialog output")
        .filter({ hasText: "riprende conoscenza" })
        .waitFor();
      await rescue
        .locator("dialog summary")
        .filter({ hasText: "Recuperare energie" })
        .click();
      await rescue.getByLabel("Recupero · d10").fill("4");
      await button(rescue, "Recupera PF");
      await rescue
        .locator("dialog summary")
        .filter({ hasText: "Recuperare energie · 0/1" })
        .waitFor();
      await rescue.getByLabel("Attacco · d20").fill("20");
      const dice = rescue
        .locator("dialog form")
        .filter({ hasText: "Attacca" })
        .locator("input[name=face]");
      assert.equal(await dice.count(), 5);
      for (let i = 1; i <= 4; i++) await dice.nth(i).fill("1");
      await button(rescue, "Attacca");
      await rescue
        .locator("dialog output")
        .filter({ hasText: "critico" })
        .waitFor();
      console.log("PASS equipped greatsword and four physical damage dice");
      await rescue.close();
      console.log("PASS physical death save and resumption");
    }
    // Exercise the UI contract, without sending any code to an external provider.
    if (!remote && !live) {
      const fixture = await page(1024, 768);
      const testCode = "synthetic-form-value-for-the-test-only";
      const calls = [];
      await fixture.addInitScript(() => {
        window.voices = [];
        Object.defineProperty(window, "SpeechSynthesisUtterance", {
          configurable: true,
          value: class {
            constructor(text) {
              this.text = text;
            }
          },
        });
        Object.defineProperty(window, "speechSynthesis", {
          configurable: true,
          value: {
            speak(u) {
              window.voices.push([u.lang, u.rate, u.text]);
              u.onstart?.();
            },
            cancel() {
              window.voices.push("cancel");
            },
            pause() {
              window.voices.push("pause");
            },
            resume() {
              window.voices.push("resume");
            },
          },
        });
      });
      const opaque = "v1." + "a".repeat(60);
      await fixture.route(
        "https://**.supabase.co/functions/v1/dd-campaign",
        async (route) => {
          const body = route.request().postDataJSON();
          calls.push(body);
          const json =
            body.op === "narrate"
              ? {
                  narration: "Il custode vi consegna una chiave.",
                  check: null,
                  effect: { kind: "item", value: "Chiave di quarzo" },
                  memory: "v1." + "b".repeat(60),
                }
              : {
                  title: "Costa del sale",
                  goal: "Salvare la città",
                  opening: "Incontrate il custode.",
                  memory: opaque,
                  zones: ["Casa della custode", "Faro", "Bosco"].map((name, i) => ({
                    name,
                    description: name,
                    parent: i - 1,
                  })),
                };
          await route.fulfill({
            json,
            headers: { "access-control-allow-origin": new URL(base).origin },
          });
        },
      );
      await fixture.goto(base);
      await click(fixture, "Prova audio e telefoni");
      await fixture
        .getByText(/archivio e sincronizzazione disponibili/)
        .waitFor();
      const testImage = await fixture
        .getByRole("img", { name: "QR di prova senza invito" })
        .screenshot();
      const png = require("pngjs").PNG.sync.read(testImage);
      const decoded = require("jsqr")(
        new Uint8ClampedArray(png.data),
        png.width,
        png.height,
      );
      assert.equal(decoded.data, base + "#prova-telefono");
      const phoneTest = await page(360, 780);
      await phoneTest.goto(decoded.data);
      await button(phoneTest, "Prova il tocco");
      await phoneTest.getByText("Tocco ricevuto").waitFor();
      assert.equal(await phoneTest.evaluate(() => localStorage.length), 0);
      await width(phoneTest);
      await phoneTest.close();
      await button(fixture, "Prova la voce");
      await button(fixture, "Sospendi voce");
      await button(fixture, "Riprendi voce");
      await button(fixture, "Ferma");
      await click(fixture, "Prova audio e telefoni");
      await fixture.evaluate(() => (window.voices = []));
      await click(fixture, "Voce e testo");
      await button(fixture, "Apri lobby →");
      await button(fixture, "Continua senza lobby (prova locale)");
      await click(fixture, "Dungeon Master AI");
      await fixture.getByLabel("Codice privato AI").fill(testCode);
      await button(fixture, "Genera e avvia la partita");
      await fixture.setViewportSize({ width: 360, height: 780 });
      await button(fixture, "Schermo intero");
      await button(fixture, "Mappa locale");
      const art = fixture.locator(".tile .local-terrain");
      assert.equal(await art.count(), 9);
      assert.equal(await fixture.locator(".tile.unexplored .local-terrain").count(), 0);
      assert.match(await art.first().evaluate((el) => el.style.backgroundImage), /interior-/);
      assert.notEqual(
        await art.nth(0).evaluate((el) => el.style.backgroundPosition),
        await art.nth(1).evaluate((el) => el.style.backgroundPosition),
      );
      await button(fixture, "Vista master");
      assert.equal(await art.count(), 63);
      await button(fixture, "Nascondi zone");
      assert.equal(await art.count(), 9);
      const readArt = () => art.first().evaluate((el) => ({
        position: el.style.backgroundPosition,
        size: el.style.backgroundSize,
        rotation: el.style.transform,
      }));
      const initialArt = await readArt();
      const occupied = fixture.locator(".tile.occupied");
      const initialCoord = await occupied.getAttribute("aria-label");
      assert.equal(initialArt.rotation, "rotate(0deg)");
      for (const [rotation, x, y, size] of [
        [90, 100 / 3, 62.5, "700% 900%"],
        [180, 62.5, 200 / 3, "900% 700%"],
        [270, 200 / 3, 37.5, "700% 900%"],
      ]) {
        await button(fixture, "Ruota illustrazione");
        const rotated = await readArt();
        assert.equal(rotated.rotation, `rotate(${rotation}deg)`);
        assert.equal(rotated.size, size);
        const [actualX, actualY] = rotated.position.split(" ").map(parseFloat);
        assert.ok(Math.abs(actualX - x) < 0.001 && Math.abs(actualY - y) < 0.001);
        assert.equal(await occupied.getAttribute("aria-label"), initialCoord);
        assert.equal(await fixture.locator(".tile.unexplored .local-terrain").count(), 0);
      }
      await button(fixture, "Regione");
      assert.equal(await fixture.getByRole("button", { name: "Ruota illustrazione" }).count(), 0);
      await button(fixture, "Mappa locale");
      assert.equal((await readArt()).rotation, "rotate(270deg)");
      await button(fixture, "Ruota illustrazione");
      assert.deepEqual(await readArt(), initialArt);
      await button(fixture, "Ingrandisci");
      await fixture.locator(".tile.occupied").waitFor();
      assert.equal(await fixture.locator(".tile.occupied").evaluate((cell) => {
        const bounds = cell.getBoundingClientRect();
        const view = cell.closest(".viewport").getBoundingClientRect();
        return bounds.left >= view.left && bounds.right <= view.right &&
          bounds.top >= view.top && bounds.bottom <= view.bottom;
      }), true);
      await button(fixture, "120%");
      await button(fixture, "Apri chat");
      const draft = fixture.getByLabel("Azione o domanda");
      await draft.fill("Bozza da conservare");
      await width(fixture);
      await draft.press("Escape");
      await draft.waitFor({ state: "hidden" });
      await button(fixture, "Apri chat");
      assert.equal(await draft.inputValue(), "Bozza da conservare");
      await button(fixture, "Chiudi chat");
      await button(fixture, "Esci da schermo intero");
      await fixture.setViewportSize({ width: 1024, height: 768 });
      await button(fixture, "Regione");
      console.log("PASS fullscreen map, fog, and collapsible DM draft");
      await fixture
        .locator("summary")
        .filter({ hasText: "Voce del master" })
        .click();
      await button(fixture, "Ascolta prologo");
      await button(fixture, "Sospendi voce");
      await button(fixture, "Riprendi voce");
      await fixture.getByRole("slider").press("ArrowRight");
      await button(fixture, "Ripeti");
      await button(fixture, "Ferma");
      const events = await fixture.evaluate(() => window.voices);
      assert.ok(events.includes("pause") && events.includes("resume"));
      assert.deepEqual(events.filter(Array.isArray), [
        ["it-IT", 1, "Incontrate il custode."],
        ["it-IT", 1.1, "Incontrate il custode."],
      ]);
      await fixture
        .locator("summary")
        .filter({ hasText: "Dungeon Master AI" })
        .click();
      await fixture
        .getByLabel("Azione o domanda")
        .fill("Chiedo aiuto al custode.");
      await button(fixture, "Chiedi al Dungeon Master");
      await button(fixture, "Conferma e condividi");
      await fixture
        .getByText("DM · Il custode vi consegna una chiave.")
        .first()
        .waitFor();
      assert.equal(calls.length, 2);
      assert.equal(calls[1].memory, opaque);
      assert.equal(JSON.parse(calls[1].context.state).remainingMinutes, 180);
      await button(fixture, "Scheda di turno");
      await fixture.locator("dialog textarea[name=inventory]").waitFor();
      assert.equal(
        await fixture.locator("dialog textarea[name=inventory]").inputValue(),
        "Chiave di quarzo",
      );
      assert.ok(
        !(await fixture.evaluate(
          (code) => JSON.stringify(localStorage).includes(code),
          testCode,
        )),
      );
      await fixture.reload();
      await fixture
        .locator("summary")
        .filter({ hasText: "Dungeon Master AI" })
        .click();
      assert.equal(
        await fixture.getByLabel("Codice privato AI").inputValue(),
        "",
      );
      await fixture.locator(".land").getByText("Via 1", { exact: true }).click();
      await button(fixture, "Sposta il gruppo");
      await fixture.locator(".land").getByText("Via 2", { exact: true }).click();
      await button(fixture, "Sposta il gruppo");
      await button(fixture, "Mappa locale");
      const forestArt = fixture.locator(".tile .local-terrain");
      assert.equal(await forestArt.count(), 9);
      const forestImage = await forestArt.first().evaluate(async (el) => {
        const image = new Image();
        image.src = el.style.backgroundImage.slice(5, -2);
        await image.decode();
        return { url: image.src, width: image.naturalWidth };
      });
      assert.match(forestImage.url, /forest-/);
      assert.ok(forestImage.width >= 558);
      await fixture.close();
      console.log("PASS forest art, voice, and DM UI with fixtures");
    }
    assert.deepEqual(errors, []);
    console.log("PASS", browserName);
  } catch (e) {
    for (const page of pages)
      if (!page.isClosed())
        console.error((await page.locator("body").innerText()).slice(0, 800));
    console.error(errors);
    throw e;
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e.message.slice(0, 650));
  process.exitCode = 1;
});
