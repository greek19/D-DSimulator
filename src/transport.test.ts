import { test } from "node:test";
import assert from "node:assert/strict";
import { RemoteLobby, watchRoom } from "./lobbyTransport.ts";
import { createAccess } from "./lobby.ts";

const room = new RemoteLobby("https://test.invalid", "fixture");
test("retry an interrupted save with the same id, revision and payload", async (t) => {
  const h = createAccess(2, "remote"),
    bodies: string[] = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (_: string, options: RequestInit) => {
      bodies.push(String(options.body));
      if (bodies.length === 1)
        throw new DOMException("Fetch is aborted", "AbortError");
      return Response.json({ revision: 8, paused: true });
    },
  );
  const result = await room.sendHost(h, 7, { type: "checkpoint" });
  assert.equal(result.revision, 8);
  assert.equal(bodies.length, 2);
  assert.equal(bodies[0], bodies[1]);
  assert.match(JSON.parse(bodies[0]).requestId, /^[a-f0-9]{32}$/);
});
test("stale requests, invalid credentials and rate limits must not be retried", async (t) => {
  let requests = 0;
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ error: "Denied" }, { status: [409, 403, 429][requests++] }),
  );
  for (let n = 0; n < 3; n++)
    await assert.rejects(
      room.sendHost(createAccess(2, "remote"), 0, { type: "next" }),
      /Denied/,
    );
  assert.equal(requests, 3);
});
test("gateway retry is bounded and does not repeat lobby creation", async (t) => {
  let count = 0;
  t.mock.method(globalThis, "fetch", async () => {
    count++;
    return Response.json({ error: "Unavailable" }, { status: 503 });
  });
  const h = createAccess(2, "remote");
  await assert.rejects(room.hostGame(h), /Unavailable/);
  assert.equal(count, 2);
  await assert.rejects(room.create(h, ["Ada", "Leo"]), /Unavailable/);
  assert.equal(count, 3);
});
test("an interrupted read waits for polling instead of restarting in the old page", async (t) => {
  let requests = 0;
  t.mock.method(globalThis, "fetch", async () => {
    requests++;
    throw new TypeError("Load request cancelled");
  });
  const h = createAccess(2, "remote");
  await assert.rejects(room.hostGame(h), /Connessione interrotta/);
  assert.equal(requests, 1);
});
test("a hidden document never retransmits during a reload", async (t) => {
  let requests = 0;
  t.mock.method(globalThis, "fetch", async () => {
    requests++;
    if (requests === 1) throw new TypeError("Load request cancelled");
    return Response.json({ error: "Unavailable" }, { status: 502 });
  });
  const h = createAccess(2, "remote");
  const browser = globalThis as { document?: { visibilityState: string } };
  browser.document = { visibilityState: "hidden" };
  try {
    await assert.rejects(
      room.sendHost(h, 7, { type: "checkpoint" }),
      /Connessione interrotta/,
    );
    await assert.rejects(room.hostGame(h), /Unavailable/);
    assert.equal(requests, 2);
  } finally {
    delete browser.document;
  }
});

test("watchRoom synchronizes local tabs immediately and only reads visible rooms", async () => {
  const doc = Object.assign(new EventTarget(), { hidden: true });
  const win = new EventTarget();
  const browser = globalThis as {
    window?: EventTarget;
    document?: EventTarget;
  };
  browser.window = win;
  browser.document = doc;
  let reads = 0;
  const stop = watchRoom({ id: "live", mode: "local" }, async () => {
    reads++;
    return 60_000;
  });
  const event = (key: string) =>
    win.dispatchEvent(Object.assign(new Event("storage"), { key }));
  try {
    assert.equal(reads, 0);
    doc.hidden = false;
    doc.dispatchEvent(new Event("visibilitychange"));
    await Promise.resolve();
    assert.equal(reads, 1);
    event("dd-lobby-other");
    assert.equal(reads, 1);
    event("dd-lobby-live");
    await Promise.resolve();
    assert.equal(reads, 2);
    doc.hidden = true;
    event("dd-lobby-live");
    assert.equal(reads, 2);
    doc.hidden = false;
    win.dispatchEvent(new Event("online"));
    await Promise.resolve();
    assert.equal(reads, 3);
    stop();
    event("dd-lobby-live");
    assert.equal(reads, 3);
  } finally {
    stop();
    delete browser.window;
    delete browser.document;
  }
});
test("watchRoom coalesces network wakeups during an active read and stops at end of game", async () => {
  const doc = Object.assign(new EventTarget(), { hidden: false });
  const win = new EventTarget();
  const browser = globalThis as {
    window?: EventTarget;
    document?: EventTarget;
  };
  browser.window = win;
  browser.document = doc;
  let reads = 0;
  const stop = watchRoom({ id: "live", mode: "remote" }, async () =>
    ++reads === 1 ? 60_000 : undefined,
  );
  try {
    win.dispatchEvent(new Event("online"));
    doc.dispatchEvent(new Event("visibilitychange"));
    assert.equal(reads, 1);
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(reads, 2);
    win.dispatchEvent(new Event("online"));
    assert.equal(reads, 2);
  } finally {
    stop();
    delete browser.window;
    delete browser.document;
  }
});
