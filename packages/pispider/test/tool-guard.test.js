import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import {
  ALLOW_ONCE,
  ALLOW_SESSION,
  BLOCK_ACTION,
  inspectDangerousCommand,
  inspectProtectedPath,
  registerToolGuard,
} from "../src/tool-guard.js";

function createGuard({ selectResult = ALLOW_ONCE, hasUI = true, cwd = process.cwd() } = {}) {
  let handler = null;
  const calls = [];
  const runtime = { guardApprovals: new Set() };
  registerToolGuard(
    {
      on(name, value) {
        if (name === "tool_call") handler = value;
      },
    },
    runtime,
  );
  const ctx = {
    hasUI,
    cwd,
    signal: undefined,
    ui: {
      async select(title, options, opts) {
        calls.push({ title, options, opts });
        return typeof selectResult === "function" ? selectResult({ title, options }) : selectResult;
      },
    },
  };
  return { handler, runtime, ctx, calls };
}

test("dangerous command detection covers destructive shell operations", () => {
  assert.equal(inspectDangerousCommand("npm test"), null);
  assert.equal(inspectDangerousCommand("Format-Table -AutoSize"), null);
  assert.equal(inspectDangerousCommand("git status"), null);
  assert.equal(inspectDangerousCommand("rm -rf node_modules").id, "recursive-delete");
  assert.equal(inspectDangerousCommand("git reset --hard HEAD~2").id, "git-reset-hard");
  assert.equal(inspectDangerousCommand("git clean -fdx").id, "git-clean");
  assert.equal(inspectDangerousCommand("git push --force origin main").id, "git-force-push");
  assert.equal(inspectDangerousCommand("Remove-Item -Recurse -Force .\\dist").id, "recursive-delete");
  assert.equal(inspectDangerousCommand("shutdown /s /t 0").id, "system-power");
  assert.equal(inspectDangerousCommand("mkfs.ext4 /dev/sda1").id, "disk-format");
});

test("protected path detection covers secrets, git data, dependencies, and outside paths", () => {
  const cwd = process.cwd();
  assert.equal(inspectProtectedPath("src/app.js", cwd), null);
  assert.equal(inspectProtectedPath(".env", cwd).id, "path:.env");
  assert.equal(inspectProtectedPath(".env.local", cwd).id, "path:.env.local");
  assert.equal(inspectProtectedPath(".env.example", cwd), null);
  assert.equal(inspectProtectedPath("node_modules/pkg/index.js", cwd).id, "path:node_modules");
  assert.equal(inspectProtectedPath("../outside.txt", cwd).id, "path:outside");
  assert.equal(inspectProtectedPath(path.join(cwd, ".git", "config"), cwd).id, "path:.git");
});

test("safe tool calls pass without opening a dialog", async () => {
  const { handler, ctx, calls } = createGuard();
  const result = await handler({ toolName: "bash", input: { command: "npm test" } }, ctx);
  assert.equal(result, undefined);
  assert.equal(calls.length, 0);

  assert.equal(await handler({ toolName: "write", input: { path: "src/app.js" } }, ctx), undefined);
  assert.equal(calls.length, 0);
});

test("dangerous commands require confirmation and honor allow-once", async () => {
  const { handler, ctx, calls } = createGuard({ selectResult: ALLOW_ONCE });
  const controller = new AbortController();
  ctx.signal = controller.signal;
  const result = await handler({ toolName: "powershell", input: { command: "Remove-Item -Recurse -Force .\\dist" } }, ctx);
  assert.equal(result, undefined);
  assert.equal(calls.length, 1);
  assert.match(calls[0].title, /递归删除/);
  assert.deepEqual(calls[0].options, [ALLOW_ONCE, ALLOW_SESSION, BLOCK_ACTION]);
  assert.equal(calls[0].opts.signal, controller.signal);

  await handler({ toolName: "powershell", input: { command: "Remove-Item -Recurse -Force .\\dist" } }, ctx);
  assert.equal(calls.length, 2);
});

test("session approval suppresses repeated prompts for the same command", async () => {
  const { handler, runtime, ctx, calls } = createGuard({ selectResult: ALLOW_SESSION });
  await handler({ toolName: "bash", input: { command: "git reset --hard HEAD~1" } }, ctx);
  assert.equal(calls.length, 1);
  assert.ok(runtime.guardApprovals.has("command:git-reset-hard:git reset --hard HEAD~1"));

  const result = await handler({ toolName: "bash", input: { command: "git reset --hard HEAD~1" } }, ctx);
  assert.equal(result, undefined);
  assert.equal(calls.length, 1);
});

test("session approval for one destructive command does not cover a different target", async () => {
  const { handler, ctx, calls } = createGuard({ selectResult: ALLOW_SESSION });
  await handler({ toolName: "bash", input: { command: "rm -rf build" } }, ctx);
  assert.equal(calls.length, 1);

  // A different target must prompt again instead of riding the earlier approval.
  const result = await handler({ toolName: "bash", input: { command: "rm -rf /" } }, ctx);
  assert.equal(result, undefined);
  assert.equal(calls.length, 2);
});

test("a trailing -WhatIf segment does not shield an earlier real recursive delete", () => {
  assert.equal(
    inspectDangerousCommand("Remove-Item -Recurse C:\\real; Remove-Item -WhatIf C:\\fake").id,
    "recursive-delete",
  );
  assert.equal(inspectDangerousCommand("Remove-Item -Recurse C:\\x -WhatIf"), null);
});

test("recursive delete detection sees through wrappers, paths and script blocks", () => {
  assert.equal(inspectDangerousCommand("/bin/rm -rf /tmp/x").id, "recursive-delete");
  assert.equal(inspectDangerousCommand("command rm -rf build").id, "recursive-delete");
  assert.equal(inspectDangerousCommand("env FOO=bar rm -rf build").id, "recursive-delete");
  assert.equal(inspectDangerousCommand("{ Remove-Item -Recurse C:\\x }").id, "recursive-delete");
  assert.equal(inspectDangerousCommand("command -v rm"), null);
});

test("blocking or cancelling returns a visible block reason", async () => {
  const blocked = createGuard({ selectResult: BLOCK_ACTION });
  const result = await blocked.handler({ toolName: "bash", input: { command: "rm -rf ./dist" } }, blocked.ctx);
  assert.equal(result.block, true);
  assert.match(result.reason, /阻止/);

  const cancelled = createGuard({ selectResult: () => undefined });
  const cancelledResult = await cancelled.handler(
    { toolName: "bash", input: { command: "rm -rf ./dist" } },
    cancelled.ctx,
  );
  assert.equal(cancelledResult.block, true);
  assert.match(cancelledResult.reason, /阻止/);
});

test("protected writes require confirmation and are blocked without UI", async () => {
  const { handler, ctx, calls } = createGuard();
  const result = await handler({ toolName: "write", input: { path: ".env" } }, ctx);
  assert.equal(result, undefined);
  assert.match(calls[0].title, /受保护路径 \.env/);

  const noUi = createGuard({ hasUI: false });
  const blocked = await noUi.handler({ toolName: "edit", input: { path: "node_modules/pkg/index.js" } }, noUi.ctx);
  assert.equal(blocked.block, true);
  assert.match(blocked.reason, /没有可用于确认/);
});

test("session approval for a protected path only covers that exact path", async () => {
  const { handler, runtime, ctx, calls } = createGuard({ selectResult: ALLOW_SESSION });
  await handler({ toolName: "write", input: { path: ".env" } }, ctx);
  assert.equal(calls.length, 1);
  assert.ok(runtime.guardApprovals.has(`path:${path.join(process.cwd(), ".env")}`));

  await handler({ toolName: "write", input: { path: ".env" } }, ctx);
  assert.equal(calls.length, 1);

  await handler({ toolName: "write", input: { path: ".env.local" } }, ctx);
  assert.equal(calls.length, 2);
});
