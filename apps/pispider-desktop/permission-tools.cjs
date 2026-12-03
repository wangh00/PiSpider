/**
 * Permission mode normalization and runtime flags for the three desktop presets.
 */
const PERMISSION_MODES = ["full", "readonly", "none"];

function normalizePermissionMode(mode) {
  if (PERMISSION_MODES.includes(mode)) return mode;
  // Old custom sessions cannot be reconstructed safely without their
  // allowlists, so keep them restrictive instead of falling back to full.
  if (mode === "custom") return "readonly";
  return "full";
}

function permissionRuntimeArgs(mode) {
  const normalized = normalizePermissionMode(mode);
  if (normalized === "readonly") return ["--tools", "read,grep,find,ls", "--exclude-tools", "mcp__*"];
  if (normalized === "none") return ["--no-tools"];
  return [];
}

module.exports = {
  PERMISSION_MODES,
  normalizePermissionMode,
  permissionRuntimeArgs,
};
