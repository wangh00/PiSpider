/**
 * Visibility rules for Pi session messages in the PiSpider desktop renderer.
 *
 * Loaded as a plain browser script before app.js; it also exports through
 * module.exports so node --test can require it directly. Custom messages
 * opt out of the transcript with display: false, but remain in the session
 * and in model context, so the rule belongs here and not in the RPC layer.
 */

(() => {
  function isDisplayableMessage(message) {
    if (!message || typeof message !== "object") return false;
    if (message.role === "custom" && message.display === false) return false;
    return Boolean(message.role);
  }

  function filterDisplayableMessages(messages) {
    if (!Array.isArray(messages)) return [];
    return messages.filter(isDisplayableMessage);
  }

  const PiSpiderMessageVisibility = {
    isDisplayableMessage,
    filterDisplayableMessages,
  };

  if (typeof globalThis !== "undefined") globalThis.PiSpiderMessageVisibility = PiSpiderMessageVisibility;
  if (typeof module !== "undefined" && module.exports) module.exports = PiSpiderMessageVisibility;
})();
