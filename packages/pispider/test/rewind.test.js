import assert from "node:assert/strict";
import test from "node:test";
import { performRewind } from "../src/rewind.js";

function userEntry(id, text) {
  return { type: "message", id, message: { role: "user", content: text }, timestamp: id };
}

function createCtx(branch) {
  const forks = [];
  const notices = [];
  return {
    forks,
    notices,
    async waitForIdle() {},
    sessionManager: { getBranch: () => branch },
    ui: {
      notify(message, level) {
        notices.push({ message, level });
      },
    },
    async fork(id, options) {
      forks.push({ id, options });
    },
  };
}

test("round rewind with a single user turn fails instead of silently rewinding the latest", async () => {
  const ctx = createCtx([userEntry("u1", "only")]);
  await assert.rejects(() => performRewind("round", ctx), /No earlier user turn/);
  assert.equal(ctx.forks.length, 0);
});

test("round rewind forks before the earlier of two user turns", async () => {
  const ctx = createCtx([userEntry("u1", "first"), userEntry("u2", "second")]);
  await performRewind("round", ctx);
  assert.deepEqual(ctx.forks, [{ id: "u1", options: { position: "before" } }]);
});

test("once rewind forks before the latest user turn", async () => {
  const ctx = createCtx([userEntry("u1", "first"), userEntry("u2", "second")]);
  await performRewind("once", ctx);
  assert.deepEqual(ctx.forks, [{ id: "u2", options: { position: "before" } }]);
});

test("rewind with no user message fails", async () => {
  const ctx = createCtx([
    { type: "message", id: "a1", message: { role: "assistant", content: "hi" } },
  ]);
  await assert.rejects(() => performRewind("once", ctx), /No user message/);
});

test("rewind rejects an unknown mode", async () => {
  const ctx = createCtx([userEntry("u1", "x")]);
  await assert.rejects(() => performRewind("bogus", ctx), /once or round/);
});