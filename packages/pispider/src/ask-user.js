const CUSTOM_OPTION = "其他（手动输入）";
const MAX_OPTIONS = 6;

const ASK_USER_PARAMETERS = {
  type: "object",
  properties: {
    question: {
      type: "string",
      description: "One focused question describing the decision",
    },
    options: {
      type: "array",
      items: { type: "string" },
      minItems: 2,
      maxItems: MAX_OPTIONS,
      description: "Concrete choices shown to the user",
    },
    allowCustom: {
      type: "boolean",
      description: "Append a manual input choice; defaults to true",
    },
  },
  required: ["question", "options"],
  additionalProperties: false,
};

function result(text, details, isError = false) {
  return {
    content: [{ type: "text", text }],
    details: { askUser: details },
    ...(isError ? { isError: true } : {}),
  };
}

export function normalizeAskUserParams(params = {}) {
  const question = String(params.question ?? "").trim();
  if (!question) throw new Error("question is required");

  const options = [];
  for (const item of Array.isArray(params.options) ? params.options : []) {
    const option = typeof item === "string" ? item.trim() : "";
    if (!option) continue;
    if (option.length > 160) throw new Error("each option must be 160 characters or fewer");
    if (!options.includes(option)) options.push(option);
  }
  if (options.length < 2) throw new Error("at least two distinct options are required");
  if (options.length > MAX_OPTIONS) throw new Error(`at most ${MAX_OPTIONS} options are allowed`);

  return {
    question,
    options,
    allowCustom: params.allowCustom !== false,
  };
}

function dialogOptions(signal) {
  return signal ? { signal } : undefined;
}

export function registerAskUserTool(pi) {
  pi.registerTool({
    name: "ask_user",
    label: "Ask User",
    description:
      "Ask the user to choose between concrete alternatives when multiple viable directions exist. Waits for the user to select an option or cancel, then returns the choice as the tool result. Use this instead of guessing when the choice changes the implementation, scope, or deliverable.",
    promptSnippet: "Ask the user to pick a direction when multiple viable paths exist",
    promptGuidelines: [
      "Call ask_user when two or more viable directions exist and the choice would materially change the implementation, scope, or deliverable.",
      "Ask one focused question with 2-6 concrete options; do not use ask_user for facts you can verify or for trivial preferences.",
      "After ask_user returns, continue with the selected direction. If the user cancels, ask in plain text or stop; do not guess.",
    ],
    parameters: ASK_USER_PARAMETERS,
    executionMode: "sequential",

    async execute(_toolCallId, params, signal, _onUpdate, ctx) {
      let normalized;
      try {
        normalized = normalizeAskUserParams(params);
      } catch (error) {
        return result(
          `ask_user error: ${error.message}`,
          { question: String(params?.question ?? ""), options: [], answer: null, cancelled: true },
          true,
        );
      }

      const { question, options, allowCustom } = normalized;
      if (!ctx.hasUI) {
        return result(
          "ask_user error: no interactive UI is available. Ask one focused question in plain text instead.",
          { question, options, answer: null, cancelled: true },
          true,
        );
      }

      const opts = dialogOptions(signal);
      const choices = allowCustom ? [...options, CUSTOM_OPTION] : options;
      const selected = await ctx.ui.select(question, choices, opts);

      if (selected === undefined || selected === null || selected === "") {
        return result("用户取消了选择，没有指定方向。", {
          question,
          options,
          answer: null,
          cancelled: true,
        });
      }

      if (selected === CUSTOM_OPTION) {
        const custom = await ctx.ui.input(question, "输入你的选择", opts);
        const answer = typeof custom === "string" ? custom.trim() : "";
        if (!answer) {
          return result("用户取消了自定义输入，没有指定方向。", {
            question,
            options,
            answer: null,
            cancelled: true,
          });
        }
        return result(`用户选择了自定义输入：${answer}`, {
          question,
          options,
          answer,
          wasCustom: true,
          cancelled: false,
        });
      }

      return result(`用户选择了：${selected}`, {
        question,
        options,
        answer: selected,
        wasCustom: false,
        cancelled: false,
      });
    },
  });
}

export { CUSTOM_OPTION, MAX_OPTIONS };
