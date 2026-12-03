/**
 * File-name and file-content search helpers for the desktop `@` picker.
 *
 * Kept independent from Electron so path ordering and content snippets can be
 * tested without starting the app.
 */

const FILE_SEARCH_IGNORES = new Set([
  ".git",
  ".hg",
  ".svn",
  "node_modules",
  "dist",
  "build",
  "out",
  "coverage",
  ".next",
  ".cache",
  ".turbo",
  ".venv",
  "venv",
  "__pycache__",
]);

function normalizePreview(text, query, maxLength = 150) {
  const collapsed = String(text || "")
    .replace(/\s+/gu, " ")
    .trim();
  if (!collapsed) return "";
  if (collapsed.length <= maxLength) return collapsed;
  const lower = collapsed.toLowerCase();
  const needle = String(query || "").toLowerCase();
  const index = needle ? lower.indexOf(needle) : -1;
  if (index < 0) return `${collapsed.slice(0, maxLength - 1)}…`;
  const start = Math.max(0, index - Math.floor(maxLength / 3));
  const end = Math.min(collapsed.length, start + maxLength);
  return `${start > 0 ? "…" : ""}${collapsed.slice(start, end)}${end < collapsed.length ? "…" : ""}`;
}

function parseGitGrepOutput(stdout, query, limit = 12) {
  const results = [];
  const seen = new Set();
  for (const raw of String(stdout || "").split(/\r?\n/u)) {
    if (!raw || results.length >= limit) continue;
    const match = /^(.*?):(\d+):(.*)$/u.exec(raw);
    if (!match) continue;
    const relativePath = match[1].replace(/\\/gu, "/");
    if (seen.has(relativePath)) continue;
    seen.add(relativePath);
    results.push({
      path: relativePath,
      line: Number(match[2]),
      preview: normalizePreview(match[3], query),
      kind: "content",
    });
  }
  return results;
}

function isLikelyBinary(buffer) {
  const probe = buffer.subarray(0, Math.min(buffer.length, 8192));
  return probe.includes(0);
}

function contentSnippetFromBuffer(buffer, query, maxLength = 150) {
  if (!buffer?.length || isLikelyBinary(buffer)) return null;
  const text = buffer.toString("utf8");
  const lower = text.toLowerCase();
  const needle = String(query || "").toLowerCase();
  const index = needle ? lower.indexOf(needle) : -1;
  if (index < 0) return null;
  let lineStart = text.lastIndexOf("\n", index);
  lineStart = lineStart < 0 ? 0 : lineStart + 1;
  let lineEnd = text.indexOf("\n", index);
  if (lineEnd < 0) lineEnd = text.length;
  const line = text.slice(lineStart, lineEnd);
  const lineNumber = text.slice(0, lineStart).split("\n").length;
  return { line: lineNumber, preview: normalizePreview(line, query, maxLength) };
}

module.exports = {
  FILE_SEARCH_IGNORES,
  parseGitGrepOutput,
  normalizePreview,
  isLikelyBinary,
  contentSnippetFromBuffer,
};
