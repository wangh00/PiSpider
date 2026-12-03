import assert from "node:assert/strict";
import test from "node:test";
import { buildNavigateTreeRequest } from "../tree-navigation.cjs";

test("buildNavigateTreeRequest trims the target and omits disabled summarization", () => {
  assert.deepEqual(buildNavigateTreeRequest("  entry-1  "), { targetId: "entry-1" });
  assert.deepEqual(buildNavigateTreeRequest("entry-1", { summarize: false }), { targetId: "entry-1" });
});

test("buildNavigateTreeRequest passes summarize and custom instructions when requested", () => {
  assert.deepEqual(buildNavigateTreeRequest("entry-1", { summarize: true }), {
    targetId: "entry-1",
    summarize: true,
  });
  assert.deepEqual(
    buildNavigateTreeRequest("entry-1", {
      summarize: true,
      customInstructions: "  Focus on the abandoned error handling branch  ",
    }),
    {
      targetId: "entry-1",
      summarize: true,
      customInstructions: "Focus on the abandoned error handling branch",
    },
  );
});
