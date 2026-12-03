"use strict";

const path = require("node:path");

const MAX_ARCHIVED_SESSIONS = 500;

function normalizeSessionArchivePath(value, sessionDir) {
  if (typeof value !== "string" || !value.trim()) return "";
  const root = path.resolve(String(sessionDir || ""));
  const target = path.resolve(value);
  if (!target.startsWith(`${root}${path.sep}`) || !target.endsWith(".jsonl")) return "";
  return target;
}

function normalizeArchivedSessions(value, sessionDir) {
  if (!Array.isArray(value)) return [];
  const root = path.resolve(String(sessionDir || ""));
  const seen = new Set();
  const sessions = [];
  for (const item of value) {
    const target = normalizeSessionArchivePath(item, root);
    if (!target || seen.has(target)) continue;
    seen.add(target);
    sessions.push(target);
    if (sessions.length >= MAX_ARCHIVED_SESSIONS) break;
  }
  return sessions;
}

function archiveSession(archivedSessions, sessionPath, archived, sessionDir) {
  const root = path.resolve(String(sessionDir || ""));
  const target = normalizeSessionArchivePath(sessionPath, root);
  if (!target) throw new Error("只能归档会话目录内的 .jsonl 文件");
  const current = normalizeArchivedSessions(archivedSessions, root);
  if (Boolean(archived)) {
    const next = current.filter((item) => item !== target);
    next.push(target);
    return next.slice(-MAX_ARCHIVED_SESSIONS);
  }
  return current.filter((item) => item !== target);
}

function removeArchivedSessions(archivedSessions, sessionPaths, sessionDir) {
  const root = path.resolve(String(sessionDir || ""));
  const targets = new Set(
    (Array.isArray(sessionPaths) ? sessionPaths : [sessionPaths])
      .map((item) => normalizeSessionArchivePath(item, root))
      .filter(Boolean),
  );
  return normalizeArchivedSessions(archivedSessions, root).filter((item) => !targets.has(item));
}

module.exports = {
  MAX_ARCHIVED_SESSIONS,
  archiveSession,
  normalizeArchivedSessions,
  normalizeSessionArchivePath,
  removeArchivedSessions,
};
