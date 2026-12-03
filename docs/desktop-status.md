# PiSpider 桌面端开发状态（唯一入口）

更新时间：2026-12-03

本文是没有对话上下文的新会话接手本仓库的唯一入口：现状快照、接手指引、后续路线图、刻意不做清单。逐项能力四态对照见 [desktop-parity.md](desktop-parity.md)，验证记录见 [acceptance.md](acceptance.md)。

## a. 现状快照（截至 2026-11-25）

### 已落地能力

| 批次 | 内容 | 细节指针 |
| --- | --- | --- |
| 内置斜杠命令 | 24 个内置命令在发送前于桌面层本地拦截执行，支持带参形式与来源徽标；扩展 / 模板 / 技能命令数据来自 RPC `get_commands`，仍走 prompt 执行 | [commands.md](commands.md)「桌面内置斜杠命令」；[desktop-parity.md](desktop-parity.md) §5.1 |
| 黑白灰阶 UI | 亮 / 暗双主题；1px hairline 边框（亮 `rgba(0,0,0,0.06)`、暗 `rgba(255,255,255,0.08)`）；炭黑 / 雪白主按钮；辅助信息 11px、opacity 0.45；主窗口与二次窗口共用 `renderer/tokens.css` | [desktop-ui.md](desktop-ui.md) §4.2；截图目录 `docs/ui-refresh-2026-11-19/`（21 张，dark 11 / light 10） |
| Windows 打包 | electron-builder 26.18.0 精确锁版；NSIS 安装包 `PiSpider Setup 0.1.0.exe`、portable 单文件 `PiSpider Portable 0.1.0.exe` 与 `win-unpacked/` 解包目录；随包 launcher + core 1.5.2 runtime；三处 Agent 子进程 spawn 用 Electron 二进制 + `ELECTRON_RUN_AS_NODE=1`；最小 PATH（无系统 Node）冒烟 RPC ready；stdio MCP 读不到 npm CLI 时走中文降级；portable 已做只读 CDP 启动冒烟，未签名 | [development.md](development.md)「打包（Windows）」 |
| Windows NSIS 自动更新 | `electron-updater@6.8.11`；启动 5 秒后检查、之后每 6 小时；更新横幅、下载进度、跳过版本、手动下载兜底；GitHub Releases `desktop-v*` draft；自动检查失败静默，手动检查 / 下载失败才显示错误 | [desktop-update.md](desktop-update.md)；[acceptance.md](acceptance.md) §19 |
| 正确性补口 | 用户 / 助手 / 工具结果图片消息统一渲染；消息高度缓存版本 5 带内容指纹，正文变更即失效；独立“恢复会话”导航（`/resume` / `Ctrl+Shift+K`） | [desktop-ui.md](desktop-ui.md) §5；[acceptance.md](acceptance.md) §9 |
| 逐模型思考默认 | 模型弹层为当前模型选择启动默认档位，写入 `settings.json.modelThinkingLevels`；保存后重启 Agent 并同步当前会话，可清除回“跟随全局” | [desktop-parity.md](desktop-parity.md) §1；[acceptance.md](acceptance.md) §10 |
| 会话手动排序 | 侧栏“排序任务”模式：置顶 / 最近分组，拖动 ≡ 或 `Alt+↑/↓` 调整，展示序写入 `desktop.json.sessionOrder`，普通视图按该序展示，支持恢复默认 | [desktop-ui.md](desktop-ui.md) §5；[acceptance.md](acceptance.md) §11 |
| 高级 settings | 设置窗口“高级设置”卡：transport、HTTP proxy、shell path、defaultTools（纯名称 / `+` / `-`）、`sessionShareDestination`（auto / gist / radius）、compaction 开关与 token 参数；写用户级 `settings.json`，保存后重启 Agent，逐模型压缩覆盖保留 | [desktop-parity.md](desktop-parity.md) §6；[acceptance.md](acceptance.md) §12 / §20 |
| `@` 文件内容搜索 | 输入框 `@` 同时匹配文件路径和内容；内容命中显示行号与摘要，路径命中仍直接插入 `@相对路径`；优先 `git grep --untracked`，非 Git 目录回退有界扫描 | [desktop-parity.md](desktop-parity.md) §2；[desktop-ui.md](desktop-ui.md) §5；[acceptance.md](acceptance.md) §21 |
| 输入区文件附件 | 资源管理器拖入、`Ctrl+V` 粘贴文件或回形针选择任意文件，待发送区显示文件 chip（最多 8 个）；发送前复制到 `agent/attachments` 快照目录，prompt 使用快照路径，源文件移动 / 删除后仍可读；图片仍走 `prompt.images`（最多 4 张）；文件夹和不可读路径拦截，源文件失效时 chip 标记并阻止发送 | [desktop-parity.md](desktop-parity.md) §5；[acceptance.md](acceptance.md) §22 |
| `/ps` 子命令补全 | 输入框 `/ps ` 列出根命令，`/ps rules `、`/ps skills `、`/ps prompt `、`/ps task ` 等继续列二级动作；选择后把完整命令写回输入框，支持前缀过滤和 `Enter` / `Tab` 插入；表与扩展 `PS_COMPLETION_VALUES` 有同步测试 | [desktop-parity.md](desktop-parity.md) §2；[acceptance.md](acceptance.md) §25 |
| 自定义消息可见性 | Pi 自定义消息保留 `display` 语义：`display:false` 仍进入会话和模型上下文，但不进入桌面消息列表；可见自定义消息实时插入并按 `customType + timestamp` 去重 | [acceptance.md](acceptance.md) §26 |
| 工作区选择与会话分组 | 启动默认在 `$PISPIDER_HOME/workspace` 新建任务，不再自动恢复上次会话；左栏顶部工作区按钮切换当前目录，项目树每个项目右侧 `+` 在该项目新建会话，默认空间固定保留；输入框工作区胶囊保留同一选择能力；项目行按会话 header 的 `cwd` 分组，会话缩进挂在项目下，权限按实际工作区路径解析 | [desktop-parity.md](desktop-parity.md) §2 / §5；[acceptance.md](acceptance.md) §27 |
| 多项目工作区 | 项目树注册表写入 `desktop.json.projects`，支持重命名、上移 / 下移、项目级置顶、从项目树移除、单条 / 整体恢复、缺失目录重新绑定和项目名 / 路径筛选；目录不存在时标记并禁用切换 / 新建；重绑旧路径保留为 alias，历史会话继续归组；右栏代码与项目面板按当前工作区读取；项目信任按工作区路径保存，切换工作区后独立判断；会话搜索结果按项目分组 | [desktop-parity.md](desktop-parity.md) §2 / §4 / §6；[acceptance.md](acceptance.md) §28 |
| 工作区归档与项目名切换 | `desktop.json.archivedProjects` 保存归档项目；项目菜单提供归档 / 取消归档，当前工作区禁止归档；归档区可折叠，归档会话仍显示并按项目分组，搜索结果带“已归档”标签；非活动项目名点击直接切换工作区，当前活动项目名点击折叠 / 展开；状态弹层新增“MCP 待处理”，从 Agent live 状态列出失败 / 需重载 / 需登录服务器和连接错误 | [desktop-parity.md](desktop-parity.md) §2 / §4；[desktop-ui.md](desktop-ui.md) §5；[acceptance.md](acceptance.md) §29 |
| 会话归档与永久删除 | 会话行提供归档 / 取消归档，当前会话禁止归档；归档会话进入左栏独立“已归档会话”区，显示数量与常驻“全部删除”，不参与置顶和手动排序；打开归档会话自动取消归档；“全部删除”二次确认后永久删除归档 `.jsonl` 和附件快照，当前会话始终跳过，并清理置顶 / 手动序 / 权限 / 归档记录；`archivedSessions` 上限 500，重启保留 | [desktop-parity.md](desktop-parity.md) §2；[desktop-ui.md](desktop-ui.md) §5；[desktop-runtime-contract.md](desktop-runtime-contract.md)；[acceptance.md](acceptance.md) §30 |
| 对话中途询问用户选择 | `ask_user` 工具提供 2–6 个方向、可自定义输入；模型在多个可行路径会改变实现 / 范围 / 交付物时调用，`ctx.ui.select` 阻塞等待桌面选择框，结果作为 tool result 返回后继续当前回合；取消不猜测，只写当前分支 | [desktop-parity.md](desktop-parity.md) §5；[acceptance.md](acceptance.md) §23 |
| 危险操作守卫 | `tool_call` 在工具执行前拦截危险 shell 命令与受保护路径写入，弹“允许一次 / 本会话总是允许 / 阻止”；会话级缓存，无 UI 时默认阻止；`PISPIDER_GUARD=0` 可关 | [desktop-parity.md](desktop-parity.md) §5；[acceptance.md](acceptance.md) §24 |
| doctor 日志导出 | 状态窗口“导出诊断”生成脱敏文本报告：应用 / 运行时信息、环境诊断、最近 400 条运行时日志（agent stderr、runtime 状态与退出事件）；移除认证原始输出并屏蔽常见密钥形态 | [desktop-parity.md](desktop-parity.md) §6；[acceptance.md](acceptance.md) §13 |
| core 版本同步 | `scripts/pispider-version.mjs --check` 校验 launcher / packaged stager / desktop CORE_VERSION 三处一致；`npm run pispider:core-version -- <x.y.z>` 一次更新三处；根 `npm run check` 与 `pispider:check` 已接入；根 / 桌面 `package.json` 补 `author` | [desktop-parity.md](desktop-parity.md) §7；[acceptance.md](acceptance.md) §14 |
| 打包版 MCP npm | 构建时随包 npm 10.9.8 + 依赖与许可证；打包版安装优先由 `PiSpider.exe`（`ELECTRON_RUN_AS_NODE=1`）执行 `resources/npm/bin/npm-cli.js`，其次系统 PATH npm，均缺失时中文降级；`chrome-devtools-mcp` 可在无 Node/npm 的 PATH 下安装并连接 | [desktop-parity.md](desktop-parity.md) §7；[acceptance.md](acceptance.md) §15 |
| 会话树切换节点 | 会话树节点“切换到此节点”通过 RPC `navigate_tree` 在同一会话文件内移动 leaf；原分支保留，目标为用户消息时原消息回填输入框；切换前可选“摘要旧分支”，传 `summarize: true` 后再切换 | [desktop-parity.md](desktop-parity.md) §2；[acceptance.md](acceptance.md) §16 / §24 |
| MCP 逐工具调用态 | MCP 面板从 `tool_execution_start/update/end` 派生本次运行的逐工具状态：运行中 / 成功 / 失败 / 次数 / 耗时 / 最近错误；服务器声明的工具健康态仍缺上游字段 | [desktop-parity.md](desktop-parity.md) §4；[acceptance.md](acceptance.md) §16 |
| 自定义主题与动效 | 设置页“外观主题”卡导入 JSON 主题，支持亮 / 暗两套颜色 palette，只允许 22 个 `tokens.css` 颜色变量；导入后立即同步主窗口与二次窗口并持久化到 `desktop.json`，可一键恢复内置主题；两套 CSS 的硬编码动效时长统一收口到 `--motion-fast` / `--motion-base` / `--motion-panel` | [desktop-ui.md](desktop-ui.md) §4.2 / §5；[acceptance.md](acceptance.md) §17 |
| UI 组件测试与截图基线 | 主题卡抽成 `renderer/theme-card.js`，4 项 HTML 单测覆盖内置 / 自定义 / 单 palette / 转义；`ui:baseline` 用真实 `tokens.css` + `panel.css` 生成 5 张 Electron 截图（内置亮暗、自定义亮暗、360px 窄宽）及尺寸报告 | [desktop-ui.md](desktop-ui.md) §5；[ui-baseline/README.md](ui-baseline/README.md)；[acceptance.md](acceptance.md) §18 |

其余已落地能力（会话控制、模型 / 思考档位 / 会话权限、规则 / 技能 / 提示词 / MCP / 扩展管理、浏览器与代码页、上下文用量、provider OAuth 三家等）的逐项对照见 [desktop-parity.md](desktop-parity.md) §1–§6；UI 已落地清单见 [desktop-ui.md](desktop-ui.md) §5。

### 版本基线

| 项 | 基线 | 备注 |
| --- | --- | --- |
| Electron | 45.3.2 | `apps/pispider-desktop/package.json` devDependencies 精确锁版 |
| electron-builder | 26.18.0 | 同上 |
| Mermaid 裁剪运行时 | 12.3.0 | `vendor/mermaid`，仅保留 flowchart / sequence |
| Pi core | 1.7.0（v1.7.0 `fb0fe8235` + 上游 main 3 个漂移修复） | CORE_VERSION 三处：`scripts/pispider-launcher.mjs`、`apps/pispider-desktop/scripts/prepare-packaged-runtime.mjs`、`apps/pispider-desktop/packaged-runtime.cjs`；由 `npm run check:core-version` 校验一致；2026-12-03 升级入库（acceptance §32） |
| 本机 Node / npm | Node v22.23.2 / npm 10.9.8（本机实测） | engines 要求 `>=22.19.0`，满足；打包实例不依赖系统 Node |
| 桌面测试 | 120 tests / 119 pass / 1 skipped / 0 fail | `apps/pispider-desktop` node 测试，最近记录 2026-12-03（acceptance §32）；跳过项为真实 core 缓存集成用例（本机无缓存时按设计跳过） |
| 扩展包测试 | 60 tests / 59 pass / 1 skipped / 0 fail | `pispider:test`，最近记录 2026-12-03（acceptance §32） |

### 产物与 staging

- 安装包与便携版位于 `apps/pispider-desktop/release/`：`PiSpider Setup 0.1.0.exe`（156,720,837 字节，SHA256 `BD5895A5711084E34489E5A162BC1EF647FFC88EE7F8987F170BAAD369621FDA`）、`PiSpider Portable 0.1.0.exe`（129,586,621 字节，SHA256 `3954C025B9422C73C48BE9858F0E17EAD0AD165FCB8B182D5A99160112D22CA7`）、`win-unpacked/PiSpider.exe`（250,056,704 字节）；应用图标 `apps/pispider-desktop/build/icon.ico`（六尺寸）。三者均未签名。Windows NSIS 自动更新通道已接 `electron-updater@6.8.11`，发布源为 GitHub Releases（`desktop-v*` tag，默认 draft），更新提示、下载进度、跳过版本和手动下载兜底已实现；代码签名、自动回退、灰度遥测和真实跨版本更新未完成。安装包重建会改变哈希，`latest.yml` 以同一次构建的 SHA-512 为准。
- 打包 staging `apps/pispider-desktop/build/packaged/` 已清理；执行 `cd apps/pispider-desktop; npm run dist:win` 会经 `prepare:packaged` 幂等重建后再出包。
- 仓库已完成版本控制：`main` 分支初始化并推送到 `https://github.com/wangh00/PiSpider`（2026-11-20）；`release/`、`node_modules`、`dist/` 等仍在 `.gitignore` 内，不进入仓库。

## b. 新会话接手指引

### 阅读顺序

1. `AGENTS.md` — 仓库边界、代码质量、命令、依赖与 Git 硬规则。
2. 本文（`docs/desktop-status.md`）。
3. [desktop-parity.md](desktop-parity.md) — 桌面端与 CLI / runtime 逐项能力四态对照。
4. [development.md](development.md) — 环境准备、启动、打包、测试流程。
5. [desktop-ui.md](desktop-ui.md) — UI 信息架构、视觉基线与性能方向。
6. [commands.md](commands.md) — `/ps` 命令、`ps_task`、数据目录与环境变量速查。
7. [acceptance.md](acceptance.md) — 验证记录；先读最新条目（§32 上游 1.7.0 升级执行，2026-12-03；§31 批次入库与上游 1.7.0 评估，2026-12-03；§30 会话归档与永久删除，2026-11-25；§29 左栏归档、项目名切换与 MCP 待处理，2026-11-25；§28 多项目工作区与逐工作区信任，2026-11-24；§27 工作区与会话分组，2026-11-23；§26 自定义消息 `display:false` 可见性，2026-11-23；§25 `/ps` 子命令补全，2026-11-23；§24 危险操作守卫与会话树摘要，2026-11-23；§23 `ask_user`，2026-11-23；§21 `@` 内容搜索，2026-11-23；§20 `/share` 分享目的地，2026-11-23；§19 Windows NSIS 自动更新通道，2026-11-22；§18 Windows portable 与 UI 截图基线，2026-11-20；§17 自定义主题与动效统一，2026-11-20；§16 会话树切换节点与 MCP 逐工具调用态，2026-11-20；§15 打包版 MCP npm 方案，2026-11-20；§14 CORE_VERSION 同步与 author，2026-11-20；§13 doctor 日志导出，2026-11-20；§12 高级 settings，2026-11-20；§11 会话手动排序，2026-11-20；§10 逐模型默认思考档位，2026-11-20；§9 正确性补口与版本控制，2026-11-20），历史条目不作为现状依据。

补充参考：[architecture.md](architecture.md)（分层与 RPC 链路）、[desktop-runtime-contract.md](desktop-runtime-contract.md)（RPC 契约）、[apps/pispider-desktop/README.md](../apps/pispider-desktop/README.md)（Electron 运行链路与 IPC）、[pi-upstream-1.7.0-evaluation.md](pi-upstream-1.7.0-evaluation.md)（1.7.0 升级评估与执行记录、本地 core delta、打包 runtime delta 覆盖）。

### 环境事实

- 本机 Windows；Shell 为 PowerShell 7，Bash 工具不可用，命令示例按 PowerShell 写法。
- 仓库路径：`E:\mygit\SpiderBuddy`。
- 产品数据目录：`%USERPROFILE%\.pispider`（`$PISPIDER_HOME`）；Pi 配置 / 认证 / 模型 / 会话在其 `agent/` 子目录，与 `~/.pi` 隔离。复用既有 Pi 配置必须显式执行 `npm run pispider:migrate`，启动时不会静默复制凭据。
- 启动器通过 `PI_CODING_AGENT_DIR` / `PI_CODING_AGENT_SESSION_DIR` 指向上述隔离目录；环境变量全表见 [commands.md](commands.md)「环境变量」。

### 启动矩阵

| 方式 | 命令 / 入口 | 说明 |
| --- | --- | --- |
| 开发模式（Electron） | 仓库根 `npm run pispider:desktop` | 映射 `npm run start --workspace=pispider-desktop`（`electron .`）；首次需按 development.md §2 安装应用目录内 Electron |
| 便携版 | `apps/pispider-desktop/release/win-unpacked/PiSpider.exe` | 解包目录，随包 launcher + core runtime；已做只读 CDP 冒烟 |
| Portable 单文件 | `apps/pispider-desktop/release/PiSpider Portable 0.1.0.exe` | 单文件自解压到临时目录再启动，首次启动需等待解包；已做只读 CDP 冒烟，未签名 |
| 安装版 | `apps/pispider-desktop/release/PiSpider Setup 0.1.0.exe` 安装后启动 | NSIS 非 oneClick、可选安装目录；已完成 `/S` 静默安装 / 卸载冒烟，安装版启动与设置页加载正常；交互式向导尚未逐页点击 |
| CLI 对照 | 仓库根 `npm run pispider` | 非桌面入口，用于对照 CLI 行为 |

**单实例告诫**：CLI 与桌面共用同一份 `$PISPIDER_HOME` 配置与会话目录（含 `agent/desktop.json`），但不是同一进程；同一时间只应跑一个实例，避免并发写同一会话或配置文件造成覆盖。桌面第二实例启动会聚焦已有窗口。

### 检查与测试命令（五项）

最近一次记录见 acceptance.md §32（2026-12-03）；改动后应复跑：

| # | 命令 | 最近记录结果 |
| --- | --- | --- |
| 1 | 根目录 `npm run check` | exit 0 |
| 2 | 根目录 `npm run pispider:check` | exit 0 |
| 3 | 根目录 `npm run pispider:test` | 60 tests / 59 pass / 1 skipped / 0 fail |
| 4 | 根目录 `node --test scripts/pispider-launcher.test.mjs scripts/pispider-migrate.test.mjs` | 14/14 pass |
| 5 | `cd apps/pispider-desktop; npm test` | 120 tests / 119 pass / 1 skipped |

桌面端没有完整 UI 自动化测试；主题卡已有组件级 HTML 单测与 5 张截图基线，其余 UI 改动仍需实际启动 Electron 覆盖主窗口、输入框发送 / 停止、二次窗口与对应面板读写（[development.md](development.md) §8）。

### CDP 调试脚本

`scripts/pispider-desktop-debug.mjs` 是 dev-only 调试脚本，不进入打包产物；只暴露固定 renderer 操作，不提供任意 eval。

前置：在 `apps/pispider-desktop` 下以带 CDP 端口的实例启动：

```powershell
.\node_modules\electron\dist\electron.exe . --remote-debugging-port=9347
```

端口由环境变量 `PISPIDER_DEBUG_PORT` 覆盖，默认 9347；脚本从仓库根运行。根 npm 映射：`npm run pispider:desktop:debug` → `node scripts/pispider-desktop-debug.mjs`。

| 命令 | 作用 |
| --- | --- |
| `state` | 打印当前模型、思考档位、消息窗口和滚动状态 |
| `switch-session <session.jsonl>` | 切换到指定会话文件并打印结果状态 |
| `send <text>` | 把文本放入输入框并走正常 UI 路径发送；会调用当前真实模型，可能产生推理费用 |
| `inject-event <json>` | 向 renderer `handleEvent()` 喂一条 wire 级 Agent 事件 |
| `wait [timeout-ms]` | 等待 renderer 退出流式状态 |
| `help` | 显示帮助 |

### 仓库硬规则（指针）

以下为摘要，完整条文与例外以 `AGENTS.md` 为准：

- 产品代码只在 `packages/pispider` 与 `apps/pispider-desktop`；不修改 Pi core 包，产品功能走公开扩展 API。
- 外部依赖在 `package.json` 精确锁版；安装 / 水合用 `--ignore-scripts`，不跑生命周期脚本（除非明确允许）。
- 不主动 commit；lockfile 改动需 `PI_ALLOW_LOCKFILE_CHANGE=1` 才能提交。
- 提示、规则、Skill 和任务状态保持可见、可编辑、可审计；不写隐藏提示或绕过安全检查。

## c. 后续方向路线图

排序总述：P0 = 数据安全与高频核心体验正确性；P1 = 功能完整性与打包可维护性；P2 = 视觉打磨与对外分发基础设施。逐项阻塞判定与代码佐证见 [desktop-parity.md](desktop-parity.md) §7 与 [acceptance.md](acceptance.md)。

### P0：数据安全与高频核心体验

| # | 事项 | 状态 | 说明 |
| --- | --- | --- | --- |
| P0-1 | 建立版本控制 | 已完成（2026-11-20） | `.git` 已初始化，远程 `https://github.com/wangh00/PiSpider`，`main` 已推送 |
| P0-2 | 队列逐条删除 / 恢复 | 剩余 | 上游阻塞：RPC 仅有 `clear_queue`，缺 `get_queue` / `remove_queue_item` |
| P0-3 | UI 遗留正确性：图片消息渲染、内容变更但 id 不变时的缓存失效 | 已完成（2026-11-20） | 用户 / 助手 / 工具结果图片统一渲染；高度缓存升到版本 5 并带内容指纹，正文变更后自动失效重测 |
| P0-4 | `/resume` 独立会话导航 | 已完成（2026-11-20） | 独立“恢复会话”弹层，支持标题 / 路径 / 预览搜索、`↑↓` 与 `Enter` 切换；快捷键 `Ctrl+Shift+K` |

### P1：功能完整与打包维护

| # | 事项 | 阻塞依赖 | 理由 / 判定 |
| --- | --- | --- | --- |
| P1-5 | `/share` Radius artifact（分享目的地已接） | 部分完成：`sessionShareDestination` 已进高级设置，`auto` / `gist` 走私有 Gist，`radius` 明确报未接入；Radius artifact 仍阻塞上游 | 分享链路完整性 |
| P1-6 | 会话树节点删除 / 排序 | 排序已完成（2026-11-20）；切换节点已完成（2026-11-20）；节点删除上游阻塞：RPC 与 session-manager 均无 entry 删除 / 重排 API | 侧栏“排序任务”模式拖动或 `Alt+↑/↓` 调整，展示序持久化到 `desktop.json.sessionOrder`；会话树节点支持“切换到此节点”，通过 RPC `navigate_tree` 在同一会话文件内移动 leaf，原分支保留（`navigate_tree` 为本地 core delta，见 pi-upstream.md §3.9，升级需重放）；整文件删除已是桌面自有文件操作 |
| P1-7 | 逐模型思考档位 UI | 无（已完成 2026-11-20） | 模型弹层内选择当前模型启动默认档位，写 `settings.json.modelThinkingLevels`，保存后重启并同步当前会话；可清除 |
| P1-8 | 高级 settings：proxy / transport / shell / 细粒度 allowlist / compaction 参数 | 无（已完成 2026-11-20） | 设置窗口“高级设置”卡读写用户级 `settings.json`；保存校验 proxy / transport / shell / defaultTools / compaction，成功后重启 runtime 并保留会话；`compaction.modelOverrides` 原样保留，项目级同名键仍可覆盖 |
| P1-8b | MCP 单工具运行态订阅 | 桌面调用态已完成（2026-11-20）；服务器级 `mcp_status_changed` live state 已端到端落地；`McpLiveServerStatus` 仍无单工具运行 / 可用字段 | MCP 面板从 `tool_execution_start/update/end` 派生本次运行的逐工具调用态（运行中 / 成功 / 失败 / 次数 / 耗时）；服务器声明的工具健康态仍缺上游数据 |
| P1-9 | CORE_VERSION 1.5.2 三处同步升级流程 + 两个 `package.json` 缺失 `author` 的构建警告 | 无（已完成 2026-11-20） | 新增 `scripts/pispider-version.mjs`：`--check` 比对三处并接入根 `check` / `pispider:check`，`--set` 由 `npm run pispider:core-version -- <x.y.z>` 调用；根与桌面 package.json 已补 `author: wangh00` |
| P1-10 | 打包版 stdio 预置 MCP 的 npm 方案 | 无（已完成 2026-11-20） | A+B：构建时随包 npm 10.9.8（含依赖与 LICENSE），安装优先 `resources/npm/bin/npm-cli.js` + `ELECTRON_RUN_AS_NODE=1`，系统 PATH npm 兜底；无 Node/npm 的 PATH 下已实测安装 `chrome-devtools-mcp@1.13.0` 并连接 33 个工具 |
| P1-11 | doctor 日志导出 | 无（已完成 2026-11-20） | 状态窗口“导出诊断”写脱敏文本报告，含应用 / 运行时信息、环境诊断和最近 400 条 runtime 日志；导出前移除 auth 原始输出并做密钥形态屏蔽 |
| P1-12 | 多项目工作区：项目树持久化、右栏跟随、逐工作区信任 | 无（已完成 2026-11-24） | `desktop.json.projects` 保存项目树，支持重命名 / 排序 / 项目级置顶 / 移除 / 单条与整体恢复、缺失目录重绑、项目名或路径筛选；重绑保留旧路径 alias，历史会话继续归组；空项目显示占位；会话搜索按项目分组；右栏代码、Git 变更和项目文件读取按当前工作区；`projectTrust` 改为按工作区路径保存，runtime 启动按目标目录带 `--approve` / `--no-approve` |
| P1-13 | 桌面状态聚合与界面密度 | 无（已完成 2026-11-24） | 标题栏状态胶囊改为可点击弹层，聚合 Agent、工作区、会话、排队、MCP 和更新状态；`desktop.json.uiDensity` 支持舒适 / 紧凑，主窗口与二次窗口同步，设置页和命令面板都可切换 |

### P2：打磨与外部分发

| # | 事项 | 阻塞依赖 | 理由 / 判定 |
| --- | --- | --- | --- |
| P2-12 | 动效统一、自定义主题导入 | 已完成（2026-11-20） | 视觉打磨：设置页导入 JSON 主题（22 个颜色变量、亮 / 暗 palette、64 KB 上限），导入 / 恢复同步双窗口并持久化 `desktop.json`；两套 CSS 动效时长统一走 tokens |
| P2-13 | 代码签名与自动更新（electron-updater） | 自动更新通道已接（2026-11-22）；签名 / 回滚 / 灰度仍待做；真实跨版本更新由用户后续自测 | Windows NSIS 通过 GitHub Releases 更新：`electron-updater@6.8.11`、更新横幅、下载进度、跳过版本、手动下载兜底；draft release 由 `desktop-v*` tag 触发。签名、自动回退、灰度遥测和 `0.1.0 → 0.1.1` 端到端测试未完成 |
| P2-14 | macOS / Linux 包与 portable 单文件目标 | Windows portable 已完成（2026-11-20）；NSIS 已完成静默安装 / 卸载冒烟；Linux / macOS 待对应平台构建环境 | 跨平台分发；Windows x64 现有 NSIS + portable + win-unpacked |

## d. 刻意不做清单

当前阶段明确不做以下事项，口径以 [PRODUCT_PLAN.md](../PRODUCT_PLAN.md) §6「非目标」为准，本节仅列摘要：

- 不做独立逆向工具内核、执行沙箱和复杂证据平台；
- 不做本地 Web 控制台，桌面壳优先；
- 不实现底层 `web_hook`、`js_bundle`、`node_replay`；待桌面壳与通用 Agent 稳定后再评估 JS 逆向专用工具；
- 不把 PiSpider 做成 Pi 的 fork 补丁集合。

边界补充（根 `README.md` §边界）：不支持宿主补丁、隐藏提示注入、Workspace 基线移除、越狱、红队 Drill 或无边界执行；所有提示、规则、Skill 和状态保持可见、可编辑、可审计。

---

维护约定：行为或验收结果变化时，同步更新本文、[desktop-parity.md](desktop-parity.md) 与 [acceptance.md](acceptance.md)；不在文档记录 API Key、完整凭据或用户会话内容；测试使用临时会话与临时配置，结束后清理。
