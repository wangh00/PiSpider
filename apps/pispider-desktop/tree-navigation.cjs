function buildNavigateTreeRequest(entryId, options = {}) {
  const targetId = String(entryId ?? "").trim();
  const request = { targetId };
  if (options?.summarize === true) request.summarize = true;
  const customInstructions =
    typeof options?.customInstructions === "string" ? options.customInstructions.trim() : "";
  if (customInstructions) request.customInstructions = customInstructions;
  return request;
}

module.exports = { buildNavigateTreeRequest };
