import assert from "node:assert/strict";
import test from "node:test";

import {
  PERMISSION_MODES,
  normalizePermissionMode,
  permissionRuntimeArgs,
} from "../permission-tools.cjs";

test("normalizePermissionMode accepts the three presets and falls back to full", () => {
  assert.deepEqual(PERMISSION_MODES, ["full", "readonly", "none"]);
  assert.equal(normalizePermissionMode("full"), "full");
  assert.equal(normalizePermissionMode("readonly"), "readonly");
  assert.equal(normalizePermissionMode("none"), "none");
  assert.equal(normalizePermissionMode("also"), "full");
  assert.equal(normalizePermissionMode(undefined), "full");
});

test("legacy custom sessions normalize to readonly", () => {
  assert.equal(normalizePermissionMode("custom"), "readonly");
  assert.deepEqual(permissionRuntimeArgs("custom"), permissionRuntimeArgs("readonly"));
});

test("preset permission modes produce their runtime flags", () => {
  assert.deepEqual(permissionRuntimeArgs("readonly"), [
    "--tools",
    "read,grep,find,ls",
    "--exclude-tools",
    "mcp__*",
  ]);
  assert.deepEqual(permissionRuntimeArgs("none"), ["--no-tools"]);
  assert.deepEqual(permissionRuntimeArgs("full"), []);
});
