import assert from "node:assert/strict";
import test from "node:test";

import {
  contentSnippetFromBuffer,
  isLikelyBinary,
  normalizePreview,
  parseGitGrepOutput,
} from "../file-search.cjs";

test("parseGitGrepOutput keeps one content hit per file and normalizes slashes", () => {
  const output = [
    "apps\\pispider-desktop\\main.cjs:42:const sessionShareDestination = value;",
    "apps\\pispider-desktop\\main.cjs:88:sessionShareDestination again",
    "docs/desktop-status.md:3:sessionShareDestination is documented",
    "",
  ].join("\n");
  const results = parseGitGrepOutput(output, "sessionShareDestination", 2);
  assert.equal(results.length, 2);
  assert.equal(results[0].path, "apps/pispider-desktop/main.cjs");
  assert.equal(results[0].line, 42);
  assert.equal(results[0].kind, "content");
  assert.match(results[0].preview, /sessionShareDestination/u);
  assert.equal(results[1].path, "docs/desktop-status.md");
});

test("normalizePreview collapses whitespace and crops around the query", () => {
  const long = `${"x".repeat(120)} needle ${"y".repeat(80)}`;
  const preview = normalizePreview(long, "needle", 50);
  assert.match(preview, /needle/u);
  assert.ok(preview.length <= 61);
  assert.equal(normalizePreview("  a\n\t b  ", "a"), "a b");
});

test("isLikelyBinary detects NUL bytes and accepts UTF-8 text", () => {
  assert.equal(isLikelyBinary(Buffer.from([0x61, 0x00, 0x62])), true);
  assert.equal(isLikelyBinary(Buffer.from("你好，PiSpider", "utf8")), false);
});

test("contentSnippetFromBuffer returns line number and preview", () => {
  const buffer = Buffer.from("first line\nsecond line with needle\nthird line", "utf8");
  const snippet = contentSnippetFromBuffer(buffer, "needle");
  assert.deepEqual(snippet, { line: 2, preview: "second line with needle" });
  assert.equal(contentSnippetFromBuffer(Buffer.from("no match"), "needle"), null);
});
