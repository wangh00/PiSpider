# Pi core 1.7.0 升级评估与执行记录

更新时间：2026-12-03

状态：**升级已执行**（上游同步 + delta 重放 + 漂移修复 + 五项验证全绿），升级提交独立入库；本文 §7 为实际执行记录。本地 core delta 登记见 [pi-upstream.md](pi-upstream.md) §3.9；PR 材料见 `.artifacts/upstream-pr/`（未提交上游）。

## 1. 版本事实（执行时修订）

- **本地基线不是 v1.5.2 tag**。包版本字符串虽为 `1.5.2`，但源码是 v1.5.2 之后的 upstream main 快照。用 CHANGELOG `[Unreleased]` 条目集指纹（剔除 2 条 PiSpider 条目后 17 条）与上游历史逐提交比对，**精确命中 `282b01c80`（2026-11-13，"anchor find path patterns at the search path (#12116)"，17/17 全等）**。该提交位于 v1.5.2（b4afdddf）与 v1.6.0（faac5858）之间。
- 快照中 `apps/p2`、`.pi`、`nix`、`.husky` 比 `282b01c80` 略新（上游自身演进，零产品改动、零产品标记）；`packages/coding-agent` 与基线完全一致（全部差异均为 PiSpider delta）。
- 升级目标：`v1.7.0` = `fb0fe8235`（2026-11-27）。中间版本：1.6.0（11-20）、1.6.1（11-25）。
- 证据方式：blobless 克隆上游全历史 + 本地全量 src diff（剥 \r 归一化，排除 node_modules/dist/生成数据）；早期评估用 `npm pack` 原包比对 dist 类型，结论已被全量 diff 修正。

## 2. 本地 core delta（完整清单，已重放）

相对 v1.7.0 共 **12 个文件，+282/-2 行**（补丁：`.artifacts/upstream-pr/patches/pispider-delta-on-v1.7.0.patch`）：

| delta | 文件 | 引入来源 | 说明 |
| --- | --- | --- | --- |
| `navigate_tree` RPC | `packages/coding-agent/src/modes/rpc/rpc-types.ts`、`rpc-mode.ts`、`rpc-client.ts` | 提交 `b69bce2`（2026-11-20） | 把上游已有的 `session.navigateTree(targetId, { summarize, customInstructions, replaceInstructions, label })` 暴露为 RPC；返回 `editorText / cancelled / aborted / summaryEntryId`。1.7.0 签名一致，重放零冲突 |
| `mcp_status` RPC + `registerMcpStatusProvider` | `src/core/agent-session.ts`、`src/core/extensions/index.ts`、`loader.ts`、`runner.ts`、`types.ts`、`src/extensions/mcp/index.ts`、`src/modes/rpc/rpc-mode.ts`、`rpc-types.ts`、`test/suite/agent-session-mcp.test.ts` | baseline `b14f660`（git 初始化前引入） | MCP 扩展经 `registerMcpStatusProvider(provider, subscribe?)` 发布 live 快照（`McpLiveStatus`，不含 headers/env/tokens）；runner 聚合多 provider、首 listener 才挂订阅、同 tick 微任务合并通知；`mcp_status_changed` 会话事件推送；RPC `mcp_status` 读快照。自带 2 个 suite 测试。重放零冲突 |
| CHANGELOG | `packages/coding-agent/CHANGELOG.md` | 上述两 delta | 2 条 `[Unreleased] / Added` 条目 |
| pinned-deps 忽略目录 | `scripts/check-pinned-deps.mjs` | 提交 `b5c8656`（2026-11-20） | 扫描忽略 `.artifacts/`、`build/`、`release/`（产品构建输出在工作区内）。仅本地保留，不提议上游 |

全量 diff 确认：除上表外，上游区域无其他本地改动。`packages/ai/src/providers/data/`（45 个文件）为 gitignored 生成数据，非 delta；`apps/p2` 的 25 处差异与 `.pi/nix/.husky` 的新增文件均为上游演进（1.7.0 已包含或删除），无产品内容。

## 3. 契约核对（对照 pi-upstream.md §5.3）

| 契约 | 1.7.0 状态 | 影响 / 适配 |
| --- | --- | --- |
| RPC 命令面 | 33 个命令与本地一致（本地另含 `navigate_tree`、`mcp_status` 两个 delta）；无上游新增或删除 | 桌面现有命令全部可用；delta 重放后恢复完整面 |
| RPC 事件面 | 事件类型与本地一致（除 delta）；1.6.0 起 `session_start` handler 发出的事件（如 `entry_appended`）会转发给 RPC 客户端 | `renderer/app.js` `handleEvent` 需覆盖或显式忽略并记日志（desktop-runtime-contract.md §3.5 事件清单对照） |
| 会话替换双触发 | 1.6.0 修复：`new_session` / `switch_session` / `fork` / `clone` 不再双跑 `session_start` / `resources_discover` | `ps_task` 重建、tool-guard `guardApprovals` 清空、配置 refresh 只跑一次；需真实会话回归，此前依赖双触发的隐性时序可能暴露 |
| `before_agent_start` sections / promptGuidelines | 保留 | 无适配 |
| `resources_discover` skillPaths | 保留 | 无适配 |
| `registerCommand` / `registerTool` | 保留 | 无适配 |
| `ctx.ui.select / confirm / input` | 新增可选第三参 `opts`（含 `blockedKind`），旧两参调用兼容；默认 confirm=permission、select/input=question | `ask-user.js` / `tool-guard.js` 无需改；可选增强：守卫弹窗传 `blockedKind: "permission"` |
| `sessionManager.getBranch()` | 保留，`getBranch(fromId?: string): SessionEntry[]` 签名一致 | `ps_task` 分支重建无适配 |
| fork / rewind | `fork(entryId, options)` 保留 | 无适配 |
| `prompt.images` | 保留 | 附件图片链路无适配 |
| `PI_CODING_AGENT_DIR` / `PI_CODING_AGENT_SESSION_DIR` / `PI_PACKAGE_DIR` | 仍生效；1.7.0 新增 `--agent-dir` CLI 形式 | launcher env 注入不变；可选改用 CLI 参数 |
| 配置文件布局 | 未见布局变化；1.7.0 非法 `models.json` 在 RPC 模式以 diagnostics 警告上报 | 桌面 config 校验与 doctor 可复用该警告 |
| 扩展组件 `render()` readonly（1.6.0 breaking） | vendored `pi-computer-use` 无 TUI `Container` 子类 | 不受影响 |
| 工具名 / 命令名冲突 | 未见与 `ps_task`、`/ps`、`computer-use` 冲突的新内置名 | 升级后跑 `get_commands` 断言（契约测试 §4.3-1） |
| `takeUnreportedDiagnostics()` | 1.6.0 新增 | 建议接入 doctor / 状态窗口 |
| 安装遥测（1.7.0 breaking 移除） | `enableInstallTelemetry` / `PI_TELEMETRY` 移除；`src/core/telemetry.ts`、`src/utils/deprecation.ts` 删除 | 与产品隐私边界一致；产品代码无引用（entry-graphs / tsc 全绿佐证） |

## 4. 值得升级的修复与增强

- 稳定性（1.6.1）：压缩后 12 万条以上会话加载栈溢出修复；RPC 大行（含图片消息）二次方扫描修复；MCP 服务器字符串 ID 回显导致超时、大 Streamable HTTP 事件阻塞修复；Windows 关控制台 / 结束 RPC 不再残留 bash 子进程。
- 诊断（1.6.0 / 1.7.0）：`enabledModels` 警告不再每次会话替换刷 stderr；会话替换问题首次报告不重复；非法 `models.json` 全模式上报。
- 成本 / 模型（1.6.0 / 1.7.0）：Copilot 思考档位切换保留 prompt cache；GPT-6.2 Sol 成为 openai / azure / codex 默认；Qwen Token Plan 新增 `deepseek-v4.1-flash`。
- 可选增强（1.6.1）：bash `fullOutputError` 展示截断输出保存失败原因；`after_provider_response` 覆盖 4xx/5xx 与每次重试。
- 行为变化需留意（1.6.0）：find 工具路径模式改为相对搜索目录；llama.cpp 默认端口改 9931。

## 5. 仍阻塞（1.7.0 未提供）

- `get_queue` / `remove_queue_item`：P0-2 队列逐条删除。
- entry 删除 / 重排 API：P1-6 会话树节点删除。
- MCP 单工具运行 / 健康字段：P1-8b。
- Radius artifact 分享 RPC：P1-5。
- `navigate_tree` / `mcp_status` 上游化：**PR 草稿已备好**（`.artifacts/upstream-pr/pr-drafts.md`，两个聚焦 PR + 队列 API 提议 issue），待爸爸审阅后决定是否提交；上游合并后删除本地重放。

结论：这些项升级后依旧阻塞，路线图不变；升级收益在稳定性、诊断与模型面。

## 6. undici 8.12.3 → 8.12.4 评审（AGENTS.md 要求）

- 六项安全修复：重定向链缓存投毒（high，CVE-2026-116592）、凭据依赖响应被缓存在原始 URL（medium）、跨源 304 重验证绕过（medium）、tuple 头形式下重定向凭据剥离不全（medium）、缓存回放异常逃逸致进程终止（medium）、SRI 校验空白字符绕过（medium）。
- 其他修复：interim 1xx 响应放行、fetch abort 在 GC 后的传播、h2 GOAWAY 竞态重放、async iterable body 惰性读取等。
- 影响评估：PiSpider 经 Pi 的 provider HTTP 使用 undici，不直接使用缓存拦截器；修复方向均为收紧安全与错误处理，无预期功能破坏。
- 结论：随升级接受该补丁。来源：<https://github.com/nodejs/undici/releases/tag/v8.12.4>（2026-12-03 已读）。

## 7. 执行记录（2026-12-03）

1. **定位基线**：blobless 克隆上游全历史；CHANGELOG `[Unreleased]` 条目集指纹比对 → `282b01c80`（17/17 全等）。
2. **全量 diff**：本地 vs 基线，确认真实 delta = §2 的 12 个文件；p2/.pi/nix/.husky 差异为上游演进；ai providers/data 为生成数据。
3. **三方合并重放**：在基线上建 `pispider-delta` 分支（12 文件提交），`git rebase --onto v1.7.0`。**全部源码自动合并零冲突**，唯一冲突为 CHANGELOG（基线 unreleased 条目在 1.7.0 已成 1.6.0 发布段）；按上游惯例新建 `[Unreleased] / ### Added` 重插 2 条 PiSpider 条目。合并后健全性检查：0 冲突标记、6 个特征符号计数与合并树完全一致。
4. **镜像同步**：12 个上游包 + apps/p2、p2-mac、p3 + scripts、.github、.pi、.husky、nix + 根文件同步到本地；精确保留产品文件（`packages/pispider`、`apps/pispider-desktop`、`docs/`、`scripts/pispider-*.mjs`、`run-pispider.mjs`、`desktop-release.yml`、`run.*`、`PRODUCT_PLAN.md`、`PI_README.md`）与生成数据目录。根 `package.json`（name/description/author/version/check 注入/9 条 pispider 脚本）、`.gitignore`（产品块）、`AGENTS.md`（Repository Scope 节）按已知产品 diff 手工合并到 1.7.0 基底；`PI_README.md` = 产品头 + 1.7.0 上游 README；产品 `README.md` 不动。
5. **版本与依赖**：`npm run pispider:core-version -- 1.7.0`（launcher / prepare-packaged-runtime / packaged-runtime.cjs 三处一致）；`npm install --ignore-scripts`（373 包变更）；`npm run build` 全量成功（ai 构建自动 `generate-models` 重新生成模型数据）。
6. **上游漂移修复（cherry-pick，均为上游 main 在 v1.7.0 之后的官方修复）**：实时模型目录已移除 `claude-sonnet-4-5`、`zai-org/GLM-5.2-Fast`、`google/gemini-2.5-flash`，而 v1.7.0 的测试仍引用 → 根 tsc 报错。依次 cherry-pick：
   - `a5b95c121` fix(ai,coding-agent): update tests and defaults for removed catalog models（12-01，33 文件，含 model-resolver.ts 默认模型 1 行）
   - `1ee6281d5` fix(ai): Baseten test no longer names GLM-5.2-Fast（11-28，1 文件）
   - `255dfbaa1` test(ai): replace retired google/gemini-2.5-flash in OpenRouter tests（12-01，3 文件）
   三者均干净应用，与 delta 无交集。coding-agent 重建后 tsc 全绿。
7. **产品测试去硬编码**：launcher 测试 `describeLaunch` 断言与 packaged-runtime 测试的 `core-1.5.2` 路径改为动态引用 `CORE_VERSION`；`packaged-runtime.cjs` 导出 `CORE_VERSION`；prepare 脚本头注释改为 `core-<CORE_VERSION>` 泛化表述。
8. **五项验证（最终全绿）**：根 `npm run check` ✓；`npm run pispider:check` ✓；`npm run pispider:test` 60（59 过 1 跳过）✓；`node --test scripts/pispider-launcher.test.mjs scripts/pispider-migrate.test.mjs` 14/14 ✓；桌面 `npm test` 120（119 过 1 跳过，跳过项为真实 core 缓存集成用例，本机无缓存时按设计跳过）✓。
9. **产物**：1.7.0 基线 delta 补丁 + PR 草稿（`.artifacts/upstream-pr/`）；升级改动独立提交（上游包 + 锁文件 + delta + 漂移修复 + 产品测试修正），文档批次另行入库。

## 8. 打包 runtime 缺口（执行中发现，已修：本地构建覆盖）

- **机制**：`prepare-packaged-runtime.mjs` 把 `$PISPIDER_HOME/runtime/core-<CORE_VERSION>/`（npm 正式版安装缓存）整体复制进打包 staging。正式版**不含 §2 delta** → 修复前打包版的树切换（`navigate_tree`）与 MCP live 状态（`mcp_status`）实际不可用。开发态走本地 `packages/coding-agent/dist`（含 delta），故此前开发冒烟未暴露；当年打包只读冒烟也未覆盖这两条链路。
- **修复（2026-12-03，爸爸拍板方案 1）**：staging 复制缓存后，用本地构建的 `packages/coding-agent/dist` **整体替换**缓存包内 dist（先删后拷，避免正式版残留文件）；`node_modules` 依赖仍用正式版（本地与官方同 `CORE_VERSION`，依赖一致）。守卫：本地 dist 必须存在（否则提示先 `npm run build`）、本地 `packages/coding-agent` 版本必须等于 `CORE_VERSION`。
- **自动退休**：覆盖前检查正式版 `dist/modes/rpc/rpc-mode.js` 是否已含 delta 标记（`mcp_status`、`summaryEntryId`；上游 v1.7.0 两者皆无。`navigate_tree` 与上游扩展 hook 同名，不可作标记）；上游 PR 合并后正式版自带 delta，覆盖自动跳过，无需手工撤除。selfTest 增加标记校验，确保打包产物必含 delta。
- **验证**：真实安装 core-1.7.0 缓存（launcher install plan，130 包）→ prepare 脚本 staging + 覆盖 + 自检通过；staged CLI `--version` 实跑输出 1.7.0；桌面测试 120/120（原跳过的真实缓存集成用例现实际执行）；五项验证全绿。详见 acceptance §33。

## 9. 风险与回滚

- 三方合并的语义风险已由 tsc + 全部测试套件收敛；`session_start` 单次触发对桌面刷新时序的影响仍需真实会话手工回归（§10）。
- 回滚：`git revert` 升级提交 + `npm run pispider:core-version -- 1.5.2` + 重装运行缓存；旧缓存目录不自动删除，可保留作回退。漂移修复与产品测试修正随升级提交一并回滚。

## 10. 未做项

- 桌面手工冒烟：会话新建 / 切换 / fork（`session_start` 单次触发后的刷新时序）、MCP live 状态与待处理弹层、树切换 + 摘要、含图片长会话滚动性能、stop / reload 后无残留 bash 子进程。
- 打包冒烟：`dist:win` + 最小 PATH RPC ready + 预置 MCP 安装（§8 缺口已修，树切换 / MCP live 可纳入冒烟）。
- 真实端到端缺口（沿袭）：ask_user 真实模型整链、真实 Gist 上传、0.1.0→0.1.1 真实跨版本更新、真实资源管理器拖拽。
- PR 提交：材料已备，未向上游仓库做任何操作。