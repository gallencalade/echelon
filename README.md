# Echelon

Echelon 是分层 Agent 编排平台：中间的 **Echelon Core** 拥有角色、天赋、组织关系、任务树、审查与调度规则；harness 层（DSH、OpenCode、Claude Code 等）执行 Agent 会话；前端/渠道层（DSH 插件面板、Web、微信、飞书等）只负责交互、通知与指令转发。

当前仓库包含 Echelon Core 的首个 M0 纵向切片，以及 DSH 的存储、harness 与前端适配器。DSH 可以作为插件运行，但 Core 不依赖 DSH；后续可在此基础上接入独立 Web 前端、其他 harness 与远程渠道。

M0 实机验证结果与证据见 [`docs/m0-integration-report.md`](docs/m0-integration-report.md)；分层边界见 [`docs/architecture-v0.1.md`](docs/architecture-v0.1.md)。

## 分层架构

```text
前端 / 渠道层
  DSH 插件面板 / Web / 微信 / 飞书
            │ Echelon API
            ▼
Echelon Core
  角色、7+3 天赋、组织关系、调度、审查、状态与存储语义
            │ HarnessPort
            ▼
Harness 适配器层
  DSH / OpenCode / Claude Code / ...
```

- DSH 同时具备前端与 harness 两个身份：面板属于前端层，DSH Agent 运行时属于 harness 层。
- Core 不 import DSH，也不直接访问连接、`storageDomain` 或 Agent API；这些能力通过端口注入。
- Core 的公共子路径为 `@local/echelon/core`。

## 最终设计基线

- 角色体系：主人公 → 指挥官 → 行政官 → 执行者；监察员独立承担语义盲审与结构性监察。
- 短频快的看法、意见等由指挥官直接回复，不创建任务树；编码、写作等长任务由指挥官创建一个同等分身——行政官，由行政官作为任务树真正的根节点。
- 执行天赋默认 7 个；监察天赋默认 3 个（原则性、一致性、完备性）；自洽性是一致性的内部子项。完整规则见规格与天赋附录。

上述角色体系与七执行 + 三监察天赋已写入规格；**M0 只实现了其中的指挥官接入**，行政官、执行者、监察员与任务树属于 M1/M2。

## M0 验证内容

- 注册 **Echelon** 侧栏入口与主面板（`sidebar.panellist`、`main`）；
- 打开并持久化 DSH storage domain `echelon`；
- 创建一个跨插件重载保留的、面向主人公的**指挥官** DSH Agent 会话；
- 为指挥官注册最小工具 `echelon_ping`，并验证一次工具调用；
- 读取 DSH Session 中的 assistant 文本与 token usage，并在面板里展示；
- 验证内部会话不加入 DSH Workspace 注册表；
- 清理旧 M0 插件、旧 M0 存储与测试会话。

首次激活时，如果 `m0.autoSelfTest` 没有显式关闭，插件会在还没有自检结果时自动运行一次自检；之后可在面板里手动重跑。该自检会调用一次模型。

## 使用

1. 在 DSH 左侧栏打开 **Echelon**。
2. 面板展示：
   - Host API、存储域 `echelon`、指挥官会话与 `echelon_ping` 工具结果；
   - 最近一次 M0 自检详情；
   - 与指挥官的最小对话输入框；
   - 折叠的原始 M0 状态（调试用）。
3. 点击 **刷新** 重新读取状态；点击 **运行指挥官自检** 重跑自检。

## 当前不包含

任务树、行政官分身、执行者实例与阶段规划、监察员的语义盲审/结构性监察、复盘与 RSI 写入、问题辩论、自定义 Agent、主人公设置页等尚未实现；它们属于 M1 及后续里程碑。

## 开发说明

- 目标运行时：DSH `0.3.0-rc.2`（`engines.dsh: ^0.3.0-rc.2`）。
- 包名：`@local/echelon`；本地目录：`echelon/`。
- 分层说明：[`docs/architecture-v0.1.md`](docs/architecture-v0.1.md)；Core 公共入口：[`src/core/index.js`](src/core/index.js)。
- DSH Host 入口：[`index.js`](index.js)，只负责组装 Core 与 DSH 适配器；DSH 适配器位于 [`src/adapters/dsh/`](src/adapters/dsh/)。
- Client 入口：[`client.js`](client.js)，无构建步骤，直接使用 DSH 的 Client module loader 与 `require('react')`。
- Core 不 import DSH；DSH 侧不对 DSH 自带包做静态 import，全部通过 `ctx` 注入。
- 测试：`npm test`（Node `node:test`）；当前覆盖领域规则、Core 会话服务与架构边界。
- 持久化：Core 通过 StorePort；当前 DSH 实现仍使用 DSH storage domain `echelon`，数据布局见 [`docs/tech-design-v0.1.md`](docs/tech-design-v0.1.md)。
- 规格：[`docs/spec-v0.1.md`](docs/spec-v0.1.md)。
- 图标与界面：`icon.svg`、`client.js` 使用蓝色层级符号；界面文案为 Echelon 与中文角色名。

## 限制

- M0 只验证接入，不代表完整规格。
- 目前只实现 DSH harness、DSH 存储与 DSH 前端适配器；Web 前端、OpenCode/Claude Code harness、微信/飞书渠道尚未实现。
- 自动自检会在首次启用时产生一次模型调用；代码读取 bundle patch 配置中的 `m0.autoSelfTest: false` 来关闭（M0 尚未提供设置 UI）。
- 浏览器中的视觉呈现、手动自检按钮与对话输入仍待实机点击确认；M0 目前没有浏览器控制工具。
- M0 只实现了指挥官会话；行政官、执行者、监察员与任务树需在 M1/M2 实现。
