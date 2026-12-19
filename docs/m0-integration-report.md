# Echelon — M0 接入验证报告

- 日期：2026-12-19（Asia/Shanghai）；分层重构复核：2026-12-20（Asia/Shanghai）
- 运行环境：DSH `0.3.0-rc.2`（本地运行）
- 插件：`@local/echelon` `0.1.0`（本地 link 安装；本报告已脱敏本机路径与会话标识）
- 安装结果：`plugin_manager.install_bundle` → `application: applied`，`enabled: true`
- 验证性质：M0 技术接入 spike；Host 链路与 Client 槽位已完成实测；浏览器视觉、点击流程与已认证 HTTP 联调仍需实机确认

## 1. 总体结论

M0 的 Host 链路已在**当前 Echelon 插件**上跑通：storage domain `echelon`、常驻指挥官 Agent 会话、`echelon_ping` 自定义工具、`followup`/`whenIdle`、assistant 文本与 token usage 读取均已实际执行成功。

Client 侧在安装检查中确认 `sidebar.panellist` 的 `echelon`（order 32）与 `main` 的 key `echelon` 均处于 `active: true`；完成一次 bundle 禁用/启用重载后，侧栏仍只有新的 `echelon` 项（旧 M0 项已移除）。导航与主面板的实际视觉、点击交互尚待浏览器中手工确认。

旧 M0 插件、旧 M0 storage domain 文件与旧测试会话已从本地 profile、存储目录与 sessions 目录清理；旧 M0 项目目录也已删除。

## 2. 验证结果

| 项目 | 结果 | 证据 |
|---|---|---|
| 本地 bundle 安装 | 通过 | Plugin Manager 返回 `application: applied`；profile dependencies 出现 `@local/echelon`（本地 link）；bundle 列表加入 `@local/echelon`，enabled |
| 旧 M0 清理 | 通过 | 移除旧 bundle 后重新安装/保留 `@local/echelon`；旧 storage 文件、旧测试会话目录、旧项目目录均已验证不存在 |
| Client 槽位注册（安装检查） | 通过 | 实时 Client Slots：`sidebar.panellist` 中 `echelon`（order 32）`active: true`；`main` key `echelon` `active: true` |
| Client 槽位注册（重载后） | 通过 | bundle 禁用/启用后实时查询 `sidebar.panellist`：只有内置项、code-insight 与 `echelon`，`echelon` 仍 `active: true` |
| Storage Domain | 通过 | `echelon` v1 已在本地 DSH 存储中创建；`global.bootCount` 1 → 2（一次禁用/启用重载）；`kv.m0_boot`、`kv.m0_selftest` 写入成功 |
| 指挥官 Agent 会话 | 通过 | Session ID 由插件持久化（不公开）；使用默认模型选择 `deepseek-account / deepseek-flash / reasoningEffort=max`；`agentPreset: standard` |
| 会话持久化 | 通过 | 一次 bundle 禁用/启用后 `commanderSessionId` 保持不变；`lastSelfTest` 保留且未被重复执行；`bootCount` 从 1 变为 2 |
| 项目路径迁移 | 通过 | 项目迁移到新路径并重新安装后，profile link 指向新路径；`bootCount` 2 → 3；Session ID 与自检结果保持不变；`sidebar.panellist` 的 `echelon` 仍 active |
| 分层重构后重载 | 通过 | Core 与 DSH 存储/harness/前端适配器拆分后执行 bundle 禁用/启用；`@local/echelon` row 仍 active；`bootCount` 3 → 4，Session ID 与自检结果保持不变；已核对 `echelon` storage JSON |
| Core 单元测试 | 通过 | `test/core/` 下 10 个 `node:test` 用例通过：领域模型（7+3 天赋与默认规则）、Core 指挥官服务（自检、对话、校验、无默认模型、恢复）与架构边界检查 |
| 每 Agent 上下文/工具 | 通过 | Session `request/header` 的 `tools` **仅包含 `echelon_ping`**；model 配置为 `deepseek-account / deepseek-flash / reasoningEffort=max / maxTokens=256000`；system message 包含 Echelon M0 自检指挥官 section；证明 `agentPresets.resolve` + `agentPresets.mount` + `tools.register` + `tools.restrict({ allow: [] })` 组合生效 |
| 自动自检（真实模型） | 通过 | `lastSelfTest.ok: true`；`source: auto`；`reply: "pong: m0-self-test"`；`toolNames: ["echelon_ping"]`；usage 合计 `inputTokens 2708 / outputTokens 83 / cacheReadTokens 2304 / totalTokens 5095`（两个 assistant 回合分别为 2534 与 2561 tokens） |
| 工具调用与回合结束 | 通过 | Session 事件含 `tool/call`（`echelon_ping`，参数 `{\"message\":\"m0-self-test\"}`）、`tool/result`（`pong: m0-self-test`）与 `turn/end`（`completed`） |
| 内部 Session 隐藏（A-6） | 数据层通过 | DSH Workspace 注册表不包含该 Session；Session 文件保存在 DSH 本机 sessions 目录（路径不公开）。完整 UI/Session 列表的视觉确认仍待手工完成 |
| 语法与 schema 检查 | 通过 | `index.js`、`client.js`、`src/core/echelon-core.js`、`src/adapters/dsh/harness.js`、`store.js`、`store-schema.js`、`frontend.js` 通过 `node --check`；Core 与 DSH 模块可导入；domain 名为 `echelon`、版本 1、工具名为 `echelon_ping`；`icon.svg` XML 解析通过 |
| Host HTTP 路由 | **待验证** | M0 已注册 `GET /api/echelon/state`、`POST /api/echelon/chat`、`POST /api/echelon/self-test`；当前没有浏览器控制/认证调用入口，尚未通过真实 HTTP 请求访问 |
| 浏览器面板视觉与点击 | **待手工确认** | Client 模块已加载且槽位 active，但当前环境无法点击或截图；尚未在真实面板中观察新图标/文案、点击“运行指挥官自检”或发送对话 |

关键持久化结果（节选，重载后）：

```json
{
  "unit": { "name": "echelon", "version": 1 },
  "global": {
    "schemaVersion": 1,
    "bootCount": 4,
    "commanderSessionId": "<redacted>",
    "lastSelfTest": {
      "ok": true,
      "source": "auto",
      "reply": "pong: m0-self-test",
      "toolNames": ["echelon_ping"],
      "usage": {
        "inputTokens": 2708,
        "outputTokens": 83,
        "cacheReadTokens": 2304,
        "cacheWriteTokens": 0,
        "reasoningTokens": 0,
        "totalTokens": 5095
      },
      "error": null
    }
  }
}
```

Session 关键片段：

```json
{
  "type": "request/header",
  "data": {
    "header": {
      "config": {
        "provider": "deepseek-account",
        "model": "deepseek-flash",
        "reasoningEffort": "max",
        "maxTokens": 256000
      },
      "tools": [{ "name": "echelon_ping" }]
    }
  }
}
```

## 3. M0 实测发现与后续技术影响

1. **必须在 setup 中挂载 preset。** 直接 `agents.create` 不会自动获得工具根/标准上下文；M0 采用 `agentPresets.resolve()` + `agentPresets.mount(agentCtx, presetId)`。这也让 Session 记录了 `agentPreset: standard`。
2. **工具白名单可用。** `tools.register` 注册本插件工具后，`tools.restrict({ allow: [] })` 让实际发给模型的 `request/header.tools` 只剩 `echelon_ping`。后续按执行天赋决定工具集与白名单的路线可沿用。
3. **`workingDirectory.defaultDirectory` 不是当前工作区目录。** 本次 Session 的 cwd 是 DSH profile 目录（本机路径不公开），不是项目工作区。M0 不需要具体工作目录；M1 创建行政官/执行者时必须显式指定树/任务工作目录，不能直接把这个 fallback 当作树目录。
4. **内部 Session 也会触发 Session 标题 LLM。** Session 日志出现 `session/title` 与 `session/title-llm-request` 事件；同时 standard preset 注入了 root-agent、skills 等常规上下文。这些额外调用目前不在 `lastSelfTest.usage` 内。M1 做 token 记账前，需要决定使用更专用的 preset、关闭内部 Session 标题生成，或单独记账。
5. **M0 只实现指挥官接入。** 当前服务只管理一个常驻的面向主人公会话；行政官分身、执行者、监察员、任务树、语义盲审/结构检查、复盘均未实现。角色与天赋是设计基线，不是 M0 已实现能力。
6. **本报告的恢复验证是 bundle 重载级验证。** 已确认禁用/启用后 Session ID、storage 与自检结果保持；尚未在恢复后的 Agent 上执行一次新的模型回合（需要浏览器内点击或额外启动探针）。因此“重载后可继续对话”目前是强推断，不是最终实机点击证据。
7. **浏览器中尚未验证新图标/文案的真实渲染。** 旧的 M0 组件结构与交互修复被原样保留，但 Echelon 改名后的视觉仍要人工打开面板确认。

## 4. UI/UX 变更摘要

- 产品标题、侧栏名与 locale 元数据改为 **Echelon**；面板文案改为“主人公 / 指挥官”，并增加“运行指挥官自检”“与指挥官对话”等表述。
- 新图标：36×36 透明 SVG 的蓝色三层上升折线（Echelon 层级/梯队意象）；Client 内使用同构的 `currentColor` 图形。
- Client 内部标识改名：模块 id `@local/echelon`、panel id `echelon`、namespace `echelon`、API 前缀 `/api/echelon/`、CSS 前缀 `dsh-ec-`。
- 沿用原 M0 的发送去重、失败恢复草稿、轮询防抖与可访问性处理；Icon 与字体的真实对比度、深浅主题表现仍需在浏览器中确认。
- 本轮迁移没有重跑临时的 React 渲染烟测；当前客户端验证限于模块加载、槽位 active、语法检查与视觉代码检查。

## 5. 验收清单与待办

- [x] `@local/echelon` 可由 Plugin Manager 本地安装并启用
- [x] storage domain `echelon` 打开与读写
- [x] 常驻指挥官会话创建、默认模型选择、`agentPreset: standard`
- [x] 每 Agent prompt 与工具白名单（`echelon_ping`）
- [x] 自动自检真实模型调用通过
- [x] `sidebar.panellist` 与 `main` 槽位注册 active（安装检查）；重载后侧栏仍 active
- [x] 一次 bundle 重载后 storage、Session ID、自检结果保留
- [x] 内部 Session 不加入 Workspace 注册表
- [x] 旧 M0 插件、旧 M0 存储、旧测试会话与旧项目目录清理
- [x] Echelon 图标、locale 与基础 UI 文案迁移
- [x] Echelon Core 与 DSH harness/存储/前端适配器分层拆分，M0 数据兼容
- [x] Core 单元测试与架构边界检查（10 项通过）
- [ ] 在浏览器面板中确认 Echelon 图标、文案与布局，点击“运行指挥官自检”，发送一条对话并收到回复
- [ ] 在真实浏览器中验证 `/api/echelon/*` 的已认证 HTTP 路由
- [ ] 在恢复后的 Agent 上执行一次新回合
- [ ] M1：实现主人公/指挥官/行政官/执行者/监察员完整链路、短事务/长任务分流、任务树与结构三检

下一步：若 DSH Web 页面此前已打开，请刷新页面以加载最终 Echelon Client 代码；打开左侧栏 **Echelon**，确认新图标、状态卡片与自动自检结果；然后按 M1 计划推进任务树执行核心。
