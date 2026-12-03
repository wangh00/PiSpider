import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, readdir, rm, stat, utimes, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const Snapshots = require("../attachment-snapshot.cjs");

async function makeWorkspace() {
  const root = await mkdtemp(join(tmpdir(), "pispider-snapshot-test-"));
  const files = join(root, "files");
  await mkdir(files);
  return { root, files };
}

test("snapshotAttachmentFiles copies files and keeps them readable after the source is removed", async () => {
  const { root, files } = await makeWorkspace();
  const first = join(files, "report.pdf");
  const second = join(files, "说明文档.md");
  await writeFile(first, "report");
  await writeFile(second, "说明");
  const result = await Snapshots.snapshotAttachmentFiles([first, second], {
    rootDir: join(root, "snapshots"),
    sessionFile: "session-a",
  });
  assert.equal(result.files.length, 2);
  assert.equal(result.files[0].snapshot, true);
  assert.equal(result.files[0].sourcePath, first);
  assert.ok(result.files[0].path.startsWith(result.dir));
  assert.equal(await readFile(result.files[0].path, "utf8"), "report");
  await rm(first);
  await rm(second);
  assert.equal(await readFile(result.files[0].path, "utf8"), "report");
  assert.equal(await readFile(result.files[1].path, "utf8"), "说明");
});

test("snapshotAttachmentFiles rejects a missing or directory source before creating a batch", async () => {
  const { root, files } = await makeWorkspace();
  const directory = join(files, "folder");
  await mkdir(directory);
  const missing = join(files, "missing.pdf");
  await assert.rejects(
    Snapshots.snapshotAttachmentFiles([missing, directory], {
      rootDir: join(root, "snapshots"),
      sessionFile: "session-b",
    }),
    (error) => {
      assert.equal(error.failedPaths.length, 2);
      return true;
    },
  );
  const sessionDir = join(root, "snapshots", Snapshots.sessionSnapshotKey("session-b"));
  await assert.rejects(readdir(sessionDir), { code: "ENOENT" });
});

test("snapshotAttachmentFiles falls back to the original path when a file exceeds the cap", async () => {
  const { root, files } = await makeWorkspace();
  const small = join(files, "small.txt");
  const large = join(files, "large.bin");
  await writeFile(small, "tiny");
  await writeFile(large, "0123456789");
  const result = await Snapshots.snapshotAttachmentFiles([small, large], {
    rootDir: join(root, "snapshots"),
    sessionFile: "session-c",
    maxFileBytes: 5,
  });
  assert.equal(result.files[0].snapshot, true);
  assert.equal(result.files[1].snapshot, false);
  assert.equal(result.files[1].path, large);
  assert.equal(result.files[1].reason, "too-large");
});

test("snapshotAttachmentFiles deduplicates paths and fallback-only batches create no directory", async () => {
  const { root, files } = await makeWorkspace();
  const large = join(files, "large.bin");
  await writeFile(large, "0123456789");
  const result = await Snapshots.snapshotAttachmentFiles([large, large], {
    rootDir: join(root, "snapshots"),
    sessionFile: "session-d",
    maxFileBytes: 5,
  });
  assert.equal(result.files.length, 1);
  assert.equal(result.dir, "");
});

test("pruneAttachmentSnapshots removes expired batches and keeps fresh ones", async () => {
  const { root } = await makeWorkspace();
  const sessionDir = join(root, "snapshots", "session");
  const oldDir = join(sessionDir, "old");
  const freshDir = join(sessionDir, "fresh");
  await mkdir(oldDir, { recursive: true });
  await mkdir(freshDir, { recursive: true });
  await writeFile(join(oldDir, "old.txt"), "old");
  await writeFile(join(freshDir, "fresh.txt"), "fresh");
  const now = Date.now();
  const oldTime = new Date(now - Snapshots.SNAPSHOT_RETENTION_MS - 60_000);
  await utimes(oldDir, oldTime, oldTime);
  await Snapshots.pruneAttachmentSnapshots(join(root, "snapshots"), { now });
  await assert.rejects(stat(oldDir), { code: "ENOENT" });
  assert.equal(await readFile(join(freshDir, "fresh.txt"), "utf8"), "fresh");
});

test("removeSessionSnapshots deletes only the target session directory", async () => {
  const { root, files } = await makeWorkspace();
  const source = join(files, "report.pdf");
  await writeFile(source, "report");
  await Snapshots.snapshotAttachmentFiles([source], {
    rootDir: join(root, "snapshots"),
    sessionFile: "session-e",
  });
  const other = await Snapshots.snapshotAttachmentFiles([source], {
    rootDir: join(root, "snapshots"),
    sessionFile: "session-f",
  });
  await Snapshots.removeSessionSnapshots(join(root, "snapshots"), "session-e");
  await assert.rejects(readdir(join(root, "snapshots", Snapshots.sessionSnapshotKey("session-e")), { withFileTypes: true }), {
    code: "ENOENT",
  });
  assert.ok((await readdir(join(root, "snapshots", Snapshots.sessionSnapshotKey("session-f")))).length > 0);
  assert.equal(await readFile(other.files[0].path, "utf8"), "report");
});
