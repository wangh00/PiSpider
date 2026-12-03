/**
 * Resolve the user's /share destination for the desktop shell.
 *
 * Pi stores sessionShareDestination in settings.json. The desktop currently
 * implements the private Gist path only; Radius is left to a later upstream
 * integration and must not silently fall back to a Gist.
 */

const SHARE_DESTINATIONS = ["auto", "gist", "radius"];
const DEFAULT_SHARE_DESTINATION = "auto";

function normalizeShareDestination(value) {
  return SHARE_DESTINATIONS.includes(value) ? value : DEFAULT_SHARE_DESTINATION;
}

function assertShareDestination(value) {
  if (!SHARE_DESTINATIONS.includes(value)) throw new Error("分享目的地无效");
  return value;
}

function sharePlanForDestination(value) {
  const destination = normalizeShareDestination(value);
  if (destination === "radius") {
    return {
      ok: false,
      destination,
      transport: null,
      error: "桌面端暂未接入 Radius 分享；请到设置 → 高级设置把分享目的地改为自动或 GitHub Gist。",
    };
  }
  return { ok: true, destination, transport: "gist", error: "" };
}

module.exports = {
  SHARE_DESTINATIONS,
  DEFAULT_SHARE_DESTINATION,
  normalizeShareDestination,
  assertShareDestination,
  sharePlanForDestination,
};
