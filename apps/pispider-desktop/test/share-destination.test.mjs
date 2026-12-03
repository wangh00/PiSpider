import assert from "node:assert/strict";
import fs from "node:fs/promises";
import test from "node:test";

import {
  DEFAULT_SHARE_DESTINATION,
  SHARE_DESTINATIONS,
  assertShareDestination,
  normalizeShareDestination,
  sharePlanForDestination,
} from "../share-destination.cjs";

test("normalizeShareDestination falls back to auto for missing or invalid values", () => {
  assert.equal(normalizeShareDestination(undefined), DEFAULT_SHARE_DESTINATION);
  assert.equal(normalizeShareDestination(""), DEFAULT_SHARE_DESTINATION);
  assert.equal(normalizeShareDestination("gist"), "gist");
  assert.equal(normalizeShareDestination("radius"), "radius");
  assert.deepEqual(SHARE_DESTINATIONS, ["auto", "gist", "radius"]);
});

test("assertShareDestination rejects values outside the Pi schema", () => {
  assert.equal(assertShareDestination("auto"), "auto");
  assert.equal(assertShareDestination("gist"), "gist");
  assert.equal(assertShareDestination("radius"), "radius");
  assert.throws(() => assertShareDestination("public"), /分享目的地无效/u);
  assert.throws(() => assertShareDestination(undefined), /分享目的地无效/u);
});

test("auto and gist both resolve to the private Gist transport", () => {
  assert.deepEqual(sharePlanForDestination("auto"), {
    ok: true,
    destination: "auto",
    transport: "gist",
    error: "",
  });
  assert.deepEqual(sharePlanForDestination("gist"), {
    ok: true,
    destination: "gist",
    transport: "gist",
    error: "",
  });
});

test("radius never falls back to Gist", () => {
  const plan = sharePlanForDestination("radius");
  assert.equal(plan.ok, false);
  assert.equal(plan.destination, "radius");
  assert.equal(plan.transport, null);
  assert.match(plan.error, /暂未接入 Radius/u);
});

test("desktop package files include the share destination helper", async () => {
  const packageJson = JSON.parse(await fs.readFile(new URL("../package.json", import.meta.url), "utf8"));
  assert.ok(packageJson.files.includes("share-destination.cjs"));
  const builder = await fs.readFile(new URL("../electron-builder.yml", import.meta.url), "utf8");
  assert.match(builder, /^\s+- share-destination\.cjs$/mu);
});
