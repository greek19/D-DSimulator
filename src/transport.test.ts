import { test } from "node:test";
import assert from "node:assert/strict";
import { RemoteLobby } from "./lobbyTransport.ts";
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
