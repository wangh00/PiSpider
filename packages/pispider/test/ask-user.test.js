import assert from "node:assert/strict";
import test from "node:test";
import { CUSTOM_OPTION, normalizeAskUserParams, registerAskUserTool } from "../src/ask-user.js";

function createTool() {
  let definition = null;
  registerAskUserTool({
    registerTool(tool) {
      definition = tool;
    },
  });
  return definition;
}

function createContext({ selectResult = "方案 A", inputResult = "", hasUI = true } = {}) {
  const calls = [];
  const ctx = {
    hasUI,
    mode: "rpc",
    ui: {
      async select(title, options, opts) {
        calls.push({ kind: "select", title, options, opts });
        return typeof selectResult === "function" ? selectResult({ title, options }) : selectResult;
      },
      async input(title, placeholder, opts) {
        calls.push({ kind: "input", title, placeholder, opts });
        return typeof inputResult === "function" ? inputResult({ title, placeholder }) : inputResult;
      },
    },
  };
  return { ctx, calls };
}

test("ask_user registers one question with options", async () => {
  const tool = createTool();
  assert.equal(tool.name, "ask_user");
  assert.equal(tool.executionMode, "sequential");
  assert.deepEqual(tool.parameters.required, ["question", "options"]);
  assert.equal(tool.parameters.properties.options.minItems, 2);
  assert.equal(tool.parameters.properties.options.maxItems, 6);
  assert.ok(tool.promptGuidelines.some((line) => line.includes("materially change")));
});

test("ask_user returns the selected option and passes the abort signal", async () => {
  const tool = createTool();
  const { ctx, calls } = createContext({ selectResult: "方案 B" });
  const controller = new AbortController();
  const response = await tool.execute(
    "call-1",
    { question: "走哪条路径？", options: ["方案 A", "方案 B"] },
    controller.signal,
    null,
    ctx,
  );

  assert.equal(response.isError, undefined);
  assert.match(response.content[0].text, /方案 B/);
  assert.deepEqual(response.details.askUser.answer, "方案 B");
  assert.equal(response.details.askUser.wasCustom, false);
  assert.equal(response.details.askUser.cancelled, false);
  assert.equal(calls[0].kind, "select");
  assert.equal(calls[0].title, "走哪条路径？");
  assert.deepEqual(calls[0].options, ["方案 A", "方案 B", CUSTOM_OPTION]);
  assert.equal(calls[0].opts.signal, controller.signal);
});

test("ask_user can disable the manual option", async () => {
  const tool = createTool();
  const { ctx, calls } = createContext();
  await tool.execute("call-2", { question: "选一个", options: ["A", "B"], allowCustom: false }, null, null, ctx);
  assert.deepEqual(calls[0].options, ["A", "B"]);
});

test("ask_user collects a custom answer", async () => {
  const tool = createTool();
  const { ctx, calls } = createContext({
    selectResult: (request) => request.options.at(-1),
    inputResult: "  走我自己的方案  ",
  });
  const response = await tool.execute("call-3", { question: "选择方向", options: ["A", "B"] }, null, null, ctx);

  assert.equal(calls.length, 2);
  assert.equal(calls[1].kind, "input");
  assert.equal(calls[1].placeholder, "输入你的选择");
  assert.match(response.content[0].text, /走我自己的方案/);
  assert.equal(response.details.askUser.wasCustom, true);
  assert.equal(response.details.askUser.answer, "走我自己的方案");
});

test("ask_user reports cancellation without guessing", async () => {
  const tool = createTool();
  const cancelled = createContext({ selectResult: () => undefined }).ctx;
  const response = await tool.execute("call-4", { question: "选择", options: ["A", "B"] }, null, null, cancelled);
  assert.equal(response.isError, undefined);
  assert.match(response.content[0].text, /取消/);
  assert.equal(response.details.askUser.cancelled, true);
  assert.equal(response.details.askUser.answer, null);

  const nullSelection = createContext({ selectResult: () => null }).ctx;
  const nullResponse = await tool.execute("call-4b", { question: "选择", options: ["A", "B"] }, null, null, nullSelection);
  assert.match(nullResponse.content[0].text, /取消/);
  assert.equal(nullResponse.details.askUser.cancelled, true);

  const emptyCustom = createContext({
    selectResult: CUSTOM_OPTION,
    inputResult: "   ",
  }).ctx;
  const customResponse = await tool.execute("call-5", { question: "选择", options: ["A", "B"] }, null, null, emptyCustom);
  assert.match(customResponse.content[0].text, /取消/);
  assert.equal(customResponse.details.askUser.cancelled, true);
});

test("ask_user fails visibly without a UI", async () => {
  const tool = createTool();
  const { ctx } = createContext({ hasUI: false });
  const response = await tool.execute("call-6", { question: "选择", options: ["A", "B"] }, null, null, ctx);
  assert.equal(response.isError, true);
  assert.match(response.content[0].text, /no interactive UI/);
});

test("ask_user validates options before opening a dialog", async () => {
  const tool = createTool();
  const { ctx, calls } = createContext();
  const response = await tool.execute("call-7", { question: "选择", options: ["A", "A"] }, null, null, ctx);
  assert.equal(response.isError, true);
  assert.match(response.content[0].text, /at least two distinct options/);
  assert.equal(calls.length, 0);

  const normalized = normalizeAskUserParams({
    question: "  选择  ",
    options: [" A ", "B", "A", ""],
  });
  assert.equal(normalized.question, "选择");
  assert.deepEqual(normalized.options, ["A", "B"]);
  assert.equal(normalized.allowCustom, true);
});
