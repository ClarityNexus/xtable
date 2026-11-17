# Hooks / 工厂命名与拆分契约

范围：`packages/*/src`（`xtable` / `shared` / `plugin-*`）。  
本文件是团队约定；审计报告只作背景，不以报告条目覆盖本契约。

## 1. `use*` vs `create*`

| 前缀 | 何时使用 | 允许 |
| --- | --- | --- |
| `use*` | 有独立响应式生命周期，或必须在 `setup` 中调用（`inject` / `watch` / `onMounted` 等） | 持有 ref、注册副作用、绑定 DOM |
| `create*` | setup 内工厂：接收依赖、返回方法/状态袋，由调用方编排生命周期 | 可创建 ref/computed，但**不**自行 `watch` / lifecycle / `inject` |
| `utils/` | 纯函数、无 Vue 耦合 | 不进 `hooks/` |

规则：

1. **文件名与主导出一致**（`useFoo` ↔ `use-foo.js`；`createFoo` ↔ `create-foo.js`）。
2. 编排层用 `use*`（例如 `use-keyboard-nav` 负责 `watch` 绑事件）；其内部焦点/按键/揭示面用 `create*`。
3. 允许保留「含 ref 的 `create*` 状态工厂」；不要为了过规则把工厂改名为 `use*`。
4. 灰度残留（如 filter worker pool 内的 `toRaw` / `nextTick`）可以留在 `create*`；新增代码按上表，禁止无差别全改 `use*`。

## 2. 拆分边界（防碎片）

允许：

- 按**交互域**切开：数据管线 / 交互 / 渲染；表头编排 vs 内容；单元格按列类型（selection / tree / edit / default）。
- 键盘导航：编排 `use*` + `createKeyboardNavFocus|Keys|Reveal`。

禁止：

- 为过行数再抽 80–150 行「卫星薄辅助」。
- 把「if + 包一层 Trigger」拆成独立文件。
- 复制 `inject` 薄壳到每个组件之外再横向复制更多「仅 inject / 仅浅封装」文件。

`use-table-pipeline` / `createPublicApi`：按数据 / 交互 / 渲染域接线（阶段袋 + `createPublicApiData|Interaction|Render`）；禁止再抽 80–150 行薄辅助。

薄壳取舍：

- `use-injected-body-ctx`：**保留**（`inject` 必须在 setup，多处复用）。
- 单调用点的 20–40 行工厂：优先内联到调用方，不要单独堆文件。

注释（分区与行内）：

- **保留**：长文件按职责域切开；setup 内默认 `状态 → 方法 → 派生 → 侦听`；解释非显而易见的不变量、竞态、兼容别名、刻意不做某事。
  - **例外**：方法闭包依赖 `computed` / 派生值时，允许 `状态 → 派生 → 方法 → 侦听`（避免 TDZ / 前向引用）；无此依赖时勿倒腾顺序。
- **删除**：
  - 只复述「下面是常量/工具/入口/导出/render」、整文件仅一条总标题、「实现见 xxx」易过期指路；
  - 复述下一行控制流（`如果…则` 紧贴 `if`、`卸载时…` 紧贴 `onBeforeUnmount`、`清除定时器` 紧贴 `clearTimeout`）；
  - 尾随标识复述（如 `useFilterWorker(); // 过滤 Worker`）；
  - 字面量旁多余的 `@type {string}`（已有说明性摘要时）。

## 3. 公开 API / semver 纪律

包版本见 `packages/xtable/package.json`（当前预发布也按下列意图管理，避免 silent break）。

### 3.1 对外表面（改了就要想版本）

| 表面 | 入口 | 文档 |
| --- | --- | --- |
| 包根导出 | `ClarityXTable` / `XTable`、`createTableActionHost`、`pluginApiVersion` / `registerTablePlugins` | 本文件、`rfc-table-action-plan.md` |
| 实例方法（`expose` / `ref`） | `createPublicApi` → `createPublicApiData\|Interaction\|Render` | `expose-api-map.md` |
| 组件事件 | `emits.js` | `emits-contract` 单测 |
| 组件 props | `interface.js` + 类型 | props-contract 单测 |
| Action 运行时宿主 | `createTableActionHost` + shared `createTableActionRuntime` | `rfc-table-action-plan.md` |

根 `exports` 的 `./utils/*`、`./locales/*`、`./theme/*` 亦视为已发布路径：删除或改签名按 breaking 处理。

### 3.2 版本意图

| 变更 | 版本意图 | 例子 |
| --- | --- | --- |
| 删除/改名公开方法或事件、改必选参数语义、破坏 `filter-change` 的 `rows`/`datas` 同引用约定 | **MAJOR**（预发布可用次版本明示 breaking，但 PR 必须写明） | 去掉 `toggleRowExpansion`；只写 `rows` 不同步 `datas` |
| 新增可选方法/事件/props、扩展可选载荷字段（旧调用方不变） | **MINOR** | 新增只读实例方法 |
| 内部重构、性能、文档、纯 bugfix（公开契约不变） | **PATCH** | hooks 文件拆分、注释、测宽指纹修复 |

插件经 `host.expose` / `pluginMethods` 登记的方法名若与核心公开名冲突，仍由 `createPublicApi` 抛错；新增核心公开名视为可能占用插件空间 → 至少 MINOR，并在 PR 说明。

### 3.3 提交 / PR 隔离（硬规则）

1. **行为契约变更**（实例 API、emits、ActionHost、`filter-change` 别名）不得与**纯内部** rename / 拆文件 / 注释 写在同一提交。
2. ActionHost 或运行时语义变更：单独提交 + 指向 `rfc-table-action-plan.md`；宿主场景（manufacturing / playground）同步或显式声明兼容窗口。
3. 仅内部搬家：commit 信息用 `refactor(xtable):`，正文写清「公开契约无变更」。
4. 合并前至少跑与表面相关的 unit：`expose-align`、`emits-contract`；涉及 ActionHost 时加 shared / 场景侧回归。

对照表：`docs/expose-api-map.md`。

## 4. `filter-change` 载荷

- 可枚举键：筛选条件 `Record<field, values[]>`。
- 非枚举：`rows`（推荐）与历史别名 `datas`，**同一属性描述符、同一数组引用**。
- 消费方：新代码读 `rows`；不要对 `rows` / `datas` 分叉赋值（改一侧不会同步到另一侧的「第二份数据」，因为本是同一引用；若替换描述符或只写一侧会破坏别名约定）。
- 不要把该事件当作最终视图提交完成通知。

## 5. 命名对照（产品 / 组件 / CSS）

| 用途 | 符号 / 前缀 | 说明 |
| --- | --- | --- |
| 公开组件（安装后） | `XTable` | 与 `ClarityXTable` 同一组件；文档与示例优先写 `XTable` |
| 源码 / withInstall 名 | `ClarityXTable` | 包内默认导出身份 |
| Props 定义对象 | `clarityTableProps` | `interface.js` 导出；勿另起平行命名 |
| 表级可否展开 | `rowExpandable` / `expandable` | 并存时以 `rowExpandable` 为准（列级仍用 `column.expandable`） |
| CSS / 主题类前缀 | `clarity-xtable` / `clarity-xtable--*` | 含 BEM 修饰；主题属性 `data-clarity-theme` |
| 组件 inject 键 | `TABLE_COMPONENT_KEY` 等 `constants/inject` | 插件与内部子树共用；新增键须进同一文件 |

检索时：用户文档与 playground → `XTable`；改 props 契约 → `clarityTableProps`；改样式 → `clarity-xtable`；改 provide/inject → `constants/inject`。

## 6. `flush: 'sync'` 允许名单（xtable）

默认用 `flush: 'pre'` / `'post'`。**仅下表位置允许 `flush: 'sync'`**，且调用处须保留「为何不能 post」的行内注释；新增 sync watch 须先改本表再合入。

| 位置 | 契约 |
| --- | --- |
| `hooks/use-sort.js` — 单列 `singleSortState` watch | 同 tick 跑 `commitSortChange`，保证 emit 与 `filteredData` 一致 |
| `hooks/use-row-index.js` — `dataSource` / `rowKey` / `selectable` watch | 同 tick 重建/增量索引，供筛选、选择、虚滚立刻读 `byKey` |
| `hooks/use-column-widths.js` — `observeContainerWidth` 内 `needsContainerWidth` watch | 同 tick 写入 `containerWidth`，避免 `layoutWidths` 一帧为 0 |

插件包（如 `plugin-range`）自有 sync 点不在本表；改 xtable 核心时勿复制 sync 到名单外路径。
