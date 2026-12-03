# 桌面端与 CLI 能力对照

当前桌面端的整体状态、已落地能力和下一步顺序见 [desktop-status.md](desktop-status.md)。本表对照 CLI / Pi 运行时已有能力与桌面端的图形操作，按 `已接` / `部分` / `未接` / `不适用` 四态列出差异；斜杠命令的输入语法本身不单列，这里看的是命令背后的能力。

## 1. PiSpider 产品能力

| 能力 | CLI | Desktop | 状态 | 说明 |
| --- | --- | --- | --- | --- |
| 领域模式 | `/ps domain` | 设置 → 工作模式 | 已接 | `auto` / `js` / `app`，下一次对话生效 |
| 规则列表 / 新建 / 编辑 / 启用 / 停用 / 删除 | `/ps rules` | 规则窗口 | 已接 | 删除前备份 |
| 规则正文恢复默认 | `/ps rules reset <id>` | 规则窗口 → 重置 | 已接 | 恢复内置模板，保留名称和描述；执行前确认 |
| 技能列表 / 新建 / 导入 / 删除 | `/ps skills` | 技能窗口 | 已接 | 导入目录，删除前备份 |
| 提示词文件编辑 / 恢复默认 / 打开目录 | `/ps prompt files`、`reset` | 设置 → 提示词 | 已接 | 编辑 `core` / `workflow` / `js` / `app` |
| 查看最终装配后的完整提示词 | `/ps prompt show` | 设置 → 提示词 → 预览最终提示词 | 已接 | 用同一套 `composePrompt` 生成，显示字符数、启用规则和最近一次 `ps_task` 任务来源；可输入草稿消息重算领域路由 |
| 任务状态查看 | `/ps task status` | 会话窗口 → 任务状态 | 部分 | 只读展示阶段、目标、下一步等 |
| 任务状态重置 | `/ps task reset --yes` | 会话窗口 → 重置任务 | 已接 | 桌面先确认，再让 runtime 追加 `pispider-task-reset` 分支记录并清空任务状态；对话记录不删除 |
| 回退一轮 / 回到上一用户轮 | `/ps rewind once/round` | 会话窗口 → 回退上一轮 / 再回退一轮 | 已接 | `get_fork_messages` 取用户轮次，`fork` 创建新分支，原分支保留；执行前确认 |
| 回退一轮 / 回到上一用户轮（按消息选择） | `/ps rewind once/round` | 会话窗口 → 回退分支 | 已接 | 可选择任意用户消息创建分支；桌面没有 rewind 的 TUI 提示样式 |
| 重载 Agent 资源 | `/ps reload` | 顶部“重载 Agent” | 已接 | 技能 / 提示词变更后手动触发 |
| 统一状态摘要 | `/ps status` | 左栏 → 状态 | 已接 | 汇总模型、思考强度、权限、项目信任、会话、规则、技能、MCP、提示词字符数、领域模式和最近一次 `ps_task` 任务状态；项目级资源未信任时标注“未加载” |

## 2. 会话与上下文

| 能力 | Desktop | 状态 | 说明 |
| --- | --- | --- | --- |
| 新建会话 | 新建任务 | 已接 | `new_session`；启动默认在 `$PISPIDER_HOME/workspace`，新建时可通过工作区胶囊指定任意目录；cwd 变化时主进程重启 runtime 到目标目录再建会话 |
| 工作区选择 / 按文件夹分组 | 左栏顶部工作区按钮 + 项目树 + 输入框工作区胶囊 | 已接 | 顶部显示当前工作区名和 chevron，点击可切“默认空间 / 最近工作区 / 选择文件夹…”；每个项目行右侧 `+` 在该项目新建会话并自动展开；输入框胶囊保留同样的切换能力；选择文件夹后立即在该目录新建任务，当前会话保留；左栏按会话 header 的 `cwd` 分组，项目行显示文件夹图标、折叠箭头，会话缩进挂在项目下，默认空间始终保留；启动不再自动恢复上次会话。项目树注册表持久化到 `desktop.json.projects`，支持重命名、上移 / 下移、项目级置顶、归档 / 取消归档、移除、单条 / 整体恢复、缺失目录重绑和项目名 / 路径筛选；重绑保留旧路径 alias，历史会话继续归组；目录缺失时显示 `!` 并禁用切换 / 新建。非活动项目名点击直接切换工作区，当前活动项目名点击折叠 / 展开；项目 `⋯` 菜单管理重命名、置顶、归档、打开、排序和移除，当前活动工作区禁止归档 / 移除。归档项目进入可折叠“已归档”区，不参与置顶，展开后仍显示会话；顶部工作区菜单不列归档项目。会话搜索结果按项目分组，归档结果带“已归档”标签。 |
| 右栏跟随工作区 | 右栏代码 / 项目面板 | 已接 | 右栏代码面包屑根、Git 变更、项目文件读取、文件选择默认目录都取当前工作区；切换新会话或历史会话时广播 `workspace:changed`，主窗口清空旧代码标签和变更缓存，面板窗口重新读取 `app:info`；项目面板显示工作区与 `.pi` 路径。 |
| 最近会话切换 | 最近列表 | 已接 | 扫描 `$PISPIDER_HOME/agent/sessions` |
| 会话搜索 | 最近列表搜索框 | 已接 | 主进程扫描会话 JSONL，匹配标题、ID、目录、用户消息和助手消息正文；支持 `re:` 正则、引号短语、多 token 与“相关度 / 最近”排序，结果带 snippet 和匹配字段标签；单文件上限 8 MB，最多返回 80 条 |
| 会话重命名 | 会话窗口 → 重命名 | 已接 | 调用 `set_session_name`，主列表收到 `session_info_changed` 后刷新 |
| 会话删除 / 自定义排序 | 最近列表每项的删除按钮、置顶按钮、排序任务模式 | 已接 | 删除非当前会话；当前会话需先切换。会话行还提供归档 / 取消归档，归档会话进入左栏独立“已归档会话”区，不参与置顶和手动排序；归档区支持“全部删除”，二次确认后永久删除归档 `.jsonl` 和附件快照，当前会话始终跳过，并清理 `pinnedSessions` / `sessionOrder` / `sessionPermissions` / `archivedSessions`。置顶与手动排序均已接：侧栏“排序任务”支持拖动 `≡` 或 `Alt+↑/↓`，展示序持久化到 `desktop.json.sessionOrder`。 |
| 跨目录恢复会话 | 会话窗口 → 从其他目录恢复 | 已接 | 选择外部 `.jsonl`，校验后复制到当前 `sessions/`，再通过 `switch_session` 打开；同名文件自动加时间戳，不覆盖原文件 |
| 会话用量 / 成本 / token | 输入框模型名左侧上下文圆环 + 会话窗口 | 已接 | 输入框圆环按已用 token 比例填充并显示百分比，点击打开弹层显示上下文百分比 / 进度条、输入 / 输出 / Token 总量 / 成本，并支持手动刷新；会话窗口保留同一份统计。数据来自 `get_session_stats`，每轮结束和压缩结束后刷新，流式期间不逐 token 刷新。 |
| fork / clone / tree | 会话窗口 → 回退分支 / 复制会话 / 会话树 | 部分 | 已接 `get_fork_messages` + `fork`、`clone`、`get_tree`、`navigate_tree`；树节点支持“切换到此节点 / 从此分支 / 复制 / 标记”，切换通过 `navigate_tree` 在同一会话文件内移动 leaf，原分支保留，目标为用户消息时原消息回填输入框，主窗口会话区重载目标分支；“从此分支”仍创建新会话文件；节点删除 / 重排未接 |
| 手动压缩上下文 | 会话窗口 → 压缩上下文 | 已接 | 调用 `compact`；点击后先弹出可选“压缩说明”，非空时作为 `customInstructions` 传给 Pi，留空使用默认策略 |
| 自动压缩 / 自动重试 | 会话窗口 → 自动压缩 / 自动重试 / 中止重试 | 已接 | 自动压缩使用 `set_auto_compaction`；自动重试使用 `set_auto_retry`，状态从 `settings.json` 的 `retry.enabled` 读取；`abort_retry` 已接按钮 |
| 导出 HTML / JSONL | 会话窗口 → 导出 HTML / 导出 JSONL | 已接 | `export_html` 交给系统打开；JSONL 直接复制当前会话文件，不修改原会话，导出成功后可打开文件 |
| 分享会话 / 消息复制 | 会话窗口 → 分享会话；每条用户 / 助手消息右下角的悬浮「复制」 | 部分 | 每条用户消息和助手回复都可复制该条纯文本，按钮默认隐藏、鼠标悬停或键盘聚焦时出现；顶部不再常驻“复制最后回复”，最后一条助手回复通过 `/copy` 命令复制。`/share` 已接 GitHub 私有 Gist 路径：导出 HTML 后调用 `gh gist create --public=false`，生成 `https://pi.dev/session/<gistId>` 预览链接；需要本机 `gh` 登录，`PISPIDER_GH_BIN` 可指定路径；高级设置可写 `sessionShareDestination`，`auto` / `gist` 走 Gist，`radius` 明确报未接入、不静默回落，Radius artifact 仍待上游 |

## 3. 模型、推理与认证

| 能力 | Desktop | 状态 | 说明 |
| --- | --- | --- | --- |
| 默认 provider / 模型 ID / API Key | 设置 → 模型 | 已接 | 写 `auth.json` / `settings.json` / `models.json`，重启 runtime |
| 自定义兼容端点 | 设置 → 模型 | 已接 | 支持 OpenAI 兼容等协议 |
| 当前会话快速切模型 / 循环模型 | 输入框底部模型胶囊 | 已接 | 已接 `set_model` 和 `cycle_model`；模型多于 1 个时菜单标题显示“下一个”，循环遵守 Pi 的 scoped models；当前配置只有 1 个模型，循环按钮不显示 |
| 模型列表 / 搜索 / 作用域 | 输入框底部模型弹层 | 已接 | 输入框模型菜单使用 `get_available_models`，支持按名称 / provider / id 搜索；作用域通过“作用域设置”编辑，写入 `settings.json.enabledModels` 并重启 runtime；有作用域时菜单默认只显示 scoped 模型，可切“全部”。桌面保存为精确 `provider/id`，已有精确 `:thinking` 后缀会保留；逐模型默认思考档位在模型弹层内选择，写入 `settings.json.modelThinkingLevels`，保存后重启 Agent 并同步当前会话。 |
| 思考等级 / 循环思考等级 | 输入框底部思考强度 | 部分 | 已接 `set_thinking_level` 和 `get_available_thinking_levels`；菜单隐藏 `minimal`，显示“关闭 / 低 / 中 / 高 / 极高 / 最高”，多于 1 档时标题显示“下一个”循环 |
| OAuth 登录 / 登出 | 设置 → 模型 → 账号登录 | 已接 | Kimi For Coding（设备码）、OpenRouter（浏览器回调 + 授权码兜底）、OpenAI（ChatGPT 登录）；通过独立桥接进程调用 Pi `ModelRuntime.login/logout`，凭据写 `auth.json`，成功后重启 runtime 并恢复当前会话 |
| 凭据检查 / 连接测试 | 设置 → 检查配置 / 测试连接 / 测试推理 | 部分 | 可检查字段和 Key，通过 GET 模型列表验证端点和 Key，并用最小请求验证真实推理；测试推理会消耗少量额度 |

## 4. MCP、扩展、包与资源

| 能力 | Desktop | 状态 | 说明 |
| --- | --- | --- | --- |
| MCP server 添加 / 删除 / 列表 / 状态 | MCP 窗口 → 用户级 / 项目级 | 已接 | 已接用户级 `agent/mcp.json` 和项目级 `.pi/mcp.json` 的列表、增删改、启停、逐服务器检查和 stdio / HTTP 连接检查；已展示 tools/list 返回的工具名；项目级需要信任当前项目；OAuth 登录/登出已通过 `/mcp` 扩展命令接入 |
| 内置 MCP 预置目录 / 懒安装 | MCP 窗口 → 用户级 → 预置卡片 → 准备并启动 | 已接 | 预置清单在 `apps/pispider-desktop/catalog/catalog.json`，由 `mcp-catalog.cjs` 校验并归一化；当前保留 `chrome-devtools-mcp@1.13.0` 和远程 HTTP `context7`（`https://mcp.context7.com/mcp`）；`filesystem`、`memory`、`sequential-thinking` 已按必要性评估移除。MCP 条目支持 `transport`（`stdio` / `http`）、`package`、`url`、`headers`；HTTP 预置不要求 package，也不支持随包技能声明。未启动时卡头左侧显示名称、类型、状态，右侧同一行显示“准备并启动 / 说明”，包版本、接口地址、用途和运行要求在说明弹层，不写 `mcp.json`、不安装。参数化基础设施保留：MCP 条目可声明 `text` / `directory` 输入，`args` / `env` / `url` / `headers` 支持 `${WORKSPACE}`、`${PISPIDER_HOME}`、`${PISPIDER_AGENT_DIR}`、`${HOME}`、`${PATH_SEP}` 和 `${input.<id>}`，目录输入启动前展开 `~`、按工作区解析并校验存在；当前预置没有输入，后续带输入的条目先弹参数窗口。点击后 stdio 预置 npm 安装到 `agent/mcp-packages`、写入 `managedBy` / `catalogId`；HTTP 预置跳过安装，直接写入 `url` / `headers`。MCP 包内自带的 Skill 只保留在包内，不复制到 `~/.pispider/skills`。准备成功后 Agent 空闲时自动重载并检查，流式工作时提示手动重载；预置 MCP 用 Electron 自带 Node 24 启动；打包版安装优先用随包 `resources/npm` 的 npm 10.9.8，其次系统 PATH npm；项目级不显示预置目录；manifest 无效条目会在面板“目录 / 检查错误”中显示。桌面 `package.json.files` 已把 `catalog/**/*` 和加载器列入打包白名单。 |
| 用户技能目录 | 技能窗口 → 新建 / 导入 / 删除 | 已接 | 只管理 `~/.pispider/skills/<id>` 下的用户技能；MCP 包内 Skill 不复制、不显示为预置项 |
| MCP 重连 / 启用 / 禁用 / exposure | MCP 窗口 | 已接 | 启停、单服务器检查、检查连接、工具名展示、服务器级 `exposure`（codemode / deferred / direct / hidden）和逐工具启停列表已接；打开 MCP 窗口会自动检查当前作用域的全部服务器，也可手动“检查连接”；逐工具行由检查结果与已有 `toolExposure` 合并生成，复选框 + `direct` / `deferred` / `codemode` 下拉，未勾选保存为 `hidden`；单服务器热重连通过 `/mcp reconnect <name>` 接入；窗口级“重连 MCP”已移除，其重启和重检查职责并入“重载 Agent”；工具 chip 额外显示本次运行调用态：运行中 / 成功 / 失败、调用次数和耗时 |
| MCP OAuth 登录 / 登出 | MCP 窗口 → 服务器卡片 → 登录 / 登出 | 已接 | 通过 RPC `prompt("/mcp login|logout <name>")` 调用 Pi MCP 扩展；浏览器打开授权页，主窗口弹出输入框接收回填的 redirect URL；仅对无 Authorization 头的 HTTP 服务器显示 |
| 扩展（extension）加载 / 管理 | 左栏 → 扩展 | 已接 | 列出用户级 `agent/extensions`、项目级 `.pi/extensions` 自动发现文件、`settings.json` 显式路径和 4 个内置扩展；显示启用 / 停用 / 待项目信任 / 文件缺失状态；启停写入 `+path` / `-path` / `-builtin:<name>`，重载 Agent 后生效 |
| Pi package 安装 / 列表 / 移除 / 更新 / 过滤 | 左栏 → 扩展 → Pi packages | 已接 | 读取用户级 / 项目级 `settings.json.packages`，显示 source、scope、安装状态、版本、过滤条件；安装、更新、移除通过 Pi core CLI 执行，项目级写入 `.pi/settings.json`；不替代 `pi list` 的完整诊断输出 |
| 提示模板（prompt template） | 设置 → 提示模板 | 已接 | 用户级 `agent/prompts` 与项目级 `.pi/prompts`；列表、新建、编辑、删除（带备份）；模板以 `/name` 出现在命令面板，重载 Agent 后生效 |
| 自定义主题文件 | 设置 → 外观主题 | 已接（导入） | 支持导入 JSON 主题（亮 / 暗两套颜色 palette），导入后同步主窗口 / 二次窗口并写入 `desktop.json.customTheme`；可恢复内置黑白主题。没有主题目录、主题选择器或内置主题库；字体、圆角、阴影、动效不在主题文件范围 |
| 项目信任 / `.pi` 资源加载确认 | 设置窗口 → 项目信任 | 已接 | 切换“不加载 / 信任当前项目”，runtime 启动时按当前工作区查 `desktop.json.projectTrust[workspace]`，分别带 `--no-approve` / `--approve`；旧全局 `projectTrust: "trust"` 只兼容为信任仓库目录，其他工作区回落 `ask` |
| 扩展 UI（确认 / 输入 / 编辑器 / 选择） | 主窗口对话框 | 部分 | `confirm` / `input` / `editor` / `select` 已桥接，`notify` / `setStatus` / `setWidget` / `set_editor_text` 已接；`custom` 和 TUI 专属 UI 在 RPC 模式不可用 |

## 5. 工具、输入与队列

| 能力 | Desktop | 状态 | 说明 |
| --- | --- | --- | --- |
| 工具 allowlist / exclude / 禁用内置工具 | 设置 → 高级设置；输入框权限胶囊 | 已接（全局） | 高级设置 `defaultTools` 支持纯名称 / `+` / `-` 增删；输入框权限胶囊按会话提供“全部允许 / 只读 / 禁用工具”三档，只读使用 `--tools read,grep,find,ls --exclude-tools mcp__*`，禁用使用 `--no-tools`；会话级自定义 allowlist 已撤回 |
| Windows 桌面 Agent shell | Agent 工具集 | 已接 | `PISPIDER_DESKTOP=1` 且 active tools 含 `bash` 时，PiSpider 扩展在 `session_start` / `before_agent_start` 把 `bash` 替换为 `powershell`，系统提示引导模型使用 PowerShell；只读 / 禁用工具模式不触发。用户 `!` / `!!` 仍由 `user_bash` 扩展走 PowerShell，Pi 负责记录 |
| 对话中途询问用户选择 | Agent 工具 `ask_user` + 扩展 UI 选择框 | 已接 | 模型在两条以上可行方向且选择会改变实现、范围或交付物时调用；`ctx.ui.select` 阻塞等待桌面模态框，选中或自定义输入作为 tool result 返回后继续当前回合，取消不猜测；结果只写当前分支，不自动 fork |
| 危险命令 / 受保护路径确认 | 扩展 `tool_call` 守卫 + 现有选择框 | 已接 | `bash` / `powershell` 的递归删除、格式化、关机、`git reset --hard`、`git clean -fdx`、强制推送等，以及 `write` / `edit` 的 `.env`、`.git`、`node_modules`、`.ssh`、工作区外路径，执行前弹“允许一次 / 本会话总是允许 / 阻止”；会话级缓存，`PISPIDER_GUARD=0` 可关 |
| 消息与工具结果渲染 | 消息列表 | 已接 | Markdown 支持标题、段落、无序 / 有序列表、引用、表格、删除线、链接、行内代码、fenced code block 和常见语言关键字 / 字符串 / 数字 / 注释高亮；用户、助手和工具结果里的 image block 统一渲染为图片条（工具卡内为“图片”分区，仅有图片时摘要显示“N 张图片”）；每个用户回合内的工具结果 / shell 动作、运行中的工具和中间助手文字按原顺序收进一个可折叠回合卡，卡头显示“用时 X · N 个动作”或“正在运行 · 当前命令”，最终回复留在卡外可见，展开后逐条显示工具类型、摘要、参数、实时输出 / 结果和状态；Mermaid 代码块由裁剪后的本地 `mermaid@12.3.0` 运行时懒加载渲染，只保留 flowchart / sequence（含 flowchart-elk），失败时显示错误并展开源码，其他图类型给出明确不支持提示；打包只带 `vendor/mermaid`，排除完整 `node_modules/mermaid`；自定义消息保留 `display` 语义：`display:false` 不进入消息列表，但仍保留在会话和模型上下文；可见自定义消息按 `message_start` / `message_end` 去重后实时插入 |
| 权限作用域 | 输入框权限胶囊 | 已接 | 按会话文件路径写入 `desktop.json` 的 `sessionPermissions`，缺失时按会话 header 的 `cwd` 回退 `projectPermissions[工作区路径]`；切换会话时按目标会话权限重启 runtime；历史 `custom` 值按 `readonly` 处理 |
| `codemode` / `tool_search` | MCP 窗口 → 工具暴露 | 已接 | 服务器级 `exposure` 下拉和逐工具启停列表已接；未发现工具时提示先检查，未知工具仍可手动编辑 `mcp.json`。MCP 窗口通过 RPC `mcp_status` 读取扩展实际连接状态、失败原因和已发现工具；打开、检查后仍可全量刷新，连接中 / 已连接 / 失败等变化由 `mcp_status_changed` 会话事件推送并原地更新 |
| MCP live state | MCP 窗口 / 标题栏状态弹层 | 部分 | RPC `mcp_status` 返回 `servers / errors`：每个服务器含 `state`、`enabled`、`tools`、`hasResources`、`error`、`source`、`scope`、`transport`、`exposure`；面板显示“Agent 实时”或“离线检查”，配置已保存但 runtime 未加载的服务器显示“需重载 Agent”。扩展通过 `registerMcpStatusProvider` 的可选 `subscribe` 上报变化，`AgentSession` 转成 `mcp_status_changed` 事件，主进程推给 MCP 子窗口；重载 / 重连时无需手动检查。标题栏状态弹层通过 `resources:mcp-live-status` 读取同一快照，第 7 行汇总非 connected 服务器和 live errors。桌面主进程另从 `tool_execution_start/update/end` 派生逐工具本次运行调用态并附到服务器报告 `toolRuntime`，面板显示运行中 / 成功 / 失败 / 次数 / 耗时；这是调用记录，不是 MCP 服务器声明的工具健康态。Agent 未运行时回退到本地 stdio / HTTP probe |
| 排队 steer（运行中改方向） | 输入框底部提示 / Ctrl+Enter | 部分 | 运行中按 `Ctrl+Enter` 调用 RPC `steer` 插话；普通 Enter 仍按 `followUp` 排队；逐条队列查看已接，逐条删除未接 |
| 排队消息查看 / 清空 / 恢复到输入框 | 数量按钮 + 排队面板 + 清空按钮 | 部分 | 有 `queue_update` 数量、“N 条排队”面板、按插话 / 排队分组查看和逐项复制；清空调用 `clear_queue` 并把全部文本放回输入框；逐条删除需要上游 `get_queue` / `remove_queue_item` |
| `@` 文件搜索 / 补全 | 输入框 `@` 弹出项目文件候选 | 已接 | 输入框 `@` 会同时匹配路径和文件内容：路径命中直接显示相对路径，内容命中显示行号与摘要；扫描忽略 `.git` / `node_modules` / `dist` 等目录，内容搜索优先 `git grep --untracked`，非 Git 目录回退有界扫描；支持方向键、Enter/Tab 选择并插入相对路径 |
| 斜杠命令面板 / 命令输入 | 输入框 `/` 弹出命令 | 已接 | 24 个 TUI 内置命令在桌面本地拦截执行（见下表）；扩展、提示模板和技能命令通过 RPC `get_commands` 列出，仍经 prompt 原样执行；支持名称/描述过滤、方向键、Enter/Tab 插入；`/ps` 额外支持一级与二级子命令补全（如 `/ps rules `、`/ps prompt reset c`），其余命令参数仍需手输 |
| 文件拖入 / 粘贴 / 回形针选择 | 输入框待发送区文件 chip | 已接 | 支持从资源管理器拖入、`Ctrl+V` 粘贴文件或回形针选择任意文件；最多 8 个文件。发送前把文件复制到 `$PISPIDER_HOME/agent/attachments/<session-hash>/<batch>/`，prompt 使用快照绝对路径，源文件移动 / 删除后仍可读；单文件上限 256 MB、批次 512 MB，超限回退原路径并提示；源文件不可读时 chip 标记“源文件不可读”并阻止发送。快照按 7 天 mtime 清理，删除会话时清对应目录。 |
| 图片粘贴 / 拖入 / 发送 | 输入框粘贴 / 拖拽 / 回形针选图 | 部分 | 支持最多 4 张图片，发送为 RPC `prompt.images`；模型需开启图像输入；支持 png/jpg/gif/webp/bmp，单张上限 20 MB。图片和文件共用同一待发送区。 |
| 用户直接执行 `!` / `!!` shell | 输入框 `!` / `!!` | 已接 | 输入 `!` / `!!` 后通过 RPC `bash` 交给 Pi runtime 执行，结果记录为 `bashExecution` 消息并进入所属用户回合的展开动作行，可停止（`abort_bash`）。`!` 进入 Agent 上下文，`!!` 带 `excludeFromContext: true` 记录但不进入上下文。Windows 桌面且 `PISPIDER_DESKTOP=1` 时，PiSpider 扩展接管 `user_bash`，用 PowerShell 执行并仍由 Pi `recordBashResult()` 记录；macOS/Linux 走 Pi 默认 bash。 |
| 外部编辑器（`Ctrl+G`） | 无 | 输入框 `Ctrl+G` | 已接 | 把当前草稿写入临时 Markdown，使用 `PISPIDER_EDITOR` / `VISUAL` / `EDITOR`，Windows 默认记事本，macOS 默认 TextEdit；编辑器关闭后回填输入框 |

### 5.1 内置斜杠命令覆盖

TUI 内置命令共 24 个，桌面层在发送前本地拦截；下表按命令列出落地状态，能力背后的缺口仍以上方各表为准。

| 命令 | Desktop 落地 | 状态 | 备注 |
| --- | --- | --- | --- |
| `/settings` | 打开设置二次窗口 | 已接 | |
| `/model` | 无参打开模型胶囊菜单；有参 `provider/model` 走 `set_model` | 已接 | 格式非法 toast 报错 |
| `/tree` | 打开会话窗口查看会话树 | 部分 | 节点切换、从此分支、复制、标记已接；节点删除 / 重排未接 |
| `/thinking` | 无参打开思考强度菜单；有参 `set_thinking_level` | 部分 | 菜单隐藏 `minimal`；当前会话档位可切换，逐模型启动默认档位在模型弹层设置 |
| `/scoped-models` | 打开模型作用域编辑器 | 已接 | |
| `/export` | 无参导出 HTML；`.jsonl` / `.html` 路径导出 | 已接 | 可选绝对路径，其他扩展名报错 |
| `/import` | 文件对话框或指定路径导入 JSONL | 已接 | |
| `/share` | 分享到 GitHub 私有 Gist；高级设置可选 `auto` / `gist` / `radius` | 部分 | 目的地已接 `settings.json.sessionShareDestination`；`radius` 提示未接入，Radius artifact 仍待上游 |
| `/bug` | 浏览器打开 GitHub issue 新建页，预填描述与环境信息 | 已接 | |
| `/copy` | 复制最后一条助手回复到剪贴板 | 已接 | 无回复时 toast 提示 |
| `/name` | 有参 `set_session_name`；无参打开会话窗口提示重命名 | 已接 | |
| `/session` | 打开状态 / 会话信息窗口 | 已接 | |
| `/changelog` | 主窗口只读对话框渲染运行时 CHANGELOG | 已接 | 找不到文件时 toast 提示 |
| `/hotkeys` | 打开快捷键总览对话框 | 已接 | |
| `/fork` | 打开会话窗口提示分叉入口 | 部分 | 树节点切换 / 从此分支已接；节点删除 / 重排未接 |
| `/clone` | 复制当前会话并刷新列表 | 已接 | |
| `/trust` | 打开设置窗口提示项目信任位置 | 已接 | |
| `/login` | 打开设置窗口认证区域 | 已接 | `provider` 仅用于提示文案；真实账号授权完成待回归 |
| `/logout` | 打开设置窗口提示退出提供商 | 已接 | 不在主窗口直接删除认证，避免误删 |
| `/new` | 复用既有新建会话流程 | 已接 | |
| `/compact` | 调用 `compact`，非空说明作为 `customInstructions` | 已接 | Agent 运行中阻止 |
| `/resume` | 打开独立“恢复会话”导航（搜索、方向键、Enter 切换） | 已接 | 也可用 `Ctrl+Shift+K`；左栏搜索框仍提供全文搜索结果 |
| `/reload` | 复用顶部“重载 Agent”流程 | 已接 | |
| `/quit` | 退出应用，走既有 `before-quit` 清理路径 | 已接 | |

仍未覆盖、需上游或后续版本补齐的项：

- 队列逐条删除：需要上游新增 `get_queue` / `remove_queue_item` RPC（见排队两行）。
- `/share` 的 Radius artifact 路径；分享目的地设置已接（`auto` / `gist` 走 Gist，`radius` 明确报未接入）。
- 会话树节点删除（无 entry 删除 / 重排 API）；会话列表手动排序已接。

## 6. 运维与高级设置

| 能力 | Desktop | 状态 | 说明 |
| --- | --- | --- | --- |
| Pi 高级 settings | 设置 → 高级设置卡：transport、HTTP proxy、shell path、defaultTools、compaction 开关与 token 参数 | 已接 | 写用户级 `settings.json`，保存后重启 Agent；compaction `modelOverrides` 原样保留；项目级 `.pi/settings.json` 仍可能覆盖 |
| doctor / 诊断日志 | 状态 → 环境诊断 | 部分 | 通过 Pi core CLI 检查版本、当前 provider / model 的认证状态、`pi list` 的 package 声明，并汇总 Node / Electron、配置文件、项目资源与权限；“导出诊断”写脱敏文本报告，含应用信息、环境诊断和最近运行时日志；仍不提供网络诊断或 `pi doctor` 的完整检查项 |
| Pi / 包更新 | 无 | 部分 | Windows x64 由 electron-builder 26.18.0 产出 NSIS 安装包 `PiSpider Setup <version>.exe`（非 oneClick、perMachine=false）与 portable 单文件 `PiSpider Portable <version>.exe`；NSIS 已完成 `/S` 静默安装 / 卸载冒烟，安装版启动与设置页正常；`win-unpacked/PiSpider.exe` 与 portable 均经隔离 `PISPIDER_HOME` + CDP 只读冒烟验证；应用图标接入 `build/icon.ico`。Windows NSIS 自动更新已接 `electron-updater@6.8.11`：GitHub Releases（`desktop-v*` tag，draft）、更新横幅、下载进度、跳过版本和手动下载兜底。未做：代码签名、自动回退、灰度遥测、macOS / Linux 目标；真实跨版本更新由用户后续自测；交互式安装向导尚未逐页点击，portable 首次启动需等待自解压 |
| print / JSON / RPC / SDK 模式 | 不适用 | 不适用 | 桌面本身通过 RPC 驱动 runtime，不需要给用户暴露这些 CLI 输出模式 |
| TUI 键位 / terminal 配置 | 不适用 | 不适用 | 桌面使用自己的快捷键，不复制终端 TUI |

## 7. 建议顺序

**已落地**

- 扩展 UI 桥：`confirm` / `input` / `editor` / `select` 对话，`notify` / `setStatus` / `setWidget` / `set_editor_text` / `setTitle`。
- MCP 配置：左侧 `MCP` 窗口支持用户级 `agent/mcp.json` 和项目级 `.pi/mcp.json`，支持 stdio/HTTP 添加、编辑、删除、启停、逐服务器检查和 stdio / HTTP 握手检查；检查成功会显示 tools/list 返回的工具名。项目级需要信任当前项目后才会被 runtime 加载。
- 提示词组件：`core` / `workflow` / `js` / `app` 编辑、恢复默认、最终提示词预览。
- Pi 提示模板：设置窗口列出用户级 `agent/prompts` 和项目级 `.pi/prompts` 的 Markdown 模板，支持新建、编辑、删除（备份到 `$PISPIDER_HOME/backups/prompt-templates`）；创建 `user-smoke` 后重载 Agent，`get_commands` 返回 `source: "prompt"` 的 `user-smoke`，删除并清理测试备份。
- 浏览器导航：右栏浏览器增加后退、前进、刷新/停止和地址栏同步。
- 队列：显示数量、清空并放回输入框；停止会先清空排队再 abort。
- 会话：输入框模型名左侧显示上下文圆环与用量弹层，会话窗口保留同一份统计；提供手动压缩、重命名、回退分支、回退上一轮 / 再回退一轮、复制会话、会话树、导出 HTML、导出 JSONL、自动压缩、自动重试和中止重试；最近列表支持删除非当前会话。模型、思考强度和权限统一在输入框底部，会话窗口不再重复控件。
- 输入框：输入 `/` 弹出命令面板；24 个内置命令在桌面本地拦截执行，扩展 / 模板 / 技能命令数据来自 RPC `get_commands`，支持过滤、方向键、Enter/Tab 插入；`/ps` 支持一级与二级子命令补全；RPC 命令仍通过 prompt 执行。
- 输入框底部控制：模型胶囊直接打开模型和思考强度菜单，权限胶囊按当前会话切换“全部允许 / 只读 / 禁用工具”。权限切换会重启 runtime 并恢复当前会话，切换会话时按目标会话权限重启；只读模式使用 `--tools read,grep,find,ls --exclude-tools mcp__*`，禁用工具模式使用 `--no-tools`。会话级自定义 allowlist 已撤回。
- 直接 shell：输入框 `!` / `!!` 由桌面主进程在本机 shell 执行，结果进入所属用户回合的展开动作行并支持停止；`!!` 会去掉前缀后执行。当前不写回 Agent 上下文。
- 回复：用户和助手消息都可在悬停 / 聚焦时从消息右下角复制；顶栏不再提供“复制最后回复”。
- 模型配置：设置窗口新增“检查配置”“测试连接”和“测试推理”；测试连接请求模型列表验证端点和 Key，支持点击发现的模型填入模型 ID；测试推理发送一条最小请求并显示模型返回文本，会消耗少量推理额度。Anthropic Messages 的接口地址会自动规范为服务根地址，避免 SDK 拼出 `/v1/v1/messages`。已保存模型以列表展示，可编辑推理模型、图像输入、上下文窗口和最大输出。
- 项目信任：设置窗口可切换“不加载 / 信任当前项目”，按当前工作区写入 `desktop.json.projectTrust[workspace]`；runtime 启动时按目标工作区取信任状态，信任后带 `--approve`。旧全局 `projectTrust: "trust"` 只兼容为信任仓库目录。
- 多项目工作区：项目树注册表持久化 `desktop.json.projects`，支持重命名、上移 / 下移、项目级置顶、移除、单条 / 整体恢复、缺失目录重绑和项目名 / 路径筛选；重绑保留旧路径 alias，历史会话继续归组；空项目显示占位，会话搜索按项目分组；右栏代码 / 项目面板、Git 变更与项目文件读取跟随当前工作区；切换工作区时主窗口和二次窗口都收到 `workspace:changed` 并重载。
- 桌面打磨：标题栏状态胶囊改为可点击聚合弹层，汇总 Agent、工作区、会话、排队、MCP 和更新状态；`desktop.json.uiDensity` 支持舒适 / 紧凑，主窗口与二次窗口同步，设置页“界面密度”和命令面板都可切换。
- 二次窗口：规则 / 技能 / 设置 / MCP / 扩展 / 项目 / 会话 / 状态统一为标题与元信息同排、单行状态摘要、四列数值条和分区卡；规则 / 技能 / MCP 空态收起顶部重复按钮。窗口放大到 1000–1060px 宽并相对主窗口居中，按显示器可用区域收缩；设置页模型卡去掉重复 eyebrow 和“连接参数”，文件目录两列；MCP 已连接工具只展示前 10 个并显示 `+N`。

**P0：数据安全与高频核心体验**

1. 建立版本控制：已完成。`.git` 初始化，远程 `https://github.com/wangh00/PiSpider`，`main` 已推送（2026-11-20）。
2. 队列逐条删除 / 恢复：当前为只读查看、逐项复制和全部清空降级；阻塞于上游 `get_queue` / `remove_queue_item` RPC 缺口。
3. UI 遗留正确性：已完成。图片消息（用户 / 助手 / 工具结果）统一渲染；高度缓存版本 5 带内容指纹，正文变更后失效重测。
4. `/resume` 独立会话导航：已完成。独立“恢复会话”弹层，支持搜索与键盘切换（`Ctrl+Shift+K`）。

**P1：功能完整与打包维护**

1. `/share` Radius artifact：分享目的地设置已完成（`sessionShareDestination` 写入高级设置；`auto` / `gist` 走私有 Gist，`radius` 明确报未接入、不回落）；Radius artifact 生成 / 发布路径仍阻塞上游。
2. 会话树节点删除 / 排序 / 切换：排序已完成（侧栏“排序任务”模式，拖动或 `Alt+↑/↓` 调整，展示序持久化 `desktop.json.sessionOrder`，复用置顶分组，不写上游会话文件）；切换节点已完成（树节点“切换到此节点”调用 RPC `navigate_tree`，在同一会话文件内移动 leaf，原分支保留；用户消息目标会把原消息回填输入框；切换前可选“摘要旧分支”，传 `summarize: true` 并等待摘要后再切换）；分支节点删除仍阻塞上游 entry 变更 API / RPC；整文件删除是桌面自有文件操作。
3. 逐模型思考档位 UI：已完成。模型弹层内为当前模型选择启动默认档位，写 `settings.json.modelThinkingLevels`（精确 `provider/modelId`），保存后重启 Agent 并把当前会话同步到该档位；可清除回“跟随全局”。
4. 高级 settings（proxy / transport / shell / 细粒度 allowlist / compaction 参数）：已完成。设置窗口“高级设置”卡读写用户级 `settings.json`：`transport`、`httpProxy`、`shellPath`、`defaultTools`（纯名称 / `+` / `-` 语义）与 `compaction.enabled` / `reserveTokens` / `keepRecentTokens`，保存后重启 Agent；`compaction.modelOverrides` 保留。项目级 `.pi/settings.json` 仍可覆盖同名键。
5. MCP 单工具运行态：桌面调用态已完成（主进程从 `tool_execution_start/update/end` 派生，面板显示运行中 / 成功 / 失败 / 次数 / 耗时，附到 `mcp_status` 报告的 `toolRuntime`）；服务器级连接 live state 已接（RPC `mcp_status` 快照 + `mcp_status_changed` 推送原地更新）；服务器声明的单工具健康 / 可用状态仍缺上游数据，`McpLiveServerStatus.tools` 仍仅为工具名数组。
6. CORE_VERSION 三处同步升级流程（`scripts/pispider-launcher.mjs`、`apps/pispider-desktop/scripts/prepare-packaged-runtime.mjs`、`apps/pispider-desktop/packaged-runtime.cjs`）与两个 `package.json` 缺失 `author` 警告：已完成（2026-11-20）。新增 `scripts/pispider-version.mjs --check` / `--set`，根 `npm run check` 与 `pispider:check` 均校验三处一致；升级用 `npm run pispider:core-version -- <x.y.z>`。根与桌面 `package.json` 补 `author: wangh00`。
7. 打包版 stdio 预置 MCP 的 npm 方案：已完成（2026-11-20）。采用 A+B：构建时把 npm 10.9.8 复制到 `resources/npm`，安装时优先用 `PiSpider.exe` + `ELECTRON_RUN_AS_NODE=1` 执行 `resources/npm/bin/npm-cli.js`；随包 npm 缺失时回退系统 PATH npm；两者都没有时返回中文降级。`electron-builder.yml` 单独复制 `npm/node_modules`，绕开 extraResources 对根级 `node_modules` 的默认排除。
8. doctor 日志导出：已完成（2026-11-20）。状态窗口“导出诊断”生成脱敏文本报告，包含应用 / 运行时信息、环境诊断和最近 400 条运行时日志；日志来自 agent stderr、runtime 状态与退出事件。报告导出前移除认证原始输出，并屏蔽常见 API Key / Bearer / token 形态；仍不包含网络诊断或 `pi doctor` 的完整检查项。

**P2：打磨与外部分发**

1. 动效统一、自定义主题导入：已完成（2026-11-20）。自定义主题由设置页导入 JSON，支持亮 / 暗两套颜色 palette，只允许 22 个 `tokens.css` 颜色变量；导入后立即同步主窗口与二次窗口并持久化 `desktop.json.customTheme`，可一键恢复内置主题。两套 CSS 的硬编码动效时长与缓动曲线已收口到 `--motion-*` / `--ease-*` token。
2. 代码签名与自动更新：Windows NSIS 自动更新通道已接（2026-11-22，`electron-updater@6.8.11` + GitHub Releases + 更新横幅 / 下载进度 / 跳过版本 / 手动下载兜底）；代码签名、自动回退、灰度遥测仍待做；真实跨版本更新由用户后续自测。
3. macOS / Linux 包与 portable 单文件目标：Windows x64 portable 单文件已完成（2026-11-20），已用隔离 home + CDP 只读冒烟；Linux / macOS 仍需对应平台构建环境，未开始。

排序理由：P0 = 数据安全 + 高频核心体验正确性；P1 = 功能完整性与打包可维护性；P2 = 视觉打磨与对外分发基础设施。

刻意不做：内置 `web_hook` / `js_bundle` / `node_replay` 仍留给桌面壳完成之后；当前只按通用 Agent + MCP/Computer Use 的路线补齐。
