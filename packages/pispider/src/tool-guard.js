import os from "node:os";
import path from "node:path";
import { oneLine } from "./util.js";

export const ALLOW_ONCE = "允许一次";
export const ALLOW_SESSION = "本会话总是允许";
export const BLOCK_ACTION = "阻止";

const SHELL_TOOLS = new Set(["bash", "powershell"]);
const WRITE_TOOLS = new Set(["write", "edit"]);
const PROTECTED_SEGMENTS = new Set([
  ".git",
  "node_modules",
  ".ssh",
  ".aws",
  ".gnupg",
  ".npmrc",
  "id_rsa",
  "id_ed25519",
  "credentials",
  "secrets",
]);

function commandSegments(command) {
  return String(command ?? "")
    .replace(/\r/g, "\n")
    .split(/\n|&&|\|\||;|\|/)
    .map((segment) => segment.trim())
    .filter(Boolean);
}

function normalizeCommandKey(command) {
  return String(command ?? "").trim().replace(/\s+/g, " ");
}

function tokens(segment) {
  return segment.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) ?? [];
}

function hasRecursiveRm(command) {
  for (const segment of commandSegments(command)) {
    let list = tokens(segment);
    // Strip leading wrappers so `sudo/env/command rm` and `/bin/rm` are caught too.
    while (
      list[0] === "sudo" ||
      list[0] === "command" ||
      list[0] === "env" ||
      /^[A-Za-z_][A-Za-z0-9_]*=/.test(list[0] ?? "")
    ) {
      list = list.slice(1);
    }
    const base = (list[0] ?? "").split(/[\\/]/).pop();
    if (base !== "rm") continue;
    const flags = list.slice(1).filter((token) => token.startsWith("-"));
    if (flags.includes("--recursive")) return true;
    if (flags.some((flag) => /^-[^-]*[rR]/.test(flag))) return true;
  }
  return false;
}

function hasRecursivePowerShellDelete(command) {
  // Judge each segment on its own: a trailing -WhatIf segment must not shield
  // an earlier real recursive delete in the same command line.
  return commandSegments(command).some((segment) => {
    if (/(?:^|\s)-whatif\b(?!:\$false)/i.test(segment)) return false;
    return (
      /(?:^|[;&|{(]\s*)(?:remove-item|ri)\b[^;|&\n]*?\s-recurse(?:\s|$)/i.test(segment) ||
      /(?:^|[;&|{(]\s*)(?:del|erase)\b[^;|&\n]*?\s\/s\b/i.test(segment) ||
      /(?:^|[;&|{(]\s*)(?:rd|rmdir)\b[^;|&\n]*?\s\/s\b/i.test(segment)
    );
  });
}

const DANGEROUS_RULES = [
  {
    id: "fork-bomb",
    label: "疑似 fork 炸弹",
    test: (command) => /:\s*\(\s*\)\s*\{\s*:\s*\|\s*:\s*&\s*\}\s*;\s*:/.test(command),
  },
  {
    id: "disk-format",
    label: "磁盘格式化 / 分区操作",
    test: (command) =>
      /(?:^|[;&|]\s*)(?:sudo\s+)?(?:mkfs(?:\.\w+)?|diskpart|format-volume|clear-disk|format(?:\.com)?)(?=\s|$)/i.test(
        command,
      ) ||
      /\bdd\b[^;|&\n]*\bof=(?:\/dev\/|\\\\.\\physicaldrive)/i.test(command),
  },
  {
    id: "system-power",
    label: "关机 / 重启系统",
    test: (command) =>
      /(?:^|[;&|]\s*)(?:sudo\s+)?(?:shutdown|reboot|poweroff|halt|stop-computer|restart-computer|logoff)\b/i.test(
        command,
      ),
  },
  {
    id: "git-reset-hard",
    label: "丢弃未提交修改",
    test: (command) => /\bgit\b[^;|&\n]{0,80}\breset\s+--hard\b/i.test(command),
  },
  {
    id: "git-clean",
    label: "清理未跟踪文件",
    test: (command) => /\bgit\b[^;|&\n]{0,80}\bclean\b[^;|&\n]{0,40}(?:-[a-z]*f[a-z]*|--force)\b/i.test(command),
  },
  {
    id: "git-force-push",
    label: "强制推送远端",
    test: (command) => /\bgit\b[^;|&\n]{0,80}\bpush\b[^;|&\n]{0,80}(?:--force|-f)\b/i.test(command),
  },
  {
    id: "recursive-delete",
    label: "递归删除",
    test: (command) => hasRecursiveRm(command) || hasRecursivePowerShellDelete(command),
  },
  {
    id: "permission-widen",
    label: "放宽系统权限",
    test: (command) =>
      /\bchmod\s+(?:-[a-z]*R[a-z]*|--recursive)\s+777\s+(?:\/|~|\$HOME)\b/i.test(command) ||
      /\bchown\s+(?:-[a-z]*R[a-z]*|--recursive)\s+[^;|&\n]*\s+(?:\/|~|\$HOME)\b/i.test(command),
  },
];

function guardDisabled(env = process.env) {
  return ["0", "false", "off", "no", "disabled"].includes(String(env.PISPIDER_GUARD ?? "").trim().toLowerCase());
}

export function inspectDangerousCommand(command) {
  const value = String(command ?? "").trim();
  if (!value) return null;
  const rule = DANGEROUS_RULES.find((candidate) => candidate.test(value));
  if (!rule) return null;
  return { id: rule.id, label: rule.label, detail: oneLine(value, 120) };
}

function expandHome(value) {
  if (value === "~") return os.homedir();
  if (value.startsWith("~/") || value.startsWith("~\\")) return path.join(os.homedir(), value.slice(2));
  return value;
}

function protectedSegment(segment) {
  const lower = segment.toLowerCase();
  if (lower === ".env") return ".env";
  if (lower.startsWith(".env.") && !/\.(example|sample|template)$/.test(lower)) return lower;
  return PROTECTED_SEGMENTS.has(lower) ? lower : null;
}

export function inspectProtectedPath(rawPath, cwd) {
  const input = String(rawPath ?? "").trim();
  if (!input) return null;
  const absolute = path.resolve(cwd, expandHome(input));
  const relative = path.relative(cwd, absolute);
  const outside = path.isAbsolute(relative) || relative.split(/[\\/]+/)[0] === "..";
  const segments = absolute.split(/[\\/]+/).filter(Boolean);
  const protectedName = segments.map(protectedSegment).find(Boolean);
  if (protectedName) {
    return {
      id: `path:${protectedName}`,
      label: `受保护路径 ${protectedName}`,
      path: absolute,
      reason: outside ? "工作区外且属于受保护路径" : "属于受保护路径",
    };
  }
  if (outside) {
    return { id: "path:outside", label: "工作区外路径", path: absolute, reason: "目标在工作区外" };
  }
  return null;
}

function guardTitle(hit) {
  if (hit.kind === "command") {
    return `PiSpider 安全守卫 · ${hit.label} · ${hit.detail}`;
  }
  return `PiSpider 安全守卫 · ${hit.label} · ${oneLine(hit.path, 96)}`;
}

function block(reason) {
  return { block: true, reason };
}

export function registerToolGuard(pi, runtime = {}) {
  runtime.guardApprovals ??= new Set();

  pi.on("tool_call", async (event, ctx) => {
    if (guardDisabled()) return undefined;
    const toolName = String(event?.toolName ?? "");
    const input = event?.input && typeof event.input === "object" ? event.input : {};
    let hit = null;

    if (SHELL_TOOLS.has(toolName)) {
      const danger = inspectDangerousCommand(input.command);
      if (danger) {
        hit = { ...danger, kind: "command", key: `command:${danger.id}:${normalizeCommandKey(input.command)}` };
      }
    } else if (WRITE_TOOLS.has(toolName)) {
      const protection = inspectProtectedPath(input.path, ctx?.cwd || process.cwd());
      if (protection) hit = { ...protection, kind: "path", key: `path:${protection.path}` };
    }

    if (!hit) return undefined;
    if (runtime.guardApprovals.has(hit.key)) return undefined;

    if (!ctx?.hasUI) {
      return block(`PiSpider 安全守卫已阻止${hit.label}：当前没有可用于确认的交互界面。`);
    }

    let decision;
    try {
      decision = await ctx.ui.select(guardTitle(hit), [ALLOW_ONCE, ALLOW_SESSION, BLOCK_ACTION], {
        signal: ctx.signal,
      });
    } catch (error) {
      return block(`PiSpider 安全守卫无法完成确认：${error.message}`);
    }

    if (decision === ALLOW_SESSION) {
      runtime.guardApprovals.add(hit.key);
      return undefined;
    }
    if (decision === ALLOW_ONCE) return undefined;
    return block(`用户阻止了${hit.label}。`);
  });
}

export { DANGEROUS_RULES, PROTECTED_SEGMENTS };
