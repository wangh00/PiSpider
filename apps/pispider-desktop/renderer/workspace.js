/**
 * Workspace helpers for the PiSpider desktop renderer.
 *
 * A workspace is the session cwd. The empty selection is a real state: new
 * tasks then run in PiSpider's own workspace directory instead of inheriting
 * the previous session's folder. Loaded as a plain browser script before
 * app.js and exported through module.exports for node --test.
 */

(() => {
  function normalizeWorkspace(value) {
    if (typeof value !== "string") return "";
    const normalized = value.trim().replace(/\\/g, "/").replace(/\/+$/, "");
    return normalized.toLowerCase();
  }

  function sameWorkspace(left, right) {
    const a = normalizeWorkspace(left);
    const b = normalizeWorkspace(right);
    return Boolean(a && b && a === b);
  }

  function workspaceLabel(cwd, defaultWorkspaceDir) {
    const value = typeof cwd === "string" ? cwd.trim() : "";
    if (!value || sameWorkspace(value, defaultWorkspaceDir)) return "默认空间";
    const name = value
      .replace(/\\/g, "/")
      .split("/")
      .filter(Boolean)
      .pop();
    return name || "工作区";
  }

  function workspaceSelection(cwd, defaultWorkspaceDir) {
    const value = typeof cwd === "string" ? cwd.trim() : "";
    if (!value || sameWorkspace(value, defaultWorkspaceDir)) return "";
    return value;
  }

  function workspaceGroupKey(cwd, defaultWorkspaceDir) {
    const value = typeof cwd === "string" ? cwd.trim() : "";
    if (!value || sameWorkspace(value, defaultWorkspaceDir)) return "__default";
    return normalizeWorkspace(value);
  }

  const PiSpiderWorkspace = {
    normalizeWorkspace,
    sameWorkspace,
    workspaceLabel,
    workspaceSelection,
    workspaceGroupKey,
  };

  if (typeof globalThis !== "undefined") globalThis.PiSpiderWorkspace = PiSpiderWorkspace;
  if (typeof module !== "undefined" && module.exports) module.exports = PiSpiderWorkspace;
})();
