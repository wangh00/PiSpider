/**
 * Pure helpers for composer attachments.
 *
 * Loaded as a plain browser script before app.js; it also exports through
 * module.exports so node --test can require it directly. This file references
 * no DOM, Electron, or preload APIs.
 */

(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.PiSpiderAttachments = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const MAX_IMAGE_ATTACHMENTS = 4;
  const MAX_FILE_ATTACHMENTS = 8;

  function pathKey(filePath) {
    return String(filePath || "")
      .replace(/\//g, "\\")
      .toLowerCase();
  }

  function formatBytes(size) {
    const bytes = Number(size);
    if (!Number.isFinite(bytes) || bytes <= 0) return "";
    if (bytes < 1024) return `${Math.round(bytes)} B`;
    if (bytes < 1024 * 1024) {
      const kb = bytes / 1024;
      return `${kb < 10 ? kb.toFixed(1).replace(/\.0$/, "") : Math.round(kb)} KB`;
    }
    const mb = bytes / (1024 * 1024);
    return `${mb < 10 ? mb.toFixed(1).replace(/\.0$/, "") : Math.round(mb)} MB`;
  }

  function extensionLabel(file) {
    const name = String(file?.name || file?.path || "");
    const dot = name.lastIndexOf(".");
    if (dot <= 0 || dot === name.length - 1) return "FILE";
    return name.slice(dot + 1).slice(0, 4).toUpperCase();
  }

  function attachmentPromptBlock(files) {
    return (Array.isArray(files) ? files : [])
      .filter((file) => file?.kind === "file" && typeof file.path === "string" && file.path.trim())
      .map((file) => `文件：${file.path}`)
      .join("\n");
  }

  function composePrompt(text, files) {
    const body = String(text || "").trim();
    const block = attachmentPromptBlock(files);
    return [body, block].filter(Boolean).join("\n\n");
  }

  return {
    MAX_IMAGE_ATTACHMENTS,
    MAX_FILE_ATTACHMENTS,
    pathKey,
    formatBytes,
    extensionLabel,
    attachmentPromptBlock,
    composePrompt,
  };
});
