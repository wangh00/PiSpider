# 桌面自动更新

## 发布源

当前只使用 GitHub Releases，不引入对象存储或 CDN。

- 仓库：`https://github.com/wangh00/PiSpider`（public）。
- 发布 tag：`desktop-v<version>`，例如 `desktop-v0.1.1`。
- electron-builder publish provider：`github`，`owner=wangh00`，`repo=PiSpider`，`tagNamePrefix=desktop-v`，`channel=latest`。
- `tagNamePrefix` 只决定发布到哪个 tag；electron-updater 客户端仍按仓库的最新正式 release 取 `latest.yml`。因此桌面 release 必须是仓库当前最新的非 draft、非 prerelease release，不要在同一仓库发布更高优先级的其他 release。
- 默认创建 draft release；检查资产后再手动发布。自动更新只能看到已发布 release。
- 只发布 NSIS 安装包、`latest.yml` 和 `.blockmap`；portable 继续作为手动下载产物，不参与自动更新。

GitHub 在中国大陆没有稳定节点，自动更新失败时客户端必须保留“手动下载”入口。`gh-proxy`、`ghfast` 等公益加速只适合作为手动下载备用链接，不能作为正式更新 feed。

## 客户端

- 运行时依赖：`electron-updater@6.8.11`。
- 仅 Windows NSIS 安装版启用；开发模式、portable、非 Windows、缺少 `app-update.yml` 时禁用。
- `autoDownload=false`、`autoInstallOnAppQuit=false`、`allowPrerelease=false`、`allowDowngrade=false`。
- 启动后延迟 5 秒检查一次，之后每 6 小时检查一次；检查不阻塞窗口启动。
- 状态通过 `update:state` 推送，渲染层在输入区上方显示更新横幅：
  - `available`：版本、release notes、下载 / 手动下载 / 跳过此版本；
  - `downloading`：百分比、已下载 / 总大小、速度；
  - `downloaded`：重启并安装 / 手动下载；
  - `error`：手动检查或下载失败时显示错误文本、重试 / 手动下载；后台自动检查失败只写诊断日志，不弹横幅；
  - `installing`：等待应用重启。
- 跳过版本写入 `$PISPIDER_HOME/agent/desktop.json` 的 `updateSkipVersion`；新版本号不同会重新提示，手动检查会绕过跳过。
- 更新日志写到现有诊断日志，来源标记 `update`。

## 发布流程

1. 修改 `apps/pispider-desktop/package.json` 版本号，并同步需要随包升级的 core 版本。
2. 推送 `desktop-v<version>` tag。
3. `.github/workflows/desktop-release.yml` 在 `windows-latest` 上安装 npm 10.9.8、hydrate core 缓存、构建 NSIS，并通过 `electron-builder --publish always` 创建 draft GitHub Release。
4. 检查 release 资产至少包含：
   - 本地产物 `PiSpider Setup <version>.exe`；GitHub 安全资产名为 `PiSpider-Setup-<version>.exe`（`latest.yml` 使用后者）
   - `PiSpider Setup <version>.exe.blockmap`（或对应的安全名）
   - `latest.yml`
5. 手动发布 draft。未发布前客户端不会看到该版本。

## 灰度

`electron-updater` 读取 `latest.yml` 的 `stagingPercentage`。推荐 10% → 25% → 50% → 100%。

- 分桶按安装 ID 固定，不是每次检查随机。
- 提高比例会扩大 cohort；已进入 cohort 的用户保持。
- 已发布的坏版本不能靠“撤回”修复；必须发布更高版本覆盖，否则已经升到坏版本的用户不会再次收到更新。
- 灰度需要更新事件遥测才能判断成功率；当前只有本地诊断日志，没有匿名上报。

## 回滚

`electron-updater` 不负责安装后的健康检查或自动回滚。`allowDowngrade` 只用于 beta → stable 等频道切换，不是通用回滚。

当前先做手动回退基础：

- 保留上一版 NSIS 安装包；
- 设置页后续提供“回退上一版”入口，重新安装上一版，不删除 `$PISPIDER_HOME`；
- 更新前写 pending 标记，启动后检查主窗口和 Agent RPC 是否就绪；连续失败再提示回退。

应用完全无法启动时的自动回滚需要外部 watchdog，暂不实现。

## 尚未完成

- Authenticode 代码签名与发布者校验；
- 真实 `0.1.0 → 0.1.1` 端到端更新测试；
- 灰度发布 UI 与遥测；
- 自动健康检查 / 一键回退 UI；
- macOS / Linux 更新通道。
