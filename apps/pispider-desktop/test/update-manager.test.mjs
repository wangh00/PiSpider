import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const { createUpdateManager, normalizeReleaseNotes } = require("../update-manager.cjs");

function createHarness({
  isPackaged = true,
  portable = false,
  updateConfigExists = true,
  platform = "win32",
} = {}) {
  const updater = new EventEmitter();
  updater.autoDownload = true;
  updater.autoInstallOnAppQuit = true;
  updater.allowPrerelease = true;
  updater.allowDowngrade = true;
  updater.checkForUpdates = async () => ({ isUpdateAvailable: true });
  updater.downloadUpdate = async () => ["C:\\updates\\PiSpider Setup 0.2.0.exe"];
  updater.quitAndInstall = () => {};
  const settings = {};
  const written = [];
  const manager = createUpdateManager({
    app: { isPackaged, getVersion: () => "0.1.0" },
    autoUpdater: updater,
    readSettings: async () => ({ ...settings }),
    writeSettings: async (next) => {
      Object.assign(settings, next);
      written.push({ ...next });
    },
    isPortable: () => portable,
    platform,
    updateConfigExists: () => updateConfigExists,
    setTimeoutFn: (callback, delay) => {
      if (delay === 0) setImmediate(callback);
      return { unref() {} };
    },
    clearTimeoutFn: () => {},
    setIntervalFn: () => ({ unref() {} }),
    clearIntervalFn: () => {},
  });
  return { manager, updater, settings, written };
}

function updateInfo(version = "0.2.0") {
  return {
    version,
    releaseName: `PiSpider ${version}`,
    releaseNotes: `- 修复更新\n- 版本 ${version}`,
    releaseDate: "2026-11-22T00:00:00.000Z",
  };
}

test("normalizes string and legacy release note arrays", () => {
  assert.equal(normalizeReleaseNotes("  hello  "), "hello");
  assert.equal(
    normalizeReleaseNotes([
      { version: "0.2.0", note: "first" },
      { version: "0.2.1", note: "second" },
      { version: "0.2.2", note: null },
    ]),
    "0.2.0: first\n0.2.1: second",
  );
});

test("disables updates for dev, portable, and non-Windows builds", async () => {
  for (const [reason, options] of [
    ["dev", { isPackaged: false }],
    ["portable", { portable: true }],
    ["unsupported-platform", { platform: "darwin" }],
    ["missing-config", { updateConfigExists: false }],
  ]) {
    const harness = createHarness(options);
    const state = await harness.manager.init();
    assert.equal(state.reason, reason);
    assert.equal(state.enabled, false);
    assert.equal(state.status, "disabled");
  }
});

test("enables updater without auto-download and exposes available update", async () => {
  const harness = createHarness();
  const state = await harness.manager.init();
  assert.equal(state.enabled, true);
  assert.equal(state.reason, "ready");
  assert.equal(harness.updater.autoDownload, false);
  assert.equal(harness.updater.autoInstallOnAppQuit, false);
  assert.equal(harness.updater.allowPrerelease, false);
  assert.equal(harness.updater.allowDowngrade, false);

  const events = [];
  harness.manager.subscribe((next) => events.push(next.status));
  const check = harness.manager.check({ manual: true });
  harness.updater.emit("checking-for-update");
  harness.updater.emit("update-available", updateInfo());
  await check;
  const next = harness.manager.getState();
  assert.equal(next.status, "available");
  assert.equal(next.availableVersion, "0.2.0");
  assert.match(next.releaseNotes, /修复更新/);
  assert.equal(next.manualDownloadUrl, "https://github.com/wangh00/PiSpider/releases/latest");
  assert.ok(events.includes("available"));
});

test("persists a skipped version and hides it on automatic checks", async () => {
  const harness = createHarness();
  await harness.manager.init();
  const check = harness.manager.check({ manual: true });
  harness.updater.emit("update-available", updateInfo());
  await check;

  await harness.manager.skipVersion();
  assert.equal(harness.settings.updateSkipVersion, "0.2.0");
  assert.equal(harness.written.at(-1).updateSkipVersion, "0.2.0");
  assert.equal(harness.manager.getState().status, "skipped");

  const automatic = harness.manager.check({ manual: false });
  harness.updater.emit("update-available", updateInfo());
  await automatic;
  assert.equal(harness.manager.getState().status, "skipped");

  const manual = harness.manager.check({ manual: true });
  harness.updater.emit("update-available", updateInfo());
  await manual;
  assert.equal(harness.manager.getState().status, "available");
});

test("download progress and install hand off to electron-updater", async () => {
  const harness = createHarness();
  await harness.manager.init();
  const check = harness.manager.check({ manual: true });
  harness.updater.emit("update-available", updateInfo());
  await check;

  const downloading = harness.manager.download();
  harness.updater.emit("download-progress", {
    total: 1000,
    transferred: 420,
    percent: 42,
    bytesPerSecond: 1024,
  });
  assert.equal(harness.manager.getState().status, "downloading");
  assert.equal(harness.manager.getState().progress.percent, 42);
  harness.updater.emit("update-downloaded", { ...updateInfo(), downloadedFile: "C:\\updates\\setup.exe" });
  await downloading;
  assert.equal(harness.manager.getState().status, "downloaded");
  assert.equal(harness.manager.getState().progress.percent, 100);

  let installed = false;
  harness.updater.quitAndInstall = () => {
    installed = true;
  };
  harness.manager.install();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(installed, true);
  assert.equal(harness.manager.getState().status, "installing");
});

test("errors stay in state and preserve the manual fallback", async () => {
  const harness = createHarness();
  await harness.manager.init();
  const check = harness.manager.check({ manual: true });
  harness.updater.emit("error", new Error("network down"));
  await check;
  const state = harness.manager.getState();
  assert.equal(state.status, "error");
  assert.match(state.error, /network down/);
  assert.equal(state.showError, true);
  assert.equal(state.manualDownloadUrl, "https://github.com/wangh00/PiSpider/releases/latest");
});

test("automatic check errors stay in diagnostics without showing the banner", async () => {
  const harness = createHarness();
  await harness.manager.init();
  const automatic = harness.manager.check({ manual: false });
  harness.updater.emit("error", new Error("github timeout"));
  await automatic;
  assert.equal(harness.manager.getState().status, "error");
  assert.equal(harness.manager.getState().showError, false);

  const manual = harness.manager.check({ manual: true });
  harness.updater.emit("error", new Error("github timeout"));
  await manual;
  assert.equal(harness.manager.getState().showError, true);
});

test("user actions without a prepared update show an actionable error", async () => {
  const harness = createHarness();
  await harness.manager.init();
  const download = await harness.manager.download();
  assert.equal(download.status, "error");
  assert.equal(download.showError, true);

  const install = harness.manager.install();
  assert.equal(install.status, "error");
  assert.equal(install.showError, true);
});
