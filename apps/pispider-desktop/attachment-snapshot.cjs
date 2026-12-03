/**
 * Copies sent file attachments into a per-session snapshot directory.
 *
 * The prompt only carries local paths. A snapshot keeps those paths readable
 * after the user moves, renames or deletes the original file.
 */

const { createHash, randomUUID } = require("node:crypto");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");

const MAX_SNAPSHOT_FILES = 8;
const MAX_FILE_SNAPSHOT_BYTES = 256 * 1024 * 1024;
const MAX_BATCH_SNAPSHOT_BYTES = 512 * 1024 * 1024;
const SNAPSHOT_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

function sessionSnapshotKey(sessionFile) {
  return createHash("sha256").update(String(sessionFile || "unknown")).digest("hex").slice(0, 16);
}

function snapshotBatchName(now = Date.now()) {
  return `${new Date(now).toISOString().replace(/[:.]/g, "-")}-${randomUUID().slice(0, 8)}`;
}

function safeSnapshotPart(value, fallback) {
  const cleaned = String(value || "")
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_")
    .trim();
  return cleaned || fallback;
}

function safeSnapshotName(fileName, index) {
  const source = safeSnapshotPart(path.basename(String(fileName || "")), "file");
  const extension = path.extname(source);
  const stem = safeSnapshotPart(path.basename(source, extension), "file");
  return `${String(index + 1).padStart(2, "0")}-${stem.slice(0, 120)}${extension.slice(0, 32)}`;
}

async function inspectSnapshots(paths) {
  const failed = [];
  const items = [];
  for (const sourcePath of paths) {
    if (!path.isAbsolute(sourcePath)) {
      failed.push(sourcePath);
      continue;
    }
    try {
      const stat = await fsp.stat(sourcePath);
      if (!stat.isFile()) {
        failed.push(sourcePath);
        continue;
      }
      items.push({ sourcePath, size: stat.size });
    } catch {
      failed.push(sourcePath);
    }
  }
  if (failed.length) {
    const names = failed.map((filePath) => path.basename(filePath) || filePath).join("、");
    const error = new Error(`附件源文件不可读：${names}`);
    error.failedPaths = failed;
    throw error;
  }
  return items;
}

async function snapshotAttachmentFiles(paths, options = {}) {
  const rootDir = options.rootDir;
  if (!rootDir) throw new Error("缺少附件快照目录");
  const maxFileBytes = options.maxFileBytes ?? MAX_FILE_SNAPSHOT_BYTES;
  const maxBatchBytes = options.maxBatchBytes ?? MAX_BATCH_SNAPSHOT_BYTES;
  const list = Array.from(paths || [])
    .filter((filePath) => typeof filePath === "string" && filePath.trim())
    .slice(0, MAX_SNAPSHOT_FILES);
  const unique = [...new Set(list)];
  if (!unique.length) return { files: [], dir: "" };

  const items = await inspectSnapshots(unique);
  const results = [];
  const copies = [];
  let batchBytes = 0;
  for (const [index, item] of items.entries()) {
    if (item.size > maxFileBytes) {
      results[index] = {
        sourcePath: item.sourcePath,
        path: item.sourcePath,
        name: path.basename(item.sourcePath),
        size: item.size,
        snapshot: false,
        reason: "too-large",
      };
      continue;
    }
    if (batchBytes + item.size > maxBatchBytes) {
      results[index] = {
        sourcePath: item.sourcePath,
        path: item.sourcePath,
        name: path.basename(item.sourcePath),
        size: item.size,
        snapshot: false,
        reason: "batch-too-large",
      };
      continue;
    }
    batchBytes += item.size;
    copies.push({ item, index });
  }
  if (!copies.length) return { files: results, dir: "" };

  const sessionDir = path.join(rootDir, sessionSnapshotKey(options.sessionFile));
  const targetDir = path.join(sessionDir, snapshotBatchName(options.now));
  await fsp.mkdir(targetDir, { recursive: true });
  try {
    for (const [copyIndex, copy] of copies.entries()) {
      const target = path.join(targetDir, safeSnapshotName(path.basename(copy.item.sourcePath), copyIndex));
      await fsp.copyFile(copy.item.sourcePath, target, fs.constants.COPYFILE_EXCL);
      results[copy.index] = {
        sourcePath: copy.item.sourcePath,
        path: target,
        name: path.basename(copy.item.sourcePath),
        size: copy.item.size,
        snapshot: true,
      };
    }
  } catch (error) {
    await fsp.rm(targetDir, { recursive: true, force: true }).catch(() => {});
    error.failedPaths = [copies.find((copy) => !results[copy.index])?.item.sourcePath].filter(Boolean);
    throw error;
  }
  return { files: results, dir: targetDir };
}

async function pruneAttachmentSnapshots(rootDir, options = {}) {
  const retentionMs = options.retentionMs ?? SNAPSHOT_RETENTION_MS;
  const now = options.now ?? Date.now();
  let sessions;
  try {
    sessions = await fsp.readdir(rootDir, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return { removed: 0 };
    throw error;
  }
  let removed = 0;
  for (const session of sessions) {
    if (!session.isDirectory()) continue;
    const sessionDir = path.join(rootDir, session.name);
    let batches;
    try {
      batches = await fsp.readdir(sessionDir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const batch of batches) {
      if (!batch.isDirectory()) continue;
      const batchDir = path.join(sessionDir, batch.name);
      try {
        const stat = await fsp.stat(batchDir);
        if (now - stat.mtimeMs > retentionMs) {
          await fsp.rm(batchDir, { recursive: true, force: true });
          removed += 1;
        }
      } catch {}
    }
    try {
      const remaining = await fsp.readdir(sessionDir);
      if (!remaining.length) await fsp.rm(sessionDir, { recursive: true, force: true });
    } catch {}
  }
  return { removed };
}

async function removeSessionSnapshots(rootDir, sessionFile) {
  await fsp.rm(path.join(rootDir, sessionSnapshotKey(sessionFile)), {
    recursive: true,
    force: true,
  });
}

module.exports = {
  MAX_SNAPSHOT_FILES,
  MAX_FILE_SNAPSHOT_BYTES,
  MAX_BATCH_SNAPSHOT_BYTES,
  SNAPSHOT_RETENTION_MS,
  sessionSnapshotKey,
  safeSnapshotName,
  snapshotAttachmentFiles,
  pruneAttachmentSnapshots,
  removeSessionSnapshots,
};
