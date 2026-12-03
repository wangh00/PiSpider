/**
 * Session archive normalization and immutable path updates.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const archive = require("../session-archive.cjs");
const root = "C:\\Users\\Admin\\.pispider\\agent\\sessions";
const first = `${root}\\Alpha.jsonl`;
const second = `${root}\\Beta.jsonl`;

test("normalizes archived paths inside the session directory", () => {
  const list = archive.normalizeArchivedSessions(
    [first, `${root}\\Alpha.jsonl`, `${root}\\notes.txt`, "C:\\Users\\Admin\\other\\Gamma.jsonl", second],
    root,
  );
  assert.deepEqual(list, [first, second]);
});

test("archiveSession appends a new path and is idempotent", () => {
  assert.deepEqual(archive.archiveSession([first], second, true, root), [first, second]);
  assert.deepEqual(archive.archiveSession([first, second], first, true, root), [second, first]);
  assert.deepEqual(archive.archiveSession([first, second], first, false, root), [second]);
});

test("removeArchivedSessions removes paths and ignores outside paths", () => {
  assert.deepEqual(archive.removeArchivedSessions([first, second], [first], root), [second]);
  assert.deepEqual(archive.removeArchivedSessions([first, second], ["C:\\Users\\Admin\\other\\Gamma.jsonl"], root), [
    first,
    second,
  ]);
  assert.equal(archive.normalizeSessionArchivePath("C:\\Users\\Admin\\other\\Gamma.jsonl", root), "");
});
