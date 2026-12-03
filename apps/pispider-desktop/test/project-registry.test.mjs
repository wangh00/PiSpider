/**
 * Project registry validation and merge rules for the desktop sidebar.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const registry = require("../project-registry.cjs");
const platform = "win32";

test("registry keeps absolute projects in order and removes duplicates", () => {
  const list = registry.normalizeProjectList(
    [
      { path: "E:\\Work\\Alpha", label: "Alpha" },
      { path: "E:\\Work\\Alpha\\", label: "Alpha again" },
      { path: "relative\\Beta", label: "Beta" },
      { path: "E:\\Work\\Beta", label: "  Beta\nProject  " },
    ],
    platform,
  );
  assert.deepEqual(list.map((entry) => entry.label), ["Alpha", "Beta Project"]);
  assert.equal(list[1].path, "E:\\Work\\Beta");
});

test("labels fall back to the folder name and are bounded", () => {
  assert.equal(registry.projectLabel("", "E:\\Work\\Alpha"), "Alpha");
  assert.equal(registry.projectLabel("x".repeat(100), "E:\\Work\\Alpha").length, 80);
});

test("removing a project hides it and restoring keeps the label", () => {
  const projects = [
    { path: "E:\\Work\\Alpha", label: "Alpha" },
    { path: "E:\\Work\\Beta", label: "Beta" },
  ];
  const removed = registry.removeProject(projects, [], "E:\\Work\\Alpha", platform);
  assert.deepEqual(removed.projects.map((entry) => entry.label), ["Beta"]);
  assert.deepEqual(removed.hiddenProjects.map((entry) => entry.label), ["Alpha"]);

  const restored = registry.restoreProjects(removed.projects, removed.hiddenProjects, null, platform);
  assert.deepEqual(restored.projects.map((entry) => entry.label), ["Beta", "Alpha"]);
  assert.equal(restored.hiddenProjects.length, 0);
});

test("adding an existing project updates its label and unhides it", () => {
  const result = registry.addProject(
    [{ path: "E:\\Work\\Alpha", label: "Alpha" }],
    [{ path: "E:\\Work\\Beta", label: "Beta" }],
    "E:\\Work\\Beta",
    "Beta Two",
    platform,
  );
  assert.deepEqual(result.projects.map((entry) => entry.label), ["Alpha", "Beta Two"]);
  assert.equal(result.hiddenProjects.length, 0);

  const renamed = registry.addProject(result.projects, result.hiddenProjects, "E:\\Work\\Alpha", "Alpha Two", platform);
  assert.deepEqual(renamed.projects.map((entry) => entry.label), ["Alpha Two", "Beta Two"]);
});

test("restoring a single hidden project keeps other entries hidden", () => {
  const removed = registry.removeProject(
    [
      { path: "E:\\Work\\Alpha", label: "Alpha" },
      { path: "E:\\Work\\Beta", label: "Beta" },
    ],
    [],
    "E:\\Work\\Beta",
    platform,
  );
  const restored = registry.restoreProjects(removed.projects, removed.hiddenProjects, ["E:\\Work\\Beta"], platform);
  assert.deepEqual(restored.projects.map((entry) => entry.label), ["Alpha", "Beta"]);
  assert.equal(restored.restored.length, 1);
  assert.equal(restored.hiddenProjects.length, 0);
});

test("rebinding keeps custom labels and records old paths as aliases", () => {
  const projects = [
    { path: "E:\\Work\\Alpha", label: "Alpha", aliases: ["E:\\Work\\OldAlpha"] },
    { path: "E:\\Work\\Beta", label: "Beta" },
  ];
  const rebound = registry.rebindProject(projects, [], "E:\\Work\\Alpha", "E:\\Work\\Gamma", platform);
  const gamma = rebound.projects.find((entry) => entry.path === "E:\\Work\\Gamma");
  assert.equal(gamma.label, "Gamma");
  assert.deepEqual(gamma.aliases, ["E:\\Work\\Alpha", "E:\\Work\\OldAlpha"]);

  const custom = registry.rebindProject(
    [{ path: "E:\\Work\\Alpha", label: "Alpha 自定义" }],
    [],
    "E:\\Work\\Alpha",
    "E:\\Work\\Gamma",
    platform,
  );
  assert.equal(custom.projects[0].label, "Alpha 自定义");
});

test("rebinding rejects a target that is already in the project tree", () => {
  assert.throws(
    () =>
      registry.rebindProject(
        [
          { path: "E:\\Work\\Alpha", label: "Alpha" },
          { path: "E:\\Work\\Beta", label: "Beta" },
        ],
        [],
        "E:\\Work\\Alpha",
        "E:\\Work\\Beta",
        platform,
      ),
    /已在项目树中/u,
  );
});

test("reordering accepts session-only projects and appends unlisted entries", () => {
  const result = registry.reorderProjects(
    [
      { path: "E:\\Work\\Alpha", label: "Alpha" },
      { path: "E:\\Work\\Beta", label: "Beta" },
      { path: "E:\\Work\\Gamma", label: "Gamma" },
    ],
    ["E:\\Work\\Gamma", "E:\\Work\\Delta", "E:\\Work\\Alpha"],
    platform,
  );
  assert.deepEqual(result.map((entry) => entry.label), ["Gamma", "Delta", "Alpha", "Beta"]);
});

test("pinned projects normalize paths and preserve insertion order", () => {
  const pinned = registry.normalizePinnedProjects(
    ["E:\\Work\\Alpha", { path: "E:\\Work\\Beta\\" }, "E:\\Work\\Alpha", "relative\\Gamma"],
    platform,
  );
  assert.deepEqual(pinned, ["E:\\Work\\Alpha", "E:\\Work\\Beta"]);
});

test("pinProject adds and removes a project without duplicates", () => {
  const pinned = registry.pinProject(["E:\\Work\\Alpha"], "E:\\Work\\Alpha", true, platform);
  assert.deepEqual(pinned, ["E:\\Work\\Alpha"]);

  const added = registry.pinProject(pinned, "E:\\Work\\Beta", true, platform);
  assert.deepEqual(added, ["E:\\Work\\Alpha", "E:\\Work\\Beta"]);

  const removed = registry.pinProject(added, "E:\\Work\\Alpha", false, platform);
  assert.deepEqual(removed, ["E:\\Work\\Beta"]);
});

test("archived projects normalize paths and stay separate from pinned projects", () => {
  const result = registry.normalizeProjectRegistry(
    {
      projects: [{ path: "E:\\Work\\Alpha", label: "Alpha" }],
      pinnedProjects: ["E:\\Work\\Alpha"],
      archivedProjects: ["E:\\Work\\Beta\\", { path: "E:\\Work\\Alpha" }, "relative\\Gamma", "E:\\Work\\Beta"],
    },
    platform,
  );
  assert.deepEqual(result.archivedProjects, ["E:\\Work\\Beta", "E:\\Work\\Alpha"]);
  assert.deepEqual(result.pinnedProjects, ["E:\\Work\\Alpha"]);
});

test("archiveProject adds and removes a project without duplicates", () => {
  const archived = registry.archiveProject(["E:\\Work\\Alpha"], "E:\\Work\\Alpha", true, platform);
  assert.deepEqual(archived, ["E:\\Work\\Alpha"]);

  const added = registry.archiveProject(archived, "E:\\Work\\Beta", true, platform);
  assert.deepEqual(added, ["E:\\Work\\Alpha", "E:\\Work\\Beta"]);

  const removed = registry.archiveProject(added, "E:\\Work\\Alpha", false, platform);
  assert.deepEqual(removed, ["E:\\Work\\Beta"]);
});
