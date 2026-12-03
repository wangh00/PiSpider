/**
 * Packaged-runtime helpers for the PiSpider desktop main process.
 *
 * These pure functions only apply when app.isPackaged is true. Development
 * mode keeps its existing spawn paths untouched; the main process branches
 * to these helpers exclusively inside the packaged branch.
 */

const fs = require("node:fs");
const path = require("node:path");

const LAUNCHER_DIR = "launcher";
const RUNTIME_DIR = "runtime";
// Must stay in sync with CORE_VERSION in scripts/pispider-launcher.mjs and the
// prepare-packaged-runtime.mjs staging layout.
const CORE_VERSION = "1.7.0";

/**
 * Resolve the on-disk layout expected under the Electron resources directory.
 *
 * Returns the launcher closure root (scripts/ and packages/pispider keep
 * their relative position), the runner script path, and the bundled core
 * cache root.
 */
function resolvePackagedLayout(resourcesPath) {
  const resourcesRoot = path.resolve(resourcesPath);
  const launcherRoot = path.join(resourcesRoot, LAUNCHER_DIR);
  return Object.freeze({
    resourcesRoot,
    launcherRoot,
    runnerPath: path.join(launcherRoot, "scripts", "run-pispider.mjs"),
    coreCacheRoot: path.join(resourcesRoot, RUNTIME_DIR, `core-${CORE_VERSION}`),
    npmCliPath: path.join(resourcesRoot, "npm", "bin", "npm-cli.js"),
  });
}

/**
 * Build the child-process spawn descriptor for a Node script running under
 * the Electron executable with ELECTRON_RUN_AS_NODE enabled. The packaged
 * core cache root is forwarded so slash-helpers and the launcher resolve the
 * bundled core instead of a per-user install.
 */
function buildNodeSpawn({ execPath, scriptPath, args = [], env = {}, coreCacheRoot = "" } = {}) {
  const spawnEnv = { ...env, ELECTRON_RUN_AS_NODE: "1" };
  if (coreCacheRoot) spawnEnv.PISPIDER_CORE_CACHE = coreCacheRoot;
  return Object.freeze({
    command: execPath,
    args: [scriptPath, ...args],
    env: spawnEnv,
  });
}

/**
 * Detect an npm CLI script the bundled Electron/Node runtime can execute.
 *
 * Candidate order: explicitly bundled npm (resources/npm), npm_execpath, then
 * the node directory's bundled npm, then the POSIX lib/node_modules layout.
 * Returns the resolved npm-cli.js path, or null when no candidate exists.
 */
function detectNpmCli({ env = process.env, execPath = process.execPath, exists = fs.existsSync, bundledNpmCli = "" } = {}) {
  const candidates = [];
  if (bundledNpmCli) candidates.push(path.resolve(bundledNpmCli));
  const npmExecPath = String(env.npm_execpath ?? "").trim();
  if (npmExecPath) {
    candidates.push(
      path.isAbsolute(npmExecPath) ? npmExecPath : path.resolve(path.dirname(execPath), npmExecPath),
    );
  }

  const nodeDir = path.dirname(execPath);
  candidates.push(path.join(nodeDir, "node_modules", "npm", "bin", "npm-cli.js"));
  candidates.push(path.join(nodeDir, "..", "lib", "node_modules", "npm", "bin", "npm-cli.js"));

  for (const candidate of candidates) {
    if (exists(candidate)) return path.resolve(candidate);
  }
  return null;
}

/**
 * Read-only Chinese fallback shown when neither the packaged npm CLI nor a
 * system PATH npm is available for one-click MCP catalog installation.
 */
function mcpNpmUnavailableMessage() {
  return "未找到可用的 npm（随包 npm 缺失且系统 PATH 中没有 npm）；预置 MCP 一键安装不可用，手动 mcp.json 配置不受影响";
}

module.exports = {
  CORE_VERSION,
  resolvePackagedLayout,
  buildNodeSpawn,
  detectNpmCli,
  mcpNpmUnavailableMessage,
};
