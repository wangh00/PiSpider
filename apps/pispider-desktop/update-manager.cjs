/**
 * Auto-update state for the packaged Windows NSIS build.
 *
 * electron-updater owns the network and installer work. This module keeps the
 * renderer-facing state deterministic: one update at a time, no automatic
 * download, a manual GitHub fallback, and a persisted skipped version.
 */

const fs = require("node:fs");
const path = require("node:path");

const MANUAL_DOWNLOAD_URL = "https://github.com/wangh00/PiSpider/releases/latest";
const UPDATE_CHECK_DELAY_MS = 5_000;
const UPDATE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;
const RELEASE_NOTES_LIMIT = 600;

function normalizeReleaseNotes(value) {
  let text = "";
  if (typeof value === "string") {
    text = value;
  } else if (Array.isArray(value)) {
    text = value
      .map((entry) => {
        if (!entry || typeof entry !== "object") return "";
        const version = String(entry.version || "").trim();
        const note = String(entry.note || "").trim();
        if (!note) return "";
        return version ? `${version}: ${note}` : note;
      })
      .filter(Boolean)
      .join("\n");
  }
  return text.trim().slice(0, RELEASE_NOTES_LIMIT);
}

function normalizeInfo(info) {
  const source = info && typeof info === "object" ? info : {};
  return {
    version: String(source.version || "").trim(),
    releaseName: String(source.releaseName || "").trim(),
    releaseNotes: normalizeReleaseNotes(source.releaseNotes),
    releaseDate: typeof source.releaseDate === "string" ? source.releaseDate : null,
  };
}

function supportReason({ isPackaged, platform, portable, updateConfigExists }) {
  if (!isPackaged) return "dev";
  if (platform !== "win32") return "unsupported-platform";
  if (portable) return "portable";
  if (!updateConfigExists) return "missing-config";
  return "";
}

function createUpdateManager({
  app,
  autoUpdater,
  readSettings,
  writeSettings,
  updateSettings,
  log = () => {},
  isPortable = () => Boolean(process.env.PORTABLE_EXECUTABLE_DIR || process.env.PORTABLE_EXECUTABLE_FILE),
  platform = process.platform,
  updateConfigExists = () => fs.existsSync(path.join(process.resourcesPath, "app-update.yml")),
  setTimeoutFn = setTimeout,
  clearTimeoutFn = clearTimeout,
  setIntervalFn = setInterval,
  clearIntervalFn = clearInterval,
  manualDownloadUrl = MANUAL_DOWNLOAD_URL,
}) {
  const currentVersion = app.getVersion();
  const listeners = new Set();
  let initialized = false;
  let manualCheck = false;
  let skippedVersion = "";
  let checkTimer = null;
  let checkInterval = null;

  const state = {
    enabled: false,
    reason: "starting",
    status: "disabled",
    currentVersion,
    availableVersion: null,
    releaseName: "",
    releaseNotes: "",
    releaseDate: null,
    progress: null,
    error: "",
    showError: false,
    manualDownloadUrl,
    skippedVersion: "",
    lastCheckedAt: null,
  };

  function snapshot() {
    return {
      ...state,
      progress: state.progress ? { ...state.progress } : null,
    };
  }

  function publish(nextState = snapshot()) {
    for (const listener of listeners) {
      try {
        listener(nextState);
      } catch (error) {
        log("warn", `update listener failed: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    return nextState;
  }

  function setState(patch) {
    Object.assign(state, patch);
    return publish();
  }

  function setDisabled(reason) {
    state.enabled = false;
    state.reason = reason;
    state.status = "disabled";
    state.progress = null;
    return publish();
  }

  function errorMessage(error) {
    const message = error instanceof Error ? error.message : String(error || "");
    return message.trim() || "检查更新失败";
  }

  function handleError(error, { show = true } = {}) {
    manualCheck = false;
    log("warn", `update error: ${errorMessage(error)}`);
    return setState({
      status: "error",
      error: errorMessage(error),
      showError: show,
      progress: null,
      lastCheckedAt: new Date().toISOString(),
    });
  }

  function applyInfo(info) {
    const normalized = normalizeInfo(info);
    return setState({
      availableVersion: normalized.version || state.availableVersion,
      releaseName: normalized.releaseName,
      releaseNotes: normalized.releaseNotes,
      releaseDate: normalized.releaseDate,
    });
  }

  function bindUpdaterEvents() {
    autoUpdater.on("checking-for-update", () => {
      if (state.status === "downloading" || state.status === "installing") return;
      setState({ status: "checking", error: "", showError: false });
    });
    autoUpdater.on("update-available", (info) => {
      const normalized = normalizeInfo(info);
      const isSkipped = Boolean(normalized.version) && normalized.version === skippedVersion && !manualCheck;
      manualCheck = false;
      applyInfo(info);
      if (isSkipped) {
        setState({ status: "skipped", progress: null, skippedVersion, showError: false });
        return;
      }
      setState({ status: "available", progress: null, skippedVersion, showError: false });
    });
    autoUpdater.on("update-not-available", () => {
      manualCheck = false;
      setState({
        status: "not-available",
        availableVersion: null,
        progress: null,
        error: "",
        showError: false,
        lastCheckedAt: new Date().toISOString(),
      });
    });
    autoUpdater.on("download-progress", (progress) => {
      const total = Number(progress?.total) || 0;
      const transferred = Number(progress?.transferred) || 0;
      const percent = Number(progress?.percent);
      setState({
        status: "downloading",
        progress: {
          percent: Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : 0,
          transferred,
          total,
          bytesPerSecond: Number(progress?.bytesPerSecond) || 0,
        },
      });
    });
    autoUpdater.on("update-downloaded", (info) => {
      applyInfo(info);
      setState({
        status: "downloaded",
        progress: state.progress ? { ...state.progress, percent: 100 } : { percent: 100 },
        error: "",
      });
    });
    autoUpdater.on("error", (error) => {
      handleError(error, { show: manualCheck || state.status === "downloading" || state.status === "installing" });
    });
  }

  async function init() {
    if (initialized) return snapshot();
    initialized = true;
    if (!autoUpdater) return setDisabled("missing-updater");
    const reason = supportReason({
      isPackaged: app.isPackaged,
      platform,
      portable: isPortable(),
      updateConfigExists: updateConfigExists(),
    });
    if (reason) return setDisabled(reason);

    state.enabled = true;
    state.reason = "ready";
    state.status = "idle";
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = false;
    autoUpdater.allowPrerelease = false;
    autoUpdater.allowDowngrade = false;
    autoUpdater.logger = {
      info: (message) => log("info", String(message ?? "")),
      warn: (message) => log("warn", String(message ?? "")),
      error: (message) => log("error", String(message ?? "")),
      debug: (message) => log("debug", String(message ?? "")),
    };
    bindUpdaterEvents();

    try {
      const settings = await readSettings();
      skippedVersion = typeof settings.updateSkipVersion === "string" ? settings.updateSkipVersion.trim() : "";
      state.skippedVersion = skippedVersion;
    } catch (error) {
      log("warn", `cannot read update settings: ${errorMessage(error)}`);
    }

    checkTimer = setTimeoutFn(() => {
      checkTimer = null;
      check({ manual: false }).catch(() => {});
    }, UPDATE_CHECK_DELAY_MS);
    checkTimer?.unref?.();
    checkInterval = setIntervalFn(() => {
      check({ manual: false }).catch(() => {});
    }, UPDATE_CHECK_INTERVAL_MS);
    checkInterval?.unref?.();
    return publish();
  }

  async function check({ manual = false } = {}) {
    if (!state.enabled) return snapshot();
    if (state.status === "checking" || state.status === "downloading" || state.status === "installing") {
      return snapshot();
    }
    manualCheck = Boolean(manual);
    setState({
      status: "checking",
      error: "",
      showError: false,
      lastCheckedAt: new Date().toISOString(),
    });
    try {
      const result = await autoUpdater.checkForUpdates();
      if (result?.isUpdateAvailable === false && state.status === "checking") {
        manualCheck = false;
        setState({ status: "not-available", availableVersion: null, progress: null, error: "", showError: false });
      }
      return snapshot();
    } catch (error) {
      return handleError(error, { show: manual });
    } finally {
      manualCheck = false;
    }
  }

  async function download() {
    if (!state.enabled) return snapshot();
    if (!state.availableVersion) {
      return setState({ status: "error", error: "没有可下载的更新版本", showError: true });
    }
    if (state.status === "downloading" || state.status === "installing") return snapshot();
    setState({ status: "downloading", error: "", showError: false, progress: { percent: 0, transferred: 0, total: 0, bytesPerSecond: 0 } });
    try {
      await autoUpdater.downloadUpdate();
    } catch (error) {
      return handleError(error, { show: true });
    }
    return snapshot();
  }

  function install() {
    if (!state.enabled) return snapshot();
    if (state.status !== "downloaded") {
      return setState({ status: "error", error: "更新尚未下载完成", showError: true });
    }
    setState({ status: "installing", error: "" });
    setTimeoutFn(() => {
      try {
        autoUpdater.quitAndInstall(false, true);
      } catch (error) {
        handleError(error, { show: true });
      }
    }, 0);
    return snapshot();
  }

  async function skipVersion() {
    if (!state.enabled || !state.availableVersion) return snapshot();
    skippedVersion = state.availableVersion;
    try {
      if (updateSettings) {
        await updateSettings((settings) => {
          settings.updateSkipVersion = skippedVersion;
        });
      } else {
        const settings = await readSettings();
        settings.updateSkipVersion = skippedVersion;
        await writeSettings(settings);
      }
    } catch (error) {
      log("warn", `cannot persist skipped update: ${errorMessage(error)}`);
    }
    return setState({ status: "skipped", skippedVersion, progress: null });
  }

  function subscribe(listener) {
    if (typeof listener !== "function") return () => {};
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function dispose() {
    if (checkTimer) clearTimeoutFn(checkTimer);
    if (checkInterval) clearIntervalFn(checkInterval);
    checkTimer = null;
    checkInterval = null;
    listeners.clear();
  }

  return {
    init,
    check,
    download,
    install,
    skipVersion,
    dispose,
    subscribe,
    getState: snapshot,
  };
}

module.exports = {
  MANUAL_DOWNLOAD_URL,
  createUpdateManager,
  normalizeReleaseNotes,
  normalizeInfo,
  supportReason,
};
