/**
 * Project registry helpers for the desktop shell.
 *
 * A project is a workspace folder the user wants to keep in the sidebar even
 * when it has no sessions. The registry stores labels, display order, pinned
 * paths and rebind aliases in desktop.json; this module owns validation and normalisation
 * so the renderer can merge registry entries with session-derived groups safely.
 */

const path = require("node:path");

const MAX_PROJECTS = 100;
const MAX_ALIASES = 20;
const MAX_PINNED_PROJECTS = 20;
const MAX_ARCHIVED_PROJECTS = 100;
const MAX_LABEL_LENGTH = 80;

function normalizeProjectPath(value) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed || !path.isAbsolute(trimmed)) return "";
  const normalized = path.normalize(trimmed);
  const root = path.parse(normalized).root;
  return normalized === root ? normalized : normalized.replace(/[\\/]+$/u, "");
}

function projectKey(value, platform = process.platform) {
  const projectPath = normalizeProjectPath(value);
  if (!projectPath) return "";
  return platform === "win32" || platform === "darwin" ? projectPath.toLowerCase() : projectPath;
}

function projectLabel(value, projectPath) {
  const cleaned = String(value ?? "")
    .replace(/[\r\n\0]/gu, " ")
    .trim()
    .slice(0, MAX_LABEL_LENGTH);
  if (cleaned) return cleaned;
  const base = path.basename(normalizeProjectPath(projectPath) || String(projectPath || ""));
  return base || "项目";
}

function normalizeAliases(value, primaryPath, platform = process.platform) {
  const primaryKey = projectKey(primaryPath, platform);
  const seen = new Set(primaryKey ? [primaryKey] : []);
  const aliases = [];
  for (const item of Array.isArray(value) ? value : []) {
    const aliasPath = normalizeProjectPath(item);
    const key = projectKey(aliasPath, platform);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    aliases.push(aliasPath);
    if (aliases.length >= MAX_ALIASES) break;
  }
  return aliases;
}

function normalizeProjectEntry(entry, platform = process.platform) {
  if (!entry || typeof entry !== "object") return null;
  const projectPath = normalizeProjectPath(entry.path);
  if (!projectPath) return null;
  return {
    path: projectPath,
    label: projectLabel(entry.label, projectPath),
    key: projectKey(projectPath, platform),
    aliases: normalizeAliases(entry.aliases, projectPath, platform),
  };
}

function normalizeProjectList(value, platform = process.platform) {
  const projects = [];
  const source = Array.isArray(value) ? value : [];
  for (const item of source) {
    const entry = normalizeProjectEntry(item, platform);
    if (!entry) continue;
    const existing = projects.find((project) => project.key === entry.key);
    if (existing) {
      existing.aliases = normalizeAliases([...existing.aliases, ...entry.aliases], existing.path, platform);
      continue;
    }
    projects.push(entry);
    if (projects.length >= MAX_PROJECTS) break;
  }
  return projects;
}

function normalizePinnedProjects(value, platform = process.platform) {
  const pinned = [];
  const seen = new Set();
  for (const item of Array.isArray(value) ? value : []) {
    const projectPath = normalizeProjectPath(typeof item === "string" ? item : item?.path);
    const key = projectKey(projectPath, platform);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    pinned.push(projectPath);
    if (pinned.length >= MAX_PINNED_PROJECTS) break;
  }
  return pinned;
}

function normalizeArchivedProjects(value, platform = process.platform) {
  const archived = [];
  const seen = new Set();
  for (const item of Array.isArray(value) ? value : []) {
    const projectPath = normalizeProjectPath(typeof item === "string" ? item : item?.path);
    const key = projectKey(projectPath, platform);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    archived.push(projectPath);
    if (archived.length >= MAX_ARCHIVED_PROJECTS) break;
  }
  return archived;
}

function normalizeProjectRegistry(settings, platform = process.platform) {
  return {
    projects: normalizeProjectList(settings?.projects, platform),
    hiddenProjects: normalizeProjectList(settings?.hiddenProjects, platform),
    pinnedProjects: normalizePinnedProjects(settings?.pinnedProjects, platform),
    archivedProjects: normalizeArchivedProjects(settings?.archivedProjects, platform),
  };
}

function registryKeys(entries, platform = process.platform) {
  return new Set(normalizeProjectList(entries, platform).map((entry) => entry.key));
}

function addProject(projects, hiddenProjects, projectPath, label, platform = process.platform) {
  const nextProjects = normalizeProjectList(projects, platform);
  const nextHidden = normalizeProjectList(hiddenProjects, platform);
  const entry = normalizeProjectEntry({ path: projectPath, label }, platform);
  if (!entry) throw new Error("项目路径必须是绝对路径");
  const hiddenIndex = nextHidden.findIndex((item) => item.key === entry.key);
  if (hiddenIndex >= 0) nextHidden.splice(hiddenIndex, 1);
  const existing = nextProjects.find((item) => item.key === entry.key);
  if (existing) {
    if (String(label ?? "").trim()) existing.label = projectLabel(label, entry.path);
  } else {
    nextProjects.push({ path: entry.path, label: entry.label });
  }
  return { projects: nextProjects, hiddenProjects: nextHidden };
}

function removeProject(projects, hiddenProjects, projectPath, platform = process.platform) {
  const nextProjects = normalizeProjectList(projects, platform);
  const nextHidden = normalizeProjectList(hiddenProjects, platform);
  const key = projectKey(projectPath, platform);
  if (!key) throw new Error("项目路径无效");
  const index = nextProjects.findIndex((item) => item.key === key);
  if (index < 0) {
    return { projects: nextProjects, hiddenProjects: nextHidden, removed: null };
  }
  const [removed] = nextProjects.splice(index, 1);
  if (!nextHidden.some((item) => item.key === key)) {
    nextHidden.push({ path: removed.path, label: removed.label, aliases: removed.aliases });
  }
  return { projects: nextProjects, hiddenProjects: nextHidden, removed };
}

function restoreProjects(projects, hiddenProjects, orderedPaths = null, platform = process.platform) {
  const nextProjects = normalizeProjectList(projects, platform);
  const nextHidden = normalizeProjectList(hiddenProjects, platform);
  const requestedKeys = Array.isArray(orderedPaths) && orderedPaths.length
    ? new Set(orderedPaths.map((value) => projectKey(value, platform)).filter(Boolean))
    : null;
  const restored = [];
  for (const entry of nextHidden) {
    if (requestedKeys && !requestedKeys.has(entry.key)) continue;
    if (!nextProjects.some((item) => item.key === entry.key)) {
      nextProjects.push({ path: entry.path, label: entry.label, aliases: entry.aliases });
    }
    restored.push(entry);
  }
  return {
    projects: nextProjects,
    hiddenProjects: nextHidden.filter((entry) => !restored.some((item) => item.key === entry.key)),
    restored,
  };
}

function pinProject(pinnedProjects, projectPath, pinned, platform = process.platform) {
  const key = projectKey(projectPath, platform);
  if (!key) throw new Error("项目路径无效");
  const current = normalizePinnedProjects(pinnedProjects, platform);
  if (pinned) {
    if (current.some((entry) => projectKey(entry, platform) === key)) return current;
    return [...current, normalizeProjectPath(projectPath)].slice(0, MAX_PINNED_PROJECTS);
  }
  return current.filter((entry) => projectKey(entry, platform) !== key);
}

function archiveProject(archivedProjects, projectPath, archived, platform = process.platform) {
  const key = projectKey(projectPath, platform);
  if (!key) throw new Error("项目路径无效");
  const current = normalizeArchivedProjects(archivedProjects, platform);
  if (archived) {
    if (current.some((entry) => projectKey(entry, platform) === key)) return current;
    return [...current, normalizeProjectPath(projectPath)].slice(0, MAX_ARCHIVED_PROJECTS);
  }
  return current.filter((entry) => projectKey(entry, platform) !== key);
}

function reorderProjects(projects, orderedPaths, platform = process.platform) {
  const current = normalizeProjectList(projects, platform);
  const byKey = new Map(current.map((entry) => [entry.key, entry]));
  const next = [];
  const seen = new Set();
  for (const value of Array.isArray(orderedPaths) ? orderedPaths : []) {
    const projectPath = normalizeProjectPath(value);
    if (!projectPath) continue;
    const key = projectKey(projectPath, platform);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const existing = byKey.get(key);
    next.push(existing || { path: projectPath, label: projectLabel("", projectPath), aliases: [] });
  }
  for (const entry of current) {
    if (seen.has(entry.key)) continue;
    next.push(entry);
  }
  return next.slice(0, MAX_PROJECTS);
}

function rebindProject(projects, hiddenProjects, oldPath, newPath, platform = process.platform) {
  const oldKey = projectKey(oldPath, platform);
  const targetPath = normalizeProjectPath(newPath);
  const targetKey = projectKey(targetPath, platform);
  if (!oldKey) throw new Error("项目路径无效");
  if (!targetPath || !targetKey) throw new Error("新项目路径必须是绝对路径");
  const nextProjects = normalizeProjectList(projects, platform);
  const nextHidden = normalizeProjectList(hiddenProjects, platform);
  if (oldKey === targetKey) {
    return { projects: nextProjects, hiddenProjects: nextHidden, rebound: null };
  }
  const index = nextProjects.findIndex((entry) => entry.key === oldKey);
  if (index < 0) throw new Error("项目不在项目树中");
  if (nextProjects.some((entry) => entry.key === targetKey)) {
    throw new Error("目标目录已在项目树中");
  }
  const oldEntry = nextProjects[index];
  const autoLabel = projectLabel("", oldEntry.path);
  const aliases = normalizeAliases([oldEntry.path, ...oldEntry.aliases], targetPath, platform);
  const rebound = {
    path: targetPath,
    label: oldEntry.label === autoLabel ? projectLabel("", targetPath) : oldEntry.label,
    key: targetKey,
    aliases,
  };
  nextProjects[index] = rebound;
  return { projects: nextProjects, hiddenProjects: nextHidden, rebound };
}

function isHidden(hiddenProjects, projectPath, platform = process.platform) {
  const key = projectKey(projectPath, platform);
  return Boolean(key) && normalizeProjectList(hiddenProjects, platform).some((entry) => entry.key === key);
}

module.exports = {
  MAX_ALIASES,
  MAX_ARCHIVED_PROJECTS,
  MAX_PINNED_PROJECTS,
  MAX_PROJECTS,
  archiveProject,
  addProject,
  isHidden,
  normalizeAliases,
  normalizeArchivedProjects,
  normalizePinnedProjects,
  normalizeProjectEntry,
  normalizeProjectList,
  normalizeProjectPath,
  normalizeProjectRegistry,
  pinProject,
  projectKey,
  projectLabel,
  rebindProject,
  registryKeys,
  removeProject,
  reorderProjects,
  restoreProjects,
};
