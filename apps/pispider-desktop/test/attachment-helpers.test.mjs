import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Helpers = require("../renderer/attachment-helpers.js");

test("composePrompt keeps text only when there are no file attachments", () => {
  assert.equal(Helpers.composePrompt("  看一下这个  ", []), "看一下这个");
});

test("composePrompt appends local file paths in prompt order", () => {
  const files = [
    { kind: "file", path: "E:\\mygit\\SpiderBuddy\\README.md" },
    { kind: "file", path: "E:\\tmp\\report.pdf" },
    { kind: "image", path: "E:\\tmp\\photo.png" },
  ];
  assert.equal(
    Helpers.composePrompt("帮我看看", files),
    "帮我看看\n\n文件：E:\\mygit\\SpiderBuddy\\README.md\n文件：E:\\tmp\\report.pdf",
  );
});

test("composePrompt supports files without typed text", () => {
  assert.equal(
    Helpers.composePrompt("", [{ kind: "file", path: "E:\\tmp\\report.pdf" }]),
    "文件：E:\\tmp\\report.pdf",
  );
});

test("pathKey normalizes Windows separators and case", () => {
  assert.equal(Helpers.pathKey("E:/Tmp/Report.PDF"), Helpers.pathKey("e:\\tmp\\report.pdf"));
});

test("formatBytes keeps small and large sizes readable", () => {
  assert.equal(Helpers.formatBytes(0), "");
  assert.equal(Helpers.formatBytes(512), "512 B");
  assert.equal(Helpers.formatBytes(2048), "2 KB");
  assert.equal(Helpers.formatBytes(1.5 * 1024 * 1024), "1.5 MB");
});

test("extensionLabel falls back for extensionless names", () => {
  assert.equal(Helpers.extensionLabel({ name: "report.pdf" }), "PDF");
  assert.equal(Helpers.extensionLabel({ name: "README" }), "FILE");
});
