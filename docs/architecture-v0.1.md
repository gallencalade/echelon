# Echelon 分层架构 v0.1

- 日期：2026-12-20
- 状态：Echelon Core / DSH 适配器已完成第一轮拆分；M0 指挥官纵向切片保持可用
- 相关实现：`src/core/`、`src/adapters/dsh/`

## 1. 目标

Echelon 是位于前端与 Agent harness 之间的编排调度中间层，而不是只属于 DSH 的插件：

```text
前端 / 渠道层
  ├─ DSH 插件面板
  ├─ 独立 Web 页面
  ├─ 微信 / 企业微信
  └─ 飞书
        │ 统一 API / SSE / Webhook
        ▼
Echelon Core
  ├─ 主人公、指挥官、行政官、执行者、监察员
  ├─ 7 个执行天赋 + 3 个监察天赋
  ├─ 组织关系、权限、任务树、阶段与调度
  ├─ 短事务 / 长任务分流、审查、复盘、资产版本
  ├─ 会话映射、状态存储语义、事件与通知语义
  └─ 端口契约
        │ HarnessPort
        ▼
Harness 层
  ├─ DSH harness 适配器
  ├─ OpenCode 适配器（后续）
  ├─ Claude Code 适配器（后续）
  └─ 其他 Agent 运行时
```

## 2. 层间职责

| 层 | 是否拥有天赋、组织与运作规则 | 职责 |
|---|---|---|
| 前端 / 渠道层 | 否 | 展示、发送指令、显示进度与报告、接收通知、提交审批；只调用 Echelon API |
| Echelon Core | **是，唯一权威** | 角色、天赋、组织关系、任务树、权限、调度、审查、复盘、会话映射和状态语义 |
| Harness 层 | 否 | 执行 Agent 会话、工具调用、模型交互，返回回复、事件和用量 |

DSH 同时具有两个身份：**DSH 插件面板属于前端层，DSH Agent 运行时属于 Harness 层**。逻辑上它们是两个适配器；当前为简化打包，两者都位于 `@local/echelon` 中，但代码已经分开。

OpenCode、Claude Code 只作为 harness 适配器；Web 前端由 Echelon 自己提供，不绑定某个 harness 的界面。微信、飞书是额外远程前端渠道，不拥有自己的调度或审查逻辑。

## 3. Echelon Core 拥有的内容

- 角色：主人公、指挥官、行政官、执行者、监察员；
- 天赋：编码实现、实证洞察、抽象建模、视觉美学、文学写作、规划统筹、语言沟通；原则性、一致性、完备性；
- 默认规则：最大叉数 7、最大深度 4、阶段序列 S1–S5、L1–L4 审查策略与复盘策略；
- 任务树、阶段、短事务与长任务边界、权限、审查、复盘和资产版本；
- 对话身份、消息校验、会话恢复策略和自检流程；
- 存储语义与事件/通知语义。

当前 M0 Core 只实现了主人公与指挥官的最小纵向切片（持久指挥官会话、`echelon_ping` 自检与消息存储）。行政官、任务树、审查、复盘等规则已在领域中定义，但执行链路属于 M1/M2。

## 4. 端口契约

### 4.1 HarnessPort

定义于 [`src/core/ports/harness.js`](../src/core/ports/harness.js)。

- `resolveDefaultModel()`：返回 harness 可用的默认模型选择或 `null`；
- `openCommanderSession(input)`：按 Core 给定的模型、提示、工具集和是否限制原生工具，创建或恢复指挥官 Agent 会话；
- 返回的会话句柄提供 `sessionId`、`createdFrom`、`model`、`metadata`、`getStatus()`、`runTurn(text)`、`dispose()`；
- `runTurn` 返回归一化的 `reply`、`toolNames`、`failedToolNames`、`usage`、`failure`。

Harness 适配器负责把 Core 的通用工具描述映射到自己的工具系统；它不解释“行政官”“监察员”或“执行天赋”的业务含义。

### 4.2 StorePort

定义于 [`src/core/ports/store.js`](../src/core/ports/store.js)。

- 打开/关闭存储；
- 读取/写入指挥官会话；读取/写入最近一次自检结果；
- 追加消息、读取最近消息；
- 描述当前存储（domain、版本、启动计数和诊断记录）。

当前 DSH 实现位于 [`src/adapters/dsh/store.js`](../src/adapters/dsh/store.js)。它继续使用 DSH storage domain `echelon` v1 及原有表结构，因此 M0 的会话、自检和消息数据可以在重构后直接读取。

### 4.3 后续端口

以下端口与 M1 及后续阶段一起实现：

- 模型调用端口：用于语义盲审等不携带执行上下文的直接模型调用；
- 工具执行端口：用于 Coverity、clang-tidy、lint 等真实结构检查；
- 渠道端口：微信、飞书入站命令与出站通知；
- 事件总线与时钟：调度、通知和超时的统一抽象。

## 5. 当前代码分层

```text
index.js                              # DSH bundle 入口；只组装 Core 与 DSH 适配器
client.js                             # DSH 前端面板（前端层）
src/
  core/
    domain/
      roles.js                        # 角色定义
      talents.js                      # 7+3 天赋
      organization.js                 # 阶段、审查、复盘默认策略
    ports/
      harness.js                      # HarnessPort 与运行时断言
      store.js                        # StorePort 与运行时断言
    diagnostics/
      m0-commander.js                 # 当前 M0 指挥官提示与自检工具
    errors.js
    echelon-core.js                   # Core 服务与状态机
    index.js                          # Core 公共导出
  adapters/
    dsh/
      harness.js                      # DSH harness 适配器
      store.js                        # DSH StorePort 实现
      store-schema.js                 # 兼容 M0 的 storage domain schema
      frontend.js                     # DSH HTTP 路由适配器
test/
  core/
    domain.test.js
    echelon-core.test.js
    architecture-boundaries.test.js
docs/
  architecture-v0.1.md
```

根 [`index.js`](../index.js) 不再包含业务规则、storageDomain 访问或 Agent 控制逻辑，只做依赖组装和生命周期注册。

## 6. 边界规则

1. `src/core/` 不得 import DSH、OpenCode、Claude Code、前端或渠道代码；架构测试会检查 Core 只依赖 Node 内置模块和 Core 内部文件。
2. 业务规则只能放在 Core；适配器不得自行决定短/长事务、创建什么角色、调用哪个天赋、是否审查或如何判定结果。
3. Harness 适配器不得依赖前端展示格式；前端适配器不得直接调用 harness，必须经过 Core。
4. Core 的持久化通过 StorePort；不得直接读取 `ctx.storageDomain`。
5. 更换 harness 不应改变角色、天赋和审查规则；更换前端不应改变同一条消息的调度结果。
6. 远程渠道需要可达的 Echelon Gateway/回调地址；本机 DSH 插件不应承担公网回调，后续单独设计网关。

## 7. 当前部署形态与路线

- **当前**：DSH 插件内嵌 Core 与 DSH Store/Harness/Frontend 适配器；Core 的启动由 DSH 插件生命周期驱动。
- **后续**：将 Core 作为常驻服务运行，DSH 面板作为前端客户端之一，DSH harness 适配器位于服务端或独立进程中；OpenCode/Claude Code 适配器接入同一 Core。
- **远程渠道**：微信、飞书通过 Gateway 连接到 Core；身份绑定、入站命令、进度通知与审批在同一权限模型下处理。
- **M1**：把完整的角色调度、行政官/执行者/监察员与任务树实现进 Core，而不是在 DSH 适配器里实现。

## 8. 当前限制

- 当前只实现 DSH harness 适配器、DSH 存储适配器和 DSH 前端；OpenCode、Claude Code、独立 Web、微信、飞书尚未实现。
- Core 还没有任务树、行政官、执行者、监察员、语义盲审、结构检查和复盘服务。
- DSH 插件面板的视觉与点击联调仍待手工确认。
