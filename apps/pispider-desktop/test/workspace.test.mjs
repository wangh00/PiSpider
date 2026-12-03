/**
 * Workspace identity for the desktop shell. Sessions are grouped by cwd and
 * the default workspace is a real, non-empty selection state.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  sameWorkspace,
  workspaceGroupKey,
  workspaceLabel,
  workspaceSelection,
} = require("../renderer/workspace.js");

const defaultDir = "C:\\Users\\Admin\\.pispider\\workspace";

test("default workspace is distinct from a selected folder", () => {
  assert.equal(workspaceLabel("", defaultDir), "默认空间");
  assert.equal(workspaceLabel(defaultDir, defaultDir), "默认空间");
  assert.equal(workspaceLabel("E:\\mygit\\SpiderBuddy", defaultDir), "SpiderBuddy");
  assert.equal(workspaceLabel("E:/mygit/SpiderBuddy/", defaultDir), "SpiderBuddy");
});

test("workspace selection maps the default folder back to the empty state", () => {
  assert.equal(workspaceSelection("", defaultDir), "");
  assert.equal(workspaceSelection(defaultDir, defaultDir), "");
  assert.equal(workspaceSelection("E:\\mygit\\SpiderBuddy", defaultDir), "E:\\mygit\\SpiderBuddy");
});

test("workspace grouping normalizes separators and casing", () => {
  assert.equal(workspaceGroupKey("", defaultDir), "__default");
  assert.equal(workspaceGroupKey(defaultDir, defaultDir), "__default");
  assert.equal(workspaceGroupKey("E:\\mygit\\SpiderBuddy", defaultDir), "e:/mygit/spiderbuddy");
  assert.equal(workspaceGroupKey("E:/mygit/SpiderBuddy/", defaultDir), "e:/mygit/spiderbuddy");
});

test("sameWorkspace compares only non-empty folders", () => {
  assert.equal(sameWorkspace("E:\\Work\\App", "e:/work/app/"), true);
  assert.equal(sameWorkspace("", ""), false);
  assert.equal(sameWorkspace("E:\\Work\\App", "E:\\Work\\Other"), false);
});
