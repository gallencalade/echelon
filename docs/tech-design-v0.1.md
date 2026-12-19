# Echelon 技术设计 v0.1

- 日期：2026-12-19
- 输入：[spec-v0.1.md](./spec-v0.1.md)
- 目标运行时：DeepSeek Harness（DSH）`0.3.0-rc.2`
- 状态：M0 已实施并完成主机侧与客户端槽位验证；当前已完成 Echelon Core / DSH 适配器分层拆分；M1 设计基线
- M0 实测结果：[m0-integration-report.md](./m0-integration-report.md)

> 标记约定：
> - **【已核对】**：已对照当前运行实例的 DSH 接口或包文档确认。
> - **【设计决策】**：本文采用的技术方案。
> - **【待确认】**：实现前需要主人公确认。
> - **【后续】**：不在当前里程碑范围内。

## 1. 摘要

1. **Echelon** 是分层编排平台：Core 拥有角色、天赋、组织关系与运作规则；当前仓库中的 DSH 集成包（`@local/echelon`）提供 DSH 前端、DSH harness 适配器与 DSH 存储适配器。不是 DS-Bot fork，也不依赖 DS-Bot 代码。
2. 确定性控制（任务树、阶段、调度、权限校验、资产版本、token 计量）由 Echelon Core（Engine）完成；模型认知由 harness 的 Agent 会话完成；语义盲审与结构性监察由独立的监察员流程完成。
3. 角色与会话：
   - **指挥官（Commander）**：唯一、常驻、面向主人公的 DSH Agent 会话。短频快事务直接回复；长任务通过工具创建行政官与任务树。
   - **行政官（Administrator）**：指挥官的同等分身；每个长任务一个独立 DSH Agent 会话；任务树真正的根节点；负责阶段规划、汇总、复盘与最终报告。
   - **执行者（Executor）**：每个任务节点一个 DSH Agent 会话；绑定一个执行天赋；按需保留/释放。
   - **监察员（Inspector）**：独立于执行树的审查角色；语义盲审使用直接 LLM 调用，结构性监察使用规则/工具与语义检查；不使用执行者会话上下文。
4. 短事务不创建行政官和任务树；编码、写作等长任务才创建行政官并进入任务树。
5. 每个阶段结束时由行政官重新规划下一阶段的树；任务树创建时**钉住资产版本**，运行期间不受后续编辑影响。
6. 持久化语义由 Core 的 StorePort 定义；当前 DSH 适配器使用 `ctx.storageDomain`，domain 为 `echelon`（version 1）；每棵树是任务聚合根；工作准则、技能包、天赋内容、项目档案独立存储并带版本。
7. 里程碑：**M0 接入验证 → M1 任务执行核心 → M2 复盘与 RSI 闭环 → M3 补齐项**。M0 已完成；M1 起实现指挥官/行政官/执行者/监察员完整链路。

分层边界以 [`architecture-v0.1.md`](./architecture-v0.1.md) 为准：Core 的业务规则不得因更换 harness 或前端而改变。当前 DSH 插件入口 [`index.js`](../index.js) 只负责组装 Core 与 DSH 存储、harness、前端适配器。

## 2. 设计决策与假设

| 编号 | 内容 | 性质 |
|---|---|---|
| A-1 | 每个阶段完成后，由行政官根据上一阶段产出重新规划下一阶段的树：保留/释放/新建哪些执行者、每个执行者的任务。 | 【设计决策】 |
| A-2 | 指挥官是常驻、唯一的面向主人公角色；每个长任务创建一个**行政官**同等分身，拥有独立会话、共享指挥官的模型与能力配置，但不共享完整对话上下文。短事务不创建行政官。 | 【已确认】 |
| A-3 | 主人公插入的自定义 Agent 以**自定义阶段 handler** 的形式进入阶段序列，不一定属于执行者体系；任务创建时钉住该阶段序列版本。 | 【待确认】 |
| A-4 | 主人公通过指挥官对话派发任务；另提供直接的任务提交入口（表单）。取消可由主人公通过 UI 或经指挥官执行。不提供直接指挥执行者的入口。 | 【设计决策】 |
| A-5 | 首期技能包 = **版本化 prompt-skill（注入上下文）+ 工具白名单**；额外 skill 的按需加载通过 DSH `ctx.skills` 的 scoped provider 接入，放到后续阶段。 | 【设计决策】 |
| A-6 | 内部 Agent Session 不加入任何 DSH Workspace，正常只在本插件面板中出现。 | M0 已验证：Session 未加入 Workspace；浏览器 UI 视觉仍未实机确认 |
| A-7 | 任务内资产版本固定；主人公或 AI 管理角色的编辑只产生新版本，不影响正在执行的任务。 | 【设计决策】 |
| A-8 | 监察员同时承担语义盲审与结构性监察；正式审查必须覆盖语义盲审和三项结构检查；短事务默认不强制审查。 | 【已确认】 |
| D-1 | 执行与任务管理使用 DSH Agent（`ctx.agents`）；语义盲审使用 `ctx.llm` 直接调用；不使用 DSH `subagents` 托管本系统的树语义。 | 【设计决策】 |
| D-2 | 所有结构化动作通过 per-agent 注册的自定义工具完成；不使用模型自由文本解析作为任务结果权威来源。 | 【设计决策】 |
| D-3 | UI 作为 DSH 全局主面板：注册 `sidebar.panellist` 条目与 `main` keyed 面板；通过认证的 Host HTTP 路由取数。 | 【设计决策】 |
| D-4 | 结构检查可以由引擎运行真实规则工具（如 Coverity、clang-tidy、lint）并调用直接 LLM 做一致性与完备性检查；所有发现写入检查记录。 | 【设计决策】 |

**M1 编码前需确认**：短事务/长任务的判定边界（A-2 的触发）、A-3、审查策略的默认值、结构检查工具集。

## 3. DSH 集成基线

### 3.1 运行时与包

- 当前运行版本：**DSH 0.3.0-rc.2**。
- 本插件 `engines.dsh`：`^0.3.0-rc.2`。
- 包名：`@local/echelon`；工作目录：`echelon/`；本地目录安装。
- 一个 bundle 包含 Host 入口、Client 入口、locale 元数据、图标、`cordis.patch.yml`、README 与 docs。
- 不将 DS-Bot 作为依赖，不复制其组织层；只参考其“DSH 插件 + 自有界面 + 可选 Electron 壳”的形态与公共 API 使用方式。

### 3.2 已核对的关键 DSH 接口

| 需求 | DSH 接口/行为 | 备注 |
|---|---|---|
| 创建 Agent | `ctx.agents.create(options)` → `AgentHandle`；`options.setup(agentCtx, agent)` 组合 scoped 工具、提示段 | 需有 agent-loop factory |
| 恢复 Agent | `ctx.agents.resume({ resumeSessionId, ... })` | 持久 Session 恢复 |
| 驱动会话 | `followup()` / `steer()` / `inject()`；`cancel(cause)`；`whenIdle()` | 工具调用在 agent loop 内完成 |
| 会话日志 | Session 持久事件；`assistant/message` 含 usage；`request/header` 含工具与模型 | 会话日志是对话事实来源 |
| 每 Agent 提示 | `agentCtx.systemPrompt.section({ name, order, text })` | 可注入工作准则、角色约束 |
| 每 Agent 工具 | `agentCtx.tools.register(...)`；`agentCtx.tools.restrict(...)` | M0 已验证 `restrict({ allow: [] })` |
| 直接模型调用 | `ctx.llm.stream(GenerateOptions)`；chunk 含 `usage`/`finish` | 语义盲审使用；无 Session、无工具 |
| 持久化 | `ctx.storageDomain.open(defineDomain(...))`；`global` 与 `table()` | 无跨表事务；用聚合根与串行队列 |
| Host HTTP | `connection.fetch.register`（M0 使用）；M1 视需要评估 `webServer.register` | 认证检查 |
| Client 面板 | `sidebar.panellist` 条目 + `main` keyed 面板 | M0 已注册 `echelon` 且 active |
| Client 本地化 | `ctx.locale`、`--dsw-alias-*` token | 不 import DSH Client 包 |
| 版本范围 | `engines.dsh` SemVer 范围 | 当前运行 `0.3.0-rc.2` |

### 3.3 必须遵守的约束

- 不把插件状态塞进 Session 自定义事件；业务状态存 `ctx.storageDomain`。
- 不直接改 profile 文件或使用 `$DSH_HOME` 下的自定义状态路径。
- Client 不 import DSH Client 包；使用 slot、locale、module-table `require('react')`。
- 工具失败按可恢复错误处理；自定义工具内校验调用者与状态。
- 持久化无跨表事务；使用树聚合根、每树串行 actor 与可恢复状态保证一致性。
- DSH 仍处于 rc 阶段；升级前跑 M0 回归。

## 4. 总体架构

```text
DSH Web Client
  └─ Echelon 主面板（React；侧栏入口 + main panel）
        │ 同源 fetch / SSE
        ▼
DSH Host
  └─ bundle "echelon"
       ├─ EchelonHttpApi        认证的 /api/echelon/* 路由
       ├─ EchelonEngine         树、阶段、节点、调度、审查策略、恢复
       ├─ AgentRuntime          指挥官/行政官/执行者的 create/resume/drive
       ├─ ReviewService         监察员语义盲审（直接 LLM，无上下文）
       ├─ InspectionService     监察员结构检查（原则性/一致性/完备性）
       ├─ RetrospectiveService  复盘聚合、审查、四类资产写入
       ├─ AssetService          资产版本、编辑、pin、历史
       ├─ UsageLedger           token 记账与分类
       ├─ EchelonStore          storageDomain 与聚合根读写
       └─ EchelonToolset        per-agent 工具定义
            │
            ▼
DSH 基础服务
  Sessions / Agent Loop / System Prompt / Tools / Skills / LLM Providers
  Storage Domain / Web Server / Workspaces
```

- **EchelonEngine 是唯一的状态写入者**（除主人公直接编辑资产/配置外）；工具 lambda、HTTP 操作、定时器都只投递意图。
- **AgentRuntime** 不推断业务规则；只负责按请求创建/恢复 Agent、组装 per-agent 上下文、发送消息、收集结果与用量、保留或释放。
- **ReviewService** 只使用直接 LLM，因此语义盲审天然不携带执行上下文。
- **InspectionService** 负责结构检查；原则性可调用真实的规则工具，一致性与完备性使用直接 LLM 与证据；检查结果写入 `Inspection`。
- **AssetService** 统一版本写入；任何写入带 actor、来源与版本号。

### 4.1 模块职责

| 模块 | 职责 |
|---|---|
| `EchelonStore` | 打开 domain、seed 默认资产、表读写、聚合根读写、事实写入 |
| `EchelonEngine` | 树创建、阶段计划校验与应用、节点调度、审查/复盘流程、取消、恢复 |
| `AgentRuntime` | `agents.create/resume`；按角色设置 sections/tools/model；`whenIdle`/`cancel`；handle 生命周期 |
| `ReviewService` | 构造语义盲审输入（工作准则+任务+产出）、调用 `llm.stream`、解析 JSON、记录用量 |
| `InspectionService` | 运行原则性规则工具、执行一致性/完备性检查、聚合三检结果、写入证据 |
| `RetrospectiveService` | 复盘调度、递归聚合、监察员审查、四类沉淀写入 |
| `AssetService` | 版本读写、编辑、资产 pin、历史与 diff、提案应用 |
| `UsageLedger` | 从 `assistant/message` 与直接 LLM chunk 用量记账；按树/节点/角色/模型聚合 |
| `EchelonHttpApi` | 认证的 REST + SSE；不直接改写引擎状态 |
| `EchelonToolset` | 定义/注册工具；工具只投递到引擎并返回显式结果 |
| Client | `sidebar.panellist` + `main` 面板；对话、任务、审查、设置视图 |

## 5. 数据模型

### 5.1 存储原则

- 使用 `ctx.storageDomain` 的 **domain `echelon`**（version 1；后续通过 `compatibleVersions` 迁移）。
- **聚合根**：
  - `trees`：一棵任务树的完整执行状态（节点、阶段、计划、评审、审查、复盘、辩论、输出、用量）。
  - `assets` + `assetVersions`：资产身份与不可变版本；`assetVersions` 只追加。
  - `talents`、`stageSequences`、`customAgents`、`projects`：配置与项目元数据。
  - `global`：指挥官/监察员配置、有效阶段序列、默认限制。
  - `chatMessages`、`facts`、`proposals`：主人公对话摘要、审计事实、待决定项。
- 每棵树一次只由该树的串行 actor 写；`trees` 的一次 `put` 是原子提交点。
- **Session 日志**仍由 DSH 保存；树只保存 Session ID 与摘要，不复制完整会话。
- **事实日志**记录创建树、应用阶段计划、节点提交、审查、阶段切换、复盘写入、token 记录等，用于审计和重放；M1 的权威可执行状态仍是 `trees` 聚合根。
- 主人公或 AI 管理角色编辑资产时写新版本；任务只用 pin 版本。
- 事实日志不记录秘密与完整敏感工具输入。

### 5.2 Domain `global`

```ts
interface EchelonGlobal {
  schemaVersion: 1
  activeStageSequence: { id: string; version: number }
  commander: {
    sessionId?: string             // 常驻指挥官会话
    model: ModelRef                // 指挥官与行政官共享的管理模型
  }
  inspector: {
    semanticModel: ModelRef        // 行政官最终汇总等语义盲审模型
    structural: {
      principle: { ruleSetRefs: string[]; tools: string[] }
      consistency: { mode: 'semantic' }
      completeness: { mode: 'semantic' }
    }
  }
  defaults: {
    startStage?: string
    maxDepth: number               // 默认 4；不计行政官与指挥官
    maxFanoutMode: 'execution-talent-count'
    debateRoundsPerLevel: number   // 默认 4
    parentVisibility: 'reports' | 'full'
    reviewPolicy: ReviewPolicy
    retrospectivePolicy: RetrospectivePolicy
  }
  limits: {
    maxActiveNodes?: number
    maxTokensPerTree?: number
    maxWallClockPerTreeMs?: number
    reviewSafetyCap?: number
  }
}
```

- `ModelRef`：`{ provider: string; model: string; reasoningEffort?: string }`。
- `reviewPolicy`：各阶是否审查、轮次（默认 L1、L2、行政官；L1 0 issue、L2 4 轮、行政官 0 issue；L3/L4 关闭）。正式审查同时覆盖语义盲审与三项结构检查。
- `retrospectivePolicy`：各阶是否复盘（默认 L1、行政官），复盘由监察员审查一次，内部可多轮。
- 初始值由插件 seed；主人公编辑通过设置 UI / API 形成新版本并更新 `global`。

### 5.3 资产与版本

```ts
type AssetKind = 'charter' | 'skill' | 'talent-content' | 'project-archive'

interface Asset {
  id: string                 // e.g. 'charter', 'skill:writing', 'talent:code', 'archive:proj_1'
  kind: AssetKind
  name: string
  description?: string
  currentVersion: number
  ownerId?: string           // execution talent id / project id；charter 无
  metadata?: Record<string, unknown>
  createdAt: number
  updatedAt: number
}

interface AssetVersion {
  assetId: string
  version: number            // 单调递增
  content: string | object
  contentHash: string
  createdAt: number
  author: 'seed' | 'protagonist' | 'commander' | 'administrator' | 'retrospective'
  provenance?: {
    treeId?: string
    retrospectiveId?: string
    sessionId?: string
    note?: string
  }
  reviewId?: string
  inspectionId?: string
}
```

- 初始 seed：工作准则、默认 7 个执行天赋与 3 个监察天赋（附录 A）、各执行天赋基础技能、默认阶段序列；内容可被主人公编辑。
- `talent-content` 资产内容：专属解题思路 + 复盘沉淀的天赋素材；版本化。技能包最小集以 skill id 列表表示，绑定关系放在 `talents` 上。
- `skill` 资产内容包含名称、说明、正文、可选工具名和可用范围；技能可以同时绑定多个执行天赋。
- `project-archive` 资产内容至少包含条目摘要、关键词、来源引用；正文/原始资料不复制进项目档案。
- **Tree 的 `assetPin`**：

```ts
interface AssetPin {
  charter?: { assetId: string; version: number }
  talentContent: Record<string, { assetId: string; version: number }>
  skills: Record<string, { assetId: string; version: number }>
  projectArchive?: { assetId: string; version: number }
  stageSequence: { id: string; version: number }
  customAgents?: Record<string, { version: number }>
  modelPairs: Record<string, ModelPair> // execution talent id -> 执行/语义盲审模型
}
```

- 树创建时固化当前有效版本到 `assetPin`；运行期间不使用后续新版本。
- 复盘或主人公编辑写入新版本后，**下一次任务**使用新版本。
- 版本历史可查看、比较；回滚到旧资产版本【后续】。
- 技能包最小集：`talents[].minSkillIds` 决定默认注入的 skill；额外 skill 的加载在后续增强。

### 5.4 Tree 聚合根

```ts
interface Tree {
  id: string
  protagonistTask: string
  projectId?: string
  status: 'created' | 'planning' | 'running' | 'waiting_children' |
          'reviewing' | 'retrospective' | 'completed' | 'canceled' | 'failed'
  startStage: string
  currentStageRunId?: string
  stageSequence: { id: string; version: number }
  assetPin: AssetPin
  commanderSessionId?: string   // 发起该任务的指挥官会话（审计关联）
  administratorSessionId?: string // 这棵树的行政官会话；树创建后设置
  rootNodeIds: string[]         // L1 执行者节点
  nodes: Record<string, Node>
  stageRuns: Record<string, StageRun>
  stagePlans: Record<string, StagePlan>
  snapshots: Record<string, TreeSnapshot>
  reviews: Record<string, Review>
  inspections: Record<string, Inspection>
  retrospectives: Record<string, Retrospective>
  debates: Record<string, Debate>
  outputs: Record<string, Output>
  usage: UsageRecord[]
  finalResultOutputId?: string
  finalReport?: string
  createdAt: number
  updatedAt: number
  completedAt?: number
  canceledAt?: number
  revision: number
}
```

**Node（执行者实例，可跨阶段保留）**

```ts
interface Node {
  id: string
  treeId: string
  parentId: string | null      // null = 行政官下的 L1
  tier: number                 // 数字层，L1 = 1；不计行政官
  talentId: string             // 执行天赋 id
  sessionId: string            // DSH SessionId
  status: 'active' | 'released'
  createdAt: number
  releasedAt?: number
  releaseReason?: string
  retainedReason?: 'next-stage' | 'retrospective' | null
}
```

**NodeRun（节点在一个阶段中的一次工作）**

```ts
interface NodeRun {
  id: string
  nodeId: string
  treeId: string
  stageRunId: string
  stageKey: string
  task: string
  ancestorTaskChain: Array<{ role: string; nodeId?: string; task: string }>
  status: 'pending' | 'running' | 'waiting_children' | 'waiting_parent' |
          'waiting_review' | 'reviewing' | 'complete' | 'failed' | 'canceled'
  activeChildNodeIds: string[]
  ownOutputId?: string
  resultOutputId?: string      // 融合后的阶段最终结果
  reviewIds: string[]          // 每轮语义盲审记录
  inspectionIds: string[]      // 每轮结构检查记录
  reviewRoundCount: number
  startedAt?: number
  completedAt?: number
  error?: { code: string; message: string }
}
```

**StageRun（整棵树的阶段）**

```ts
interface StageRun {
  id: string
  treeId: string
  stageKey: string
  sequenceIndex: number
  status: 'planning' | 'active' | 'completed' | 'canceled' | 'failed'
  planId?: string
  enteredAt: number
  completedAt?: number
  activeNodeIds: string[]
  finalResultOutputId?: string
  treeChangeSummary?: TreeChangeSummary
  snapshotBeforeId?: string
  snapshotAfterId?: string
}

interface TreeChangeSummary {
  fromStage?: string
  toStage: string
  addedNodeIds: string[]
  releasedNodeIds: string[]
  retainedNodeIds: string[]
  taskChangedNodeIds: string[]
  nodeCountBefore: number
  nodeCountAfter: number
}
```

**StagePlan（行政官规划输出，经引擎校验后应用）**

```ts
interface StagePlan {
  id: string
  treeId: string
  stageKey: string
  generatedBySessionId: string
  createdAt: number
  appliedAt?: number
  status: 'proposed' | 'rejected' | 'applied'
  plan: StagePlanInput
  validationErrors?: string[]
}

interface StagePlanInput {
  stage: string
  retain: Array<{ nodeId: string; task: string }>
  create: Array<{
    tempId: string
    parent: { kind: 'administrator' } | { kind: 'node'; id: string } | { kind: 'temp'; id: string }
    talentId: string
    task: string
    children?: NewNodeSpec[]
  }>
}
```

- 校验：`stage` 必须是当前阶段序列中的下一项或起始项；父节点必须为 administrator、被 retain 的节点或同一计划中的新节点；树连通；每个新节点只有一个执行天赋；叉数与深度不超过限制（深度不计行政官与指挥官）；无环；所有 retain 节点必须有新任务；不得同时释放被 retain 节点的祖先。
- 应用：释放未保留的旧节点；保留节点绑定新 NodeRun；创建新节点与 NodeRun；更新 `rootNodeIds`、`activeNodeIds`、`treeChangeSummary`；写入 `TreeSnapshot`。
- S5 复盘阶段不通过 `StagePlan` 进入；它由复盘流程进入。
- 最后一个工作阶段结束后，行政官提交 `finalResult` 并确认完成；这属于完成确认，不是下一阶段计划。

**语义盲审记录（Review）**

```ts
interface Review {
  id: string
  treeId: string
  stageRunId?: string
  kind: 'node' | 'fusion' | 'administrator-result' | 'retrospective'
  subject: { nodeRunId?: string; retrospectiveId?: string }
  round: number
  roundLimit?: number
  model: ModelRef
  verdict: 'pass' | 'issues'
  issues: Array<{ kind?: string; text: string; targetNodeId?: string }>
  usage: UsageRecord
  startedAt: number
  completedAt: number
}
```

- 语义盲审由监察员执行，输入仅为 `工作准则 + 待审任务/要求 + 产出`；不引入节点 session、执行天赋思路、技能包、工具结果、祖先对话或兄弟结果。
- 语义盲审模型按被审主体的执行天赋盲审模型选择；行政官最终结果使用 `global.inspector.semanticModel`，应为最强推理模型，可配置。
- 对节点 final result、行政官汇总结果、复盘结果的语义盲审都记录在这里。

**结构性监察记录（Inspection）**

```ts
interface Inspection {
  id: string
  treeId: string
  stageRunId?: string
  kind: 'node' | 'fusion' | 'administrator-result' | 'retrospective'
  subject: { nodeRunId?: string; retrospectiveId?: string }
  round: number
  checks: {
    principle: CheckReport
    consistency: CheckReport
    completeness: CheckReport
  }
  verdict: 'pass' | 'issues' | 'blocked'
  usage?: UsageRecord[]
  startedAt: number
  completedAt: number
}

interface CheckReport {
  status: 'pass' | 'issues' | 'not-run' | 'blocked'
  findings: Array<{
    severity: 'info' | 'warning' | 'blocker'
    location?: string
    evidence: string
    ruleId?: string
    tool?: string
  }>
}
```

- 三项检查即监察天赋：原则性、一致性、完备性；三检必须全部执行。任一 `not-run` 或 `blocked` 均不能判定结构通过。
- 自洽性不是独立检查项，而是一致性报告中的子类。
- 原则性可由规则工具执行；一致性、完备性由直接 LLM 结合声明范围/产物/证据执行。所有发现必须带证据。
- 结构检查通过是正式审查通过的必要条件；语义盲审仍需独立执行。

**复盘记录（Retrospective）**

```ts
interface Retrospective {
  id: string
  treeId: string
  stageRunId: string
  subject:
    | { kind: 'node'; nodeId: string; tier: number; talentId: string }
    | { kind: 'administrator' }
  sourceRetrospectiveIds: string[]
  content: {
    talentMaterials: Array<{ talentId: string; content: string }>
    charter: string[]
    skills: Array<{
      name: string; description: string; body: string
      talentIds?: string[]
    }>
    project: Array<{
      projectId: string; summary: string
      keywords: string[]; sources: string[]
    }>
  }
  reviewId?: string
  inspectionId?: string
  status: 'proposed' | 'reviewing' | 'accepted' | 'written' | 'rejected'
  appliedVersions?: Array<{ assetId: string; from: number; to: number }>
  createdAt: number
  completedAt?: number
}
```

- “对一份汇总复盘只发起一次审查”对应一组 `Review` + `Inspection`（各自内部可有多次 round）；不是每个子阶再拆审查，也不是写入后再审。
- 复盘四类产出按 spec：天赋素材、工作准则、skill、项目空间（项目）。
- 写出（M2 初版规则）：工作准则/天赋内容做追加版本；skill 可创建新资产或新版本；项目空间按项目追加/合并项目档案条目并保留来源引用。

**其他嵌套记录**

- `Output`：`{ id, kind: 'node-result' | 'fusion' | 'administrator-result' | 'retrospective' | 'report', text, createdAt, sourceIds[] }`。
- `UsageRecord`：`{ id, treeId, subjectId, subjectKind: 'commander' | 'administrator' | 'executor' | 'review' | 'inspection' | 'stage-handler' | 'retrospective', role: 'commander-chat' | 'planning' | 'execution' | 'semantic-review' | 'structural-inspection' | 'retrospective' | 'custom-stage', provider, model, inputTokens, outputTokens, cacheReadTokens?, cacheWriteTokens?, reasoningTokens?, totalTokens, at, sessionId?, eventSeq? }`。最终报告按 `treeId` 汇总；已释放执行者仍可从用量中聚合。
- `Debate`：`{ id, treeId, questionNodeId, level, rounds, status, ... }`（M3；M1 不实现问题/辩论工具）。
- `TreeSnapshot`：阶段边界、可回滚状态的快照；M1 存结构/任务/结果引用，M3 实现回滚恢复。
- `FactRecord`：追加事实（全局表），用于审计和报告追踪。

### 5.5 其他表

| 表 | 键 | 说明 |
|---|---|---|
| `talents` | talentId | 天赋类型（执行/监察）、名称、描述、minSkillIds、工具白名单、执行/语义盲审模型配对、内容资产引用、状态 |
| `stageSequences` | `${id}@${version}` | 有序阶段列表；每项含 builtin key 或自定义 handler 引用；主人公编辑生成新版本 |
| `customAgents` | customAgentId | 自定义 Agent 定义（模型、指令、可用技能/工具）；【后续】 |
| `projects` | projectId | 项目空间项目：名称、代码根目录、项目档案资产 id |
| `chatMessages` | messageId | 主人公可见的指挥官对话摘要（正文、角色、关联 treeId、时间） |
| `proposals` | proposalId | 指挥官/行政官/复盘提出的天赋集合、阶段序列等变更；状态 pending/accepted/rejected |
| `facts` | factId | 追加事实日志：actor/type/treeId/stageRunId/payload/hash/time |

- DSH storage KV 没有 secondary index；MVP 采用树聚合全量扫描/内存索引满足 UI 列表；后续可增加投影表。

### 5.6 一致性与恢复

- 每棵树有自己的串行 actor 队列；工具回调、HTTP 请求、agent idle 事件都投递到该队列，同一棵树的变更顺序确定。资产/global 编辑走单独的全局串行队列。
- 树的每次状态转换先在内存中形成新的 Tree 对象，再执行 `trees.put`；成功后追加 `FactRecord`。
- 资产版本写入与树中的 `appliedVersions` 分属不同记录，不能跨表事务；顺序采用“先写资产版本，再写树引用”，失败可由启动对账或重试修正。
- 重启恢复（M1 目标）：
  - 加载 `global`；恢复指挥官常驻会话；恢复每棵活跃树的行政官会话。
  - 对 `NodeRun.status` 为非终态且对应 Agent 未运行的节点：通过 `ctx.agents.resume(sessionId)` 恢复，按状态决定重发任务、等待子结果或进入正式审查。
  - 不能恢复运行的模型调用按失败策略处理（重试/标记中断）。
  - 语义盲审与结构检查为直接调用，不做会话恢复；未完成的审查按失败策略重试或标记。
- 主人公取消/任务失败时：取消/丢弃该树所有活跃 Agent 运行；标记 nodeRun/stageRun/tree 状态；不进入复盘（失败分类后续细化），保留日志和报告所需事实。

## 6. Agent 运行时设计

### 6.1 角色与会话

| 角色 | DSH 会话 | 生命周期 | 模型 | 作用 |
|---|---|---|---|---|
| **指挥官（Commander）** | 单个持久 Session（`global.commander.sessionId`） | 跨任务常驻 | 管理模型（`global.commander.model`） | 与主人公对话；短事务直接回复；调用 `echelon_dispatch_task` 创建长任务与行政官；接收行政官汇报并转达主人公 |
| **行政官（Administrator）** | 每个长任务一个持久 Session（`tree.administratorSessionId`） | 树创建时建立，树结束或释放时关闭 | 同一管理模型 + 树的 assetPin | 任务树根节点；初始/阶段规划；最终汇总；复盘汇总；向指挥官提交结果/请求 |
| **执行者（Executor）** | 每个 Node 一个 Session | Node 创建时建立；需要时保留或释放 | 执行天赋执行模型 + 树的 assetPin | 执行 NodeRun；可 delegate；提交结果、复盘材料 |
| **监察员（Inspector）** | 无长期 Session | 每次审查调用 | 语义盲审模型 / 结构检查工具与模型 | 语义盲审：无执行上下文；结构检查：三检全部执行；不进入 agent loop |
| **自定义 Agent** | 每自定义阶段按需建立的 DSH Session | 【后续】 | 自定义配置 | 自定义阶段 handler |
| **复盘** | 复用需复盘的执行者 / 行政官会话 | 任务完成后 | 同原 Agent | 复盘需要当前上下文；四类沉淀 |

- **指挥官是唯一面向主人公的管理身份**；行政官是每个长任务的同等分身，拥有独立会话，不共享指挥官的完整对话上下文。
- 行政官与指挥官共享管理模型配置；不同树的行政官可以并行。
- 内部 Session 不关联 DSH Workspace；窗口内只显示在 Echelon 面板。
- 不使用 DSH 的 `subagents` 来承载这棵树：spec 的层次、保留、阶段、审查、复盘不是 DSH subagent 语义。

### 6.2 每 Agent 的上下文组装

创建 Agent 时的顺序（`setup` 中）：

M0 实测：需要先在 `setup` 中执行 `agentPresets.resolve()` 取得 preset，并用 `agentPresets.mount(agentCtx, presetId)` 绑定；直接创建 Agent 不会自动获得 preset 的工具根与常规上下文。后续步骤在此基础上覆盖。

1. **工作准则**：按树的 assetPin 取工作准则版本，作为高优先级 system prompt section 注册到 `agentCtx`；指挥官读取当前有效版本。
2. **执行天赋**（执行者）：对应解题思路/技能包最小集。
3. **工具白名单**：来自执行天赋或管理角色配置；通过 `agentCtx.tools.register` 注册本插件工具，再用 `agentCtx.tools.restrict(...)` 限制继承工具。M0 已验证 `register` + `restrict({ allow: [] })` 后模型只看到本插件工具。
4. **交付上下文**：
   - 行政官：工作准则（pin）、任务包、相关项目档案、阶段约束；不传指挥官完整历史；
   - 执行者：当前任务（NodeRun）、祖先任务描述链（主人公 → 指挥官 → 行政官 → 父阶）、相关项目档案（pin）、上一阶段产出、任务约束。
5. **模型与思考强度**：执行者使用执行天赋模型；行政官使用 `global.commander.model`；监察员语义盲审使用执行天赋盲审模型或 `global.inspector.semanticModel`。

- 不传兄弟阶的输出；不传祖先的完整执行上下文/推理过程；不传未 pin 的其他项目档案。
- 工作准则/执行天赋/skill 文本使用**已 pin 的版本**；不会在任务期间随资产编辑变化。
- 对指挥官工作准则/天赋 section 可以读取当前有效版本，以便日常对话反映最新内容；行政官使用任务 pin。
- **M0 实测**：`meta.cwd` 使用 `workingDirectory.defaultDirectory` 时得到的是 DSH profile 目录，不是项目工作区；M1 创建 Agent 必须显式传入树/任务的工作目录。
- **M0 实测**：内部 Session 会触发 DSH 的 session-title LLM，且 standard preset 会注入 root-agent、skills 等上下文。token 记账与 RSI 前，应关闭或单独计量这类辅助调用，并考虑为管理 Agent 使用更专用的 preset。

### 6.3 Agent 协议：工具定义

| 工具 | 注册给 | 参数（草案） | 行为 |
|---|---|---|---|
| `echelon_dispatch_task` | 指挥官 | `{ task: string, projectId?: string, startStage?: string }` | 创建树与行政官会话；发送初始任务包；返回 treeId |
| `echelon_cancel_task` | 指挥官 | `{ treeId: string }` | 请求取消树（与 UI 取消路径收敛） |
| `echelon_submit_stage_plan` | 行政官 | `StagePlanInput` | 校验并保存下一阶段计划；invalid 返回错误供修正 |
| `echelon_submit_final_result` | 行政官 | `{ result: string }` | 形成行政官最终汇总；进入正式审查后进入复盘 |
| `echelon_delegate` | 执行者 | `{ tasks: Array<{ talentId: string, task: string }> }` | 在深度/叉数限制内创建下一阶节点与 NodeRun；返回 child ids |
| `echelon_submit_result` | 执行者 | `{ result: string }` | 提交本阶段结果；有活跃子节点时拒绝 |
| `echelon_submit_retrospective` | 需复盘的执行者/行政官 | `Retrospective.content` 的结构 | 提交聚合复盘；【M2】 |
| `echelon_ask_parent` | 执行者 | `{ question: string, options?: string[] }` | 【M3】创建问题/辩论线程 |
| `echelon_request_rework` | 父执行者/行政官 | `{ childNodeId: string, instruction: string }` | 【M3】要求子阶返工 |
| `echelon_load_skill` | 执行者/管理角色 | `{ name?: string }` | 【后续】按需加载额外 skill |

**工具规则**：

- 所有任务结果、阶段计划、复盘沉淀以工具调用参数为权威；工具参数由 DSH 校验；语义校验（层级、叉数、节点存活等）由引擎完成。
- 每个工具绑定当前 Agent 的 node/run/tree；引擎校验调用者身份、节点状态、调用是否属于当前树，不能跨树/跨节点冒充。
- 工具不阻塞等待长任务：`echelon_delegate` 立即创建子节点后返回；子节点后台运行；父阶通过结束 turn 等待，稍后由引擎投递结果。
- 模型未调用必需工具就结束时：引擎发纠正消息（可配置次数）；仍不调用按失败策略处理。`echelon_submit_result` 之后的额外工具调用由 guard 拒绝。
- 行政官不接收 `ask_user_question`；需要主人公裁定的事项通过引擎/指挥官转达。
- 工具调用与结果进入 DSH Session 日志；语义盲审通过直接 LLM 完成，不进入 Agent。

### 6.4 模型路由与 token 记账

- 每个执行天赋的执行模型与语义盲审模型来自 `talents[].modelPair`，并在树创建时固化到 `assetPin.modelPairs`。主人公可在设置页或通过指挥官修改。
- 指挥官与行政官使用 `global.commander.model`；语义盲审模型按被审主体配置，行政官最终汇总使用 `global.inspector.semanticModel`。
- 用量来源：
  - DSH Agent：读取 Session 中 `assistant/message` 的 usage；按 `(sessionId, eventSeq)` 去重；记录 provider/model。
  - 直接 LLM：读取 `StreamChunk` 的 usage；按调用记录。
  - 语义盲审、结构检查、复盘、工具纠正循环/重试的用量都计入树。
- `UsageRecord` 的 subject 归属：
  - 节点执行/执行者复盘：归该节点；
  - 阶段规划/最终汇总/行政官复盘：归 `administrator`；
  - 语义盲审/结构检查：归对应 `review`/`inspection`；
  - 指挥官聊天与任务分发：归 `commander`（是否纳入树报告可配置；默认只将树相关调用计入任务报告）；
  - 自定义 Agent 阶段：归它的阶段 handler 伪节点。
- 最终报告的 token 要求（spec 15.1）：总数、分模型、分执行者（含已释放执行者）；是否包含主人公与指挥官日常聊天用量待确认。

### 6.5 语义盲审（ReviewService）

- 输入固定为：工作准则版本内容；待审任务/要求；产出文本。
- 调用 `ctx.llm.stream`，不传 tools、不附带 session；返回 JSON 由 host 解析（严格 schema + 容错提取）；解析失败按有 issue/格式错误进入修复或轮次处理。
- 模型：执行者产出使用其执行天赋的盲审模型；行政官最终结果使用 `global.inspector.semanticModel`；复盘使用被复盘主体的模型配置。
- 轮次：L1 默认直到 0 issue；L2 默认 4 轮；L3/L4 默认关闭；行政官结果默认直到 0 issue。是否审查与轮次可配置。
- 触发未通过后，引擎把 issue 列表反馈给节点（或让父阶退回子阶，M3）并等待新提交；每轮形成 `Review(round=n)`。
- 只有最终融合结果进入父阶审查；中间融合不审查、不复盘。
- 结构检查与语义盲审由引擎在同一正式审查周期内协调；两者结果都必须记录，全部满足配置才通过。

### 6.6 结构性监察（InspectionService）

- 三项检查固定为原则性、一致性、完备性；每项形成 `CheckReport`。三检缺一不可。
- 原则性：运行已配置的规则集/工具（如 Coverity、clang-tidy、lint、schema 校验），聚合工具结果；若没有可执行规则，则检查已声明原则的符合性并明确记录判断依据。
- 一致性：检查产物内部自洽与跨处一致性；输入可包含相关产物与必要证据，不要求执行会话历史；输出带冲突位置与规范来源。
- 完备性：检查声明范围覆盖、分支、状态、边界、互斥/对立/分治情形；无理由遗漏为 issue。
- 自洽性：作为一致性报告的子项，不单独建表或建模为第四项监察天赋。
- 输出契约：每个 finding 带 severity、位置、证据、规则/工具 id（如适用）；豁免必须记录理由与批准者。
- 任何一项 `not-run`/`blocked` 时，结构检查不能判通过；可进入补证或失败流程。
- 结构检查是必要门禁，不替代行为正确性、事实正确性或需求验收。

### 6.7 复盘（RetrospectiveService）

- 触发条件：任务所有工作阶段完成、行政官提交最终结果并通过正式审查后，进入复盘阶段（默认 S5）。只有配置了复盘的层级保留实例；默认 L1 与行政官。
- 保留实例：树中仍在 active 且层级配置为复盘的节点，以及行政官 Session；其他节点按 spec 释放；S5 不重建保留节点。
- 生成顺序：
  1. 找出需要复盘的节点，按层级自深到浅（或按依赖）处理；某节点总复盘 = 已复盘子阶复盘 + 自己复盘；未配置复盘的子阶不产出复盘；未复盘子阶下面有复盘子阶的情况待定。
  2. 引擎向节点发送复盘请求（`followup`），节点通过 `echelon_submit_retrospective` 提交内容并保留 session。
  3. 各节点总复盘逐级上交，最后行政官汇总全部复盘 + 自己的复盘，形成行政官总复盘。
  4. 若该层级需要审查，对**汇总后的总体复盘**发起一次 `Review` + `Inspection`（ interiors 按配置多轮），由监察员执行。
  5. 通过后由主机按四类产出写入资产新版本；由 `AssetService` 标记 `provenance = retrospective`。
- 复盘输出写入规则（初版）：
  - `talentMaterials`：按 `talentId` 追加到对应执行天赋内容的下一个版本；
  - `charter`：追加到工作准则下一个版本；
  - `skills`：创建或更新 skill 资产的下一个版本；
  - `project`：向对应项目档案追加摘要/关键词/来源，只记录来源，不复制原始信息。
- 冲突/合并规则、长度限制、引用格式在 M2 细化。
- 复盘反馈的机器侧写入由行政官在树内汇总；多个行政官并发写入时经全局串行队列/版本控制，冲突策略待定。

### 6.8 自定义 Agent 与问题/辩论（M3）

**自定义 Agent（A-3）**：

- `customAgents` 定义：名称、说明、模型配对、指令、绑定的 skill/tools、是否继承工作准则、是否允许读项目档案等。
- 在 `stageSequences` 中作为 `{ kind: 'custom', customAgentId }` 阶段插入；主人公编辑阶段序列并形成新版本；树创建时 pin 版本（A-7）。
- 进入该阶段时，引擎创建临时 DSH Agent（或按配置的常驻会话），把上一阶段产出作为输入，等待结果提交工具；该 Agent 不属于执行者树。

**问题/辩论（spec 12）**：

- 设计为引擎管理的 `Debate` 线程；节点调用 `echelon_ask_parent` 提出问题，引擎记录并投递父阶，父阶通过回答/工具回复；每层 4 轮（可配）。无解则上升至父阶的父阶，直至行政官，行政官 4 轮后提交指挥官，由指挥官向主人公请求裁定。
- 父阶需要等待其他子阶结果才能回答时：线程进入等待，子阶等待、父阶继续其他工作。
- 兄弟阶之间不交换上下文；只有父阶看到子阶的汇报/产出/请示。
- M3 才实现；M1 中执行者不能发起问题/辩论。

## 7. 引擎流程

### 7.1 接收任务

```text
主人公 → 指挥官（常驻会话）
  ├─ 短事务（意见、征询等）→ 指挥官直接回复；不创建树、行政官或正式审查
  └─ 长任务
       → 指挥官调用 echelon_dispatch_task
       → Engine 创建 Tree（状态 planning；pin 资产版本）
       → 创建行政官会话（administratorSessionId）
       → 引擎把任务包/资产 pin/限制交给行政官
       → 行政官调用 echelon_submit_stage_plan
       → Engine 校验并应用：创建初始执行者与 NodeRun；Tree 进入 running
```

- 长任务的初始阶段由 `startStage` 决定（默认 S1）；若指定中间阶段，校验该阶段在 pin 的阶段序列中存在。
- 指挥官完成分发后继续可响应主人公；行政官独立运行。
- 直接表单入口（如保留）同样创建树与行政官，不绕过行政官拆解。

### 7.2 阶段内节点执行

对每个活跃 NodeRun：

1. 确保 DSH Agent 存在（创建或恢复；per-agent sections/tools/model）。
2. 发送节点任务（任务包含祖先任务链、项目档案、上一阶段产出等）。
3. 运行 Agent；可能 delegate、继续未阻塞工作、提交 result、结束 turn 等待。
4. 引擎监听提交与子节点事件；所有子节点 final result 就绪后，把子结果投递给父阶。
5. 节点没有子节点且提交结果，或融合完成后提交，则进入正式审查循环（语义盲审 + 结构三检）。
6. 审查通过或达到配置轮次后 NodeRun complete；最终结果上交给父阶/树根。
7. 父阶收到全部子阶 complete 后才能产出自己的最终融合。

**“父阶融合”协议**：

- 父节点 final result 由父节点 Agent 在拿到全部子节点 final results 后通过 `echelon_submit_result` 提交。
- 引擎不会自行把子结果拼成父结果；父节点负责信息融合。
- 只有最终融合结果进入父阶审查；中间融合不审查、不复盘。

**审查后的返工**：

- 节点自身审查失败时，引擎把 issues 发回该节点，修改后重新提交；轮次递增。
- 父阶最终结果审查发现子阶问题：M3 用 `echelon_request_rework` 退回子阶；M1 可先降级处理并在文档中明确。
- L2 4 轮后即使仍有 issue，按 spec 上交最终结果；L1/行政官 0 issue 循环使用 safety cap 兜底。

### 7.3 阶段结束与切换

1. 一个阶段所有活跃节点 NodeRun 达 complete（且对应正式审查结束），根层汇总结果就绪。
2. 若之后还有工作阶段：
   - 引擎把上一阶段汇总/树状态/待整合信息发给行政官；
   - 行政官调用 `echelon_submit_stage_plan` 规划下一阶段；
   - 引擎校验并应用：释放不需要的活跃节点（Session 留存审计）；保留仍能服务的节点；创建新节点/会话；写入 treeChangeSummary/阶段快照；
   - 进入下一阶段并启动 NodeRun。
3. 若该阶段是最后一个工作阶段：
   - 行政官调用 `echelon_submit_final_result` 提交最终结果并确认完成；
   - 进入正式审查（语义盲审 + 结构三检）；
   - 通过后进入复盘阶段（默认 S5）；如阶段序列定义自定义阶段在最后，则按顺序处理。
4. S5 复盘阶段不经过阶段规划；引擎按复盘配置进入复盘流程（6.7），然后形成最终报告。
5. 阶段变更摘要写入最终报告。

- **阶段以整棵树为单位**：引擎不允许部分节点进入下一阶段。
- 阶段切换时“保留/重建”由行政官计划明确；引擎按 plan 执行，不做模糊匹配。
- 阶段序列被主人公修改时，运行中的树仍使用 pin 版本；新任务才使用新版本。

### 7.4 完成与报告

- 顺序：工作阶段完成 → 行政官最终结果（正式审查通过）→ 确认整单完成 → 复盘阶段 → 复盘写入 → 最终报告 → 指挥官交付主人公。
- 最终报告（M2）内容：
  1. 任务结果（行政官最终结果）；
  2. 每次阶段切换的树变化摘要；
  3. 每个执行者（含已释放）及其执行天赋、tier、父节点、生命周期摘要；
  4. token 总计 + 按模型 + 按执行者（含已释放）+ 按角色（管理、执行、语义盲审、结构检查、复盘）分类；
  5. 复盘引起的资产版本变更；
  6. 可供主人公改进的诊断信息。
- 报告存入 Tree；UI 可复制/导出；是否作为对话消息发送主人公由 UI 决定。
- 主人公可查看进度：UI 实时显示树、当前阶段、活跃节点、审查轮次、等待原因。

### 7.5 取消、失败、回滚

- 主人公取消（经 UI/指挥官）：
  - 取消请求 → 引擎取消所有树内 Agent 当前 turn；不再启动新的审查/子节点；标记 Tree canceled；记录事实。
  - 取消后的会话保留审计；不自动进入复盘/写入资产；是否输出部分报告待定。
- 模型/网络失败：
  - 工具调用失败由 DSH agent loop 处理；模型请求失败可能结束 turn。引擎按可配置重试策略重试节点/审查，超过上限标记失败并通知主人公。
  - 外部原因（模型不可用）不进入复盘；失败处理与重试上限可配置。
- 阶段回滚（M3）：
  - 阶段边界保存 TreeSnapshot；回滚时恢复快照，按需重建已释放执行者实例。
  - 触发者、可回滚层数、与 token 统计/审查状态的关系待确认。
- 预算/时长/并发上限：在 `global.limits` 配置；M1 记录并在超限时取消/失败；默认值待定。
- safety cap：0 issue 审查循环使用绝对/轮次上限，防止永不收敛；模型输出格式错误也计入上限。

### 7.6 并发与调度

- 一棵树同一时刻只有一个阶段；阶段切换期间阻塞新的节点启动；阶段内节点可并行。
- 树的 actor 串行处理事件；Agent turn 在 actor 外异步进行；结果事件回到 actor。
- 最大叉数/深度在 delegate 与阶段计划应用时校验；配置变更只影响新任务（A-7）。
- 兄弟节点并行上限、全局同时运行节点上限、模型并发由配置控制。
- 长任务期间指挥官会话不被占用；多个行政官会话可并行。

## 8. Client UI 与主人公接口

### 8.1 DSH 侧挂载

- Sidebar 入口：`ctx.slots.inject('sidebar.panellist', ...)`，当前 M0 id 为 `echelon`，label 为 `Echelon`。
- 主面板：`main` keyed slot 注册 key `echelon`；`ctx.layout.selectPanel('echelon')` 可打开。
- 可添加 `sidebar.panellist.trailing` 显示活动任务数（后续）。
- 不使用/不替换 DSH 的 Conversation 主面板与 Settings 外壳。
- 使用 `--dsw-alias-*` 主题 token；zh/en 字典通过 `ctx.locale` 注册。
- Client 文件通过 `dsh.client` + `./client` 导出并由 DSH module loader 加载；不打包第二份 React。

### 8.2 面板结构（M1 计划）

- **对话**：主人公与指挥官的对话；短事务直接回复；显示任务卡片/进度摘要。
- **任务**：树列表（状态、当前阶段、创建时间、token）；选中树显示树图（层级、执行天赋、状态、保留/释放）、当前阶段、审查轮次、结构检查摘要、取消按钮、报告。
- **设置**：
  - 执行天赋（分类、描述、内容、最小技能集、工具白名单、执行/语义盲审模型配对）；
  - 工作准则、技能包/skill、项目档案；
  - 阶段序列（默认 S1–S5）；
  - 管理模型（指挥官/行政官共享）、监察员语义盲审模型与结构检查工具；
  - 自定义 Agent 与提案（M3）。
- **主人公设置**：放在 Echelon 面板内；不单独占用设置壳。

### 8.3 Host API

- M0 当前使用 `connection.fetch.register` 注册 `/api/echelon/state`、`/api/echelon/chat`、`/api/echelon/self-test`，并使用已认证的 Host 路由（M0 已完成）。
- M1 建议在保持认证的前提下扩展 REST；若 DSH 的 `webServer.register` 认证与 `connection.fetch` 更合适，以实际 API 为准。
- 建议路由（草案）：
  - `GET /api/echelon/bootstrap`：模型列表、当前设置、天赋/工作准则/技能元数据、当前任务摘要、聊天最近消息、当前有效版本。
  - `GET /api/echelon/trees`、`GET /api/echelon/trees/:id`：任务列表/一棵树（节点、阶段、审查、结构检查、报告、token）。
  - `POST /api/echelon/trees`：直接创建长任务（可选入口；仍创建行政官）。
  - `POST /api/echelon/trees/:id/cancel`：取消任务。
  - `POST /api/echelon/chat`：向指挥官发送消息；不阻塞 HTTP。
  - `GET /api/echelon/chat?since=`：读聊天增量。
  - `GET/PUT /api/echelon/talents`、`/api/echelon/charter`、`/api/echelon/skills`、`/api/echelon/stages`、`/api/echelon/custom-agents`：配置与资产编辑（写新版本）。
  - `GET /api/echelon/assets/:id/versions`：版本历史。
  - `GET /api/echelon/proposals`、`POST /api/echelon/proposals/:id/decide`：M3 待决定项。
  - `GET /api/echelon/events`：SSE 推送树/聊天/任务变化；M1 可先用轮询。
- 聊天与任务进度采用 HTTP 202 + 增量读或 SSE；不在 POST 内同步等待 Agent 完成。
- 使用 DSH 的 `owner` principal 作为认证来源，产品角色名称为主人公；仍需检查 `peer` 与 owner 身份。

### 8.4 聊天与任务派发流程

- 聊天 POST 先写入 `chatMessages`（主人公角色）并入队；后台 worker 将消息通过 `followup` 送入指挥官会话。
- 指挥官可调用 `echelon_dispatch_task` 创建长任务；普通短事务在助手回复中直接完成。
- 指挥官的普通回复在 turn 结束后由 worker 收集，写入 `chatMessages`（指挥官角色）。
- 主人公直接表单创建长任务时，仍创建行政官规划，保证命令链一致。
- M0 当前仅实现与指挥官的简单对话与自检；M1 扩展任务链路。

## 9. 测试与验收

### 9.1 单元测试

- `StagePlan` 应用/校验：深度、叉数、parent 有效、保留/释放/任务变更、树变化摘要。
- 节点状态机：delegate、submit、活跃子节点拒绝、父阶融合、释放/保留、S5 保留。
- 语义盲审循环：各层级轮次、0 issue、L2 4 轮、模型输出异常、安全上限、token 归属。
- 结构检查：三检缺一不可、not-run/blocked 不能通过、自洽性归入一致性、证据完整性。
- 复盘聚合：父子复盘、配置层级、四类产出、资产版本写入、一次审查对象。
- 资产 pin：运行期间编辑不影响已运行任务；新任务读取新版本。
- 用量聚合：分模型/分节点/含已释放；管理、语义盲审、结构检查、复盘用量归属。
- 取消/失败/重启恢复：状态转换与幂等性。

### 9.2 组件/集成测试

- 使用 fake `AgentRuntime`（脚本化工具调用）驱动引擎全流程，不依赖真实模型。
- 使用 DSH agent-loop testkit / LLM mock（如可用）做 Host 集成测试。
- 真实 DSH 上验证：plugin bundle 安装、面板出现、认证 API、指挥官会话、per-agent sections/tools、usage 读取、Session 不在 Workspace 列表出现。
- 手工/真机场景：
  1. 短事务：主人公询问看法 → 指挥官直接回复，不创建树；
  2. 长任务“写一个小工具”：创建行政官、S1–S4、编码/单测/集成测试、语义盲审 + 结构检查；
  3. 研究/写作任务：实证洞察、语言沟通、视觉美学等执行者协作，含返工；
  4. 多个长任务并行：多个行政官同时运行，指挥官仍可对话；
  5. 网格/边界场景：结构检查三检缺一、语义盲审无上下文。
- UI 验证按 DSH 页面/面板验收方法；浏览器视觉与点击在当前环境仍待实机确认。

### 9.3 M0 验收状态

- 已安装 `@local/echelon`；侧栏出现 `echelon` 入口；`sidebar.panellist` 与 `main` 槽位 active。
- storage domain `echelon` 创建；指挥官会话跨重载保留；`echelon_ping` 真实工具调用成功；token 用量读取成功。
- 旧 M0 插件、旧 M0 存储/会话已清理。
- 浏览器视觉与手动点击仍待实机确认（见 M0 报告）。

## 10. 里程碑与 MVP 拆分

### M0 — DSH 接入验证（已完成）

- 建立 `echelon` bundle 骨架、locale/icon、Host/Client 入口；
- 注册 `sidebar.panellist` + `main` 面板；
- 打开 storage domain 并完成最小读写；
- 验证 Agent 创建、per-agent prompt/tools、`followup`/`whenIdle`、usage 读取；
- 验证内部 Session 不进入 DSH Workspace 列表；
- 与指挥官的最小对话与自检；
- 结果：插件本地安装、DSH Web 加载；重启后数据/会话恢复。

### M1 — 任务执行核心（首个纵向切片）

范围：
- 指挥官常驻会话 + 短事务直接回复；`echelon_dispatch_task` 创建长任务与行政官；
- 行政官独立会话；默认阶段 S1–S4；初始/阶段规划、最终汇总；
- 树结构、深度/叉数限制、递归 delegate、节点保留/释放/重建；
- 节点执行（工作准则/执行天赋/技能最小集/任务链/项目档案注入）；
- 正式审查：语义盲审（L1/L2/行政官）+ 结构性监察三检（基础实现，工具集可配置）；返工、父阶融合、行政官 final result 审查；
- 取消、进度、基本失败/重试；
- 最小设置 UI（模型配对、工作准则、天赋内容、技能最小集、阶段查看）；
- token 记账与报告（尚未含 S5 复盘资产变更）。

不包含：S5 复盘写入、资产历史 UI、自定义 Agent、问题/辩论、阶段回滚、月度考核、额外 skill 加载、独立桌面壳。

验收：完成一段真实长任务的 S1–S4；短事务不建树；行政官成为树根；结构三检缺一不可；语义盲审与结构检查结果、节点树与 token 报告正确；取消/重启/恢复路径可测试。

### M2 — 复盘与 RSI 闭环（首个可用 MVP）

范围：
- S5 复盘阶段：默认 L1 + 行政官；需要复盘的实例保留、S5 不重建；
- 复盘聚合、一次监察员审查（语义盲审 + 结构三检，可多轮）、四类沉淀；
- 资产新版本写入（工作准则、天赋素材、skills、项目档案）；
- 最终报告在复盘之后生成，包含复盘引起的资产变更与完整 token 分类；
- 资产版本历史 UI / 复盘变更查看；
- 新任务读取新资产版本（pin 语义）。
- M1+M2 = 首个可用 MVP；仍未包含 M3 功能。

### M3 — 补齐余项

- 问题/辩论与等待（`echelon_ask_parent`、逐级升级、主人公裁定）；
- 父阶审查发现子阶问题退回返工（`echelon_request_rework`；若 M1 未实现）；
- 阶段回滚与快照恢复；
- 主人公可编辑阶段序列、执行/监察天赋集合、模型与自定义 Agent；提案管理；
- 自定义 Agent 作为自定义阶段 handler；
- 额外 skill 加载；
- 持久化恢复加固、事实日志回放/对账；
- 月度考核/反馈机制；
- 可选 Electron 桌面壳、IM/移动端等。

## 11. 风险与待确认事项

### 11.1 需要主人公确认的语义假设

1. **短事务/长任务判定**：自动判定的边界、谁能覆盖判定、短事务是否需要可选审查。
2. **A-3**：自定义 Agent 作为自定义阶段 handler，而不是执行天赋执行者；是否/如何接受审查、复盘、注入工作准则、是否有祖先任务链。
3. **A-6**：内部 Session 不进 Workspace 的隐藏方式；M0 已验证数据层，浏览器视觉仍需确认。
4. **管理模型/角色权限**：指挥官与行政官并发编辑资产、各自自主性范围、行政官是否可直接向主人公发送消息（当前设计为不允许）。
5. **结构检查实现**：原则性工具集（Coverity、clang-tidy 等）的接口、结果归一化、证据格式、豁免/复核流程；一致性与完备性是否仅用 LLM + 证据。
6. **审查默认策略**：L1/L2/行政官轮次是否保持不变；短事务是否完全绕过审查；是否允许创建自定义审查层级。

### 11.2 其他待定项

- **T1 阶段起始/跳阶段/回滚**：谁选择 startStage、谁可触发回滚；是否允许主人公从 UI 选择。M1 只支持创建时选择 startStage；回滚在 M3。
- **T2 问题/辩论**：升级时由谁与原阶辩论、轮次计数方式、父阶不回应超时、待主人公裁定的呈现方式。M3 前定稿。
- **T3 复盘**：非复盘层级下方存在复盘层级时的聚合规则；复盘写入的合并/冲突规则；复盘审查的具体模型/轮次；L1 复盘本身的轮次；复盘是否可配置为“只保存不写入”。
- **T4 工具/技能**：技能包最小集与工具白名单默认内容；额外 skill 的可发现性与权限；工具/skill 边界。
- **T5 token**：总 token 是否包含指挥官日常对话；是否包含报告生成调用；输入/输出/缓存 token 展示口径。
- **T6 主人公权限边界**：主人公编辑资产/阶段对运行中任务的影响（当前为 pin，不影响）；是否允许直接编辑项目档案。
- **T7 失败**：哪些内部失败需要复盘；外部失败（模型不可用）不复盘；重试、超时、取消后的实例处理。
- **T8 资产版本**：版本粒度、保留/删除、回滚方式；模型配对是否随天赋资产一起版本化；项目档案版本展示。
- **T9 自定义 Agent**：输入/输出契约、上下文、工具/技能、审查/复盘、是否占用树节点/深度、失败与清理。
- **T10 阶段序列**：主人公编辑后新任务生效还是即时生效；是否允许删除内置 S1–S5。
- **T11 管理模型选择**：“推理能力强”的评估标准；是否提供预设推荐/自动选择；模型不可用替代策略。
- **T12 并发/限额**：默认并发、token 预算、超时、最大节点数、0 issue 循环绝对上限。
- **T13 重启恢复**：运行中 Agent turns 恢复策略；任务恢复是否需要主人公确认。
- **T14 数据与隐私**：Session 清理策略；是否将内部 Session 排除于 DSH 搜索/导出。
- **T15 初始 seed 内容**：工作准则默认文本、7 执行 + 3 监察天赋的解题思路/检查配置/基础技能、初始阶段计划模板。
- **T16 指挥官/行政官并发**：多个行政官并行时资源上限、结果回传、会话回收。
- **T17 监察员实例化**：三名监察员是固定会话还是按需直接调用；审查员自身的质量复核。
- **T18 资产写入并发**：指挥官与行政官并发编辑的冲突解决；全局串行队列的适用范围。

### 11.3 工程风险

- **Session 隐藏假设**：若内部 Session 在 DSH 界面可见，需要 UI/Plumbing 方案；M0 已验证数据层。
- **DSH API 版本**：0.3.0-rc.2 是 rc；接口可能在 0.3.x 内变动。固定 `engines.dsh` 并对升级做回归。
- **工具协议可靠性**：模型可能不调用必需工具或参数错误；用 schema、repair turn、guard、测试夹具降低风险。
- **上下文预算**：阶段规划、树输出、管理 Agent“熟读”工作准则/天赋可能很大；需要摘要、token 监控与预算上限。
- **持久化一致性**：无跨表事务；采用树聚合根与串行写入，但资产版本/树引用仍需对账与恢复；M1 必须测试中断场景。
- **Agent 数量与资源**：最大深度 4 + 默认最大叉数 7 可产生大量节点；需要并发/预算/超时保护。
- **插件依赖安装**：bundle 的依赖（zod 等）在本地安装/升级时需正确声明；M0 已解决。
- **UI 构建**：当前 M0 的 `client.js` 无构建步骤，直接加载；M1 若增加复杂 UI 再评估构建。
- **DSH 自带 Agent prompt/工具**：默认 preset 可能带来自带系统提示/工具；必须通过 scoped sections/restrictions 验证工作准则与工具集符合 spec。
- **提示注入/安全**：外部工具结果和项目文件可能包含指令；层级隔离与权限只约束通信拓扑，不自动防御 prompt injection。

## 12. 参考

- 本仓库规格：[spec-v0.1.md](./spec-v0.1.md)
- 分层架构：[architecture-v0.1.md](./architecture-v0.1.md)
- M0 报告：[m0-integration-report.md](./m0-integration-report.md)
- DSH 运行实例：`0.3.0-rc.2`
- DS-Bot 参考：
  - <https://github.com/Fei-Craft/DS-Bot>
  - <https://github.com/Fei-Craft/DS-Bot/blob/main/docs/README.md>
  - <https://github.com/Fei-Craft/DS-Bot/blob/main/ds-bot/package.json>
  - <https://github.com/Fei-Craft/DS-Bot/blob/main/ds-bot/cordis.patch.yml>
- 相关 DSH 包文档（安装内）：
  - `@deepseek-ai/dsh-agent`（创建/驱动/上下文注册/事件）
  - `@deepseek-ai/dsh-agent-loop`（turn、step、usage、恢复）
  - `@deepseek-ai/dsh-tools`（`defineTool`、限制、guard）
  - `@deepseek-ai/dsh-system-prompt`（section 注册与作用域）
  - `@deepseek-ai/dsh-storage-domain`（`defineDomain`、KV 读写）
  - `@deepseek-ai/dsh-client-ui-layout`（`main` panel、`sidebar.panellist`、`selectPanel`）
  - `@deepseek-ai/dsh-client-ui-sidebar`（面板入口 contract）
  - `@deepseek-ai/dsh-tool-skill` / `@deepseek-ai/dsh-skill`（后续额外 skill 加载）

## 13. 工程骨架

```text
echelon/
  package.json              # name @local/echelon、engines.dsh、dsh.bundle/dsh.client、exports、files
  cordis.patch.yml          # 插入 echelon host 行
  index.js                  # DSH bundle 入口；只组装 Core 与 DSH 适配器
  client.js                 # DSH client module（当前无构建步骤；lazy factory）
  icon.svg
  locale/en.json
  locale/zh.json
  docs/spec-v0.1.md
  docs/tech-design-v0.1.md
  docs/m0-integration-report.md
  docs/architecture-v0.1.md
  src/core/                 # Echelon Core：领域、端口、服务、诊断
  src/adapters/dsh/         # DSH harness、存储与前端 HTTP 适配器
  src/client/               # 面板与设置 UI 源码（后续复杂 UI）
  src/shared/               # 常量、schema、共享类型（后续）
  test/                     # node:test 单测与 fake runtime 集成测试
```

- Host 当前使用 ESM JavaScript + JSDoc；复杂 UI 出现后再引入 JSX/构建步骤。
- 依赖策略：`zod` 作为运行时依赖；DSH 包按运行版本声明为 peer/engine 条件；`engines.dsh` 是版本门槛。
- M0 现状：`index.js`、`client.js`、`src/core/`、`src/adapters/dsh/`、`locale`、`icon.svg` 已迁移为 Echelon 品牌与指挥官会话；完整引擎、审查与监察服务在 M1/M2 实现。

## 14. 变更记录

- 2026-12-18 v0.1：基于原规格与 DSH 0.3.0-rc.2 接口编写初始技术设计，覆盖 M0–M3 里程碑与待确认项。
- 2026-12-19 Echelon 开发基线：产品更名为 Echelon；角色体系改为主人公 → 指挥官 → 行政官 → 执行者；新增监察员职责（语义盲审 + 结构性监察三检）；M0 代码与图标迁移完成；本技术设计按新架构重写，移除旧的单一管理角色假设与旧命名。
- 2026-12-20 分层重构：提取 Echelon Core（角色、7+3 天赋、组织默认规则、HarnessPort/StorePort、通用指挥官服务）；DSH 专用代码拆成 `src/adapters/dsh/` 下的存储、harness 与前端适配器；DSH 入口只做组装；M0 storage domain 与数据兼容。
