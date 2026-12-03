/**
 * Visibility rules for custom session messages. Pi keeps display:false messages
 * in the session and model context; the desktop transcript must not render them.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { isDisplayableMessage, filterDisplayableMessages } = require("../renderer/message-visibility.js");

test("custom messages honor display:false without hiding other roles", () => {
  assert.equal(isDisplayableMessage({ role: "custom", display: false }), false);
  assert.equal(isDisplayableMessage({ role: "custom", display: true }), true);
  assert.equal(isDisplayableMessage({ role: "custom" }), true);
  assert.equal(isDisplayableMessage({ role: "assistant" }), true);
  assert.equal(isDisplayableMessage({ role: "toolResult" }), true);
  assert.equal(isDisplayableMessage(null), false);
  assert.equal(isDisplayableMessage({}), false);
});

test("filterDisplayableMessages drops only hidden custom messages", () => {
  const visible = { role: "custom", customType: "visible", display: true };
  const hidden = { role: "custom", customType: "hidden", display: false };
  assert.deepEqual(filterDisplayableMessages([visible, hidden, { role: "user" }]), [visible, { role: "user" }]);
  assert.deepEqual(filterDisplayableMessages(null), []);
});
