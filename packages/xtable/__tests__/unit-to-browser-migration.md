# XTable Unit 测试迁移 Browser Mode 清单

## 目标与范围

将 `packages/xtable/__tests__/unit/` 中非纯计算测试迁移到 Browser Mode，优先合并到现有浏览器测试；没有合适承载位置时新增测试文件。测试同时包含纯计算与非纯计算断言时，拆分后分别保留，不按文件整体删除。

本清单依据当前工作区的 49 个 Unit 测试文件和已有 Browser 测试静态盘点。迁移已开展：`plugin-host` 的完整表格集成已在先前迁移，`callback-contracts` 和 `controlled-sort-filter` 已有部分 Browser 覆盖，列宽迁移已完成；其余待迁移内容仍需逐项验证。本清单不是性能基准。

## 分类与验收原则

- 纯计算：直接对受控输入验证算法、归一化、静态结构或同步协议。局部对象、Map、Set 或 spy 不自动使其成为浏览器集成测试。这类测试保留 Unit。
- 非纯计算：测试主体依赖或验证 Vue 响应性、生命周期、DOM、浏览器事件、计时器、异步调度、Worker 或外部环境。优先评估迁入 Browser Mode，内部 Hook 和可控 mock 也不自动排除。
- 混合测试：分别迁移环境相关断言与保留纯计算断言；如内部引用、调用次数、调度顺序也是原契约，需在 Browser 的可控宿主继续断言，不能仅以页面结果替代。
- Node 专属例外：直接依赖文件系统、Node 模块或 Sass 编译的测试暂留当前 Unit project；其运行在 Node 进程中的 jsdom 环境，并非独立的 `node` environment。若未来拆出无 Node 依赖逻辑，再评估 Browser。不能把异常测试移除后称为全部迁移完成。
- 覆盖状态以原测试**实际断言**为准，不按测试标题推断。现有 Browser 测试仅在覆盖配置、参数分支、事件、生命周期、时序及断言均等价时，才可合并并删除对应 Unit 用例；下表的“对照”默认只代表部分或相关覆盖。
- 挂载完整表格时使用 `@claritynexus/devkit/helpers/browser/mount-table`、真实 UI adapter 和 Browser 测试 API。专门的内部 Hook、异常、调度和依赖隔离测试可使用最小 Browser 宿主及受控 mock，不要把 mock 的结果当作真实浏览器或真实 Worker 集成。
- 尽量按契约补充已有测试，避免机械复制、重复覆盖和人为改变布局。每完成一项，核对全部参数与断言、清理卸载和全局状态，再删除源测试。

## 优先级与执行批次

| 批次 | 范围 | 目的 |
| --- | --- | --- |
| P0 | 完整表格挂载、用户交互、公开 API 和事件 | 优先合并到现有 Browser 测试，减少 Unit 中完整表格挂载 |
| P1 | Hook 响应式、布局测量、状态隔离和生命周期 | 使用真实交互或 Browser Hook 宿主，保留配置、顺序及状态断言 |
| P2 | 大数据、缓存、引用、受控异步、Worker 协议及性能 | 在 Browser 可控环境中逐项验证；真实 Worker 与性能基准单独覆盖 |
| 例外 | Node 文件系统、源码读取、编译及 Node 专属依赖 | 暂留当前 Unit project，记录具体阻碍，不为迁移而改变产品契约 |

执行顺序：先完成列宽组合和事件、分页、选择等已有 Browser 基础较好的用例；再处理布局及状态 Hook；最后处理高成本、大数据和 Worker。表中的优先级可随实际耗时和依赖关系调整，不能据此跳过 P2。

## 逐文件迁移清单

表中源文件均相对 `unit/`，对照文件均相对 `browser/`。测试簇描述覆盖本次识别的非纯计算内容；执行时以源代码为准逐项勾核，而非把一行视作一个测试。

### 处理状态

- **待处理**：尚需迁移或逐项核对非纯计算契约；已有部分 Browser 覆盖不代表剩余迁移已完成。
- **处理中**：迁移正在进行，尚未完成验证。
- **已处理**：已迁移并验证目标用例；纯计算部分仍保留 Unit。
- **保留 Unit**：纯计算或受控同步协议保留在 Unit，不以 Browser 覆盖替代。
- **暂留 Node/jsdom**：存在 Node 专属依赖，暂留运行在 Node 进程中、使用 jsdom 环境的 Unit project。
- **先前已处理，剩余保留 Unit**：先前已迁移完整表格集成，剩余受控同步协议保留 Unit。

| Unit 文件 | 处理状态 |
| --- | --- |
| `column-widths.test.js` | 已处理，25 项纯计算保留 Unit |
| `column.test.js` | 待处理 |
| `column-optimization.test.js` | 待处理 |
| `column-viewport-index.test.js` | 待处理 |
| `data.test.js` | 待处理 |
| `row-index.test.js` | 待处理 |
| `row-key-access.test.js` | 待处理 |
| `selection.test.js` | 待处理 |
| `selection-scale.test.js` | 待处理 |
| `group.test.js` | 待处理 |
| `pagination.test.js` | 待处理 |
| `filter.test.js` | 待处理 |
| `sort.test.js` | 待处理 |
| `controlled-sort-filter.test.js` | 待处理，已有部分 Browser 覆盖 |
| `callback-contracts.test.js` | 待处理，已有部分 Browser 覆盖 |
| `filter-density.test.js` | 待处理 |
| `pivot-origin-sort-view.test.js` | 待处理 |
| `events-payload-align.test.js` | 待处理 |
| `expose-align.test.js` | 待处理 |
| `expand.test.js` | 待处理 |
| `infinite-scroll.test.js` | 待处理 |
| `edit-epoch-protocol.test.js` | 待处理 |
| `drag.test.js` | 待处理 |
| `motion.test.js` | 待处理 |
| `render.test.js` | 待处理 |
| `explicit-layout-lifecycle.test.js` | 待处理 |
| `table-layout-lifecycle.test.js` | 待处理 |
| `scroll.test.js` | 待处理 |
| `span-window.test.js` | 待处理 |
| `table-history.test.js` | 待处理 |
| `table-state.test.js` | 待处理 |
| `plugin-props.test.js` | 待处理 |
| `shared.host.test.js` | 待处理 |
| `worker-fallback.test.js` | 待处理 |
| `worker-pool.test.js` | 待处理 |
| `worker-stale-response.test.js` | 待处理 |
| `perf-gate.test.js` | 待处理 |
| `columnar-store.test.js` | 保留 Unit |
| `context-menu-placement.test.js` | 保留 Unit |
| `grid-aria.test.js` | 保留 Unit |
| `grid-extras.test.js` | 保留 Unit |
| `tree.test.js` | 保留 Unit |
| `emits-contract.test.js` | 保留 Unit |
| `props-contract.test.js` | 保留 Unit |
| `props-emits-partitions.lock.test.js` | 保留 Unit |
| `plugin-host.test.js` | 先前完整表格迁移已处理，剩余保留 Unit |
| `mount-profile.test.js` | 暂留 Node/jsdom，纯计算部分保留 Unit |
| `props-contract.types.test.js` | 暂留 Node/jsdom |
| `theme-styles.test.js` | 暂留 Node/jsdom |

### 列、数据与选择

| Unit 文件 | 非纯计算或混合测试簇 | Browser 对照与待补契约 | 优先级 |
| --- | --- | --- | --- |
| `column-widths.test.js` | `useColumnWidths` 的非法输入、flex、特殊列最小宽、preview/commit/reset、显隐、fit、容器读取、Observer、无 Observer 降级；完整表格 `virtualX=false/true` 两组 | 已迁至 `column-widths.test.js` 的 13 项 Hook 宿主测试及 `layout.test.js` 的两组完整表格测试，保留原断言与调用、清理契约；后者使用真实容器和 adapter，但调整列宽仍直接调用 API，不代表真实拖拽或虚拟窗口裁剪覆盖 | P0/P1 |
| `column.test.js` | 四项 viewport 分桶；特殊列注入、动态开关、规范化、查找、显隐；三项表头渲染顺序 | `column-configuration.test.js`、`column-visibility.test.js`、`selection.test.js`、`virtual-scroll.test.js`。补双右固定列及配置乱序、功能列去重、切换和 reset、表头与表体虚滚窗口差异；spacer 和内部标记可由 Browser Hook 宿主断言 | P1 |
| `column-optimization.test.js` | 自动测量、资源和 fingerprint；列增删、定位、身份、重排，含 `0`/空字符串；分组宽度两组虚滚；阴影遍历/通知、缓存和 DOM 扫描 | `layout.test.js`、`column-visibility.test.js`、`column-drag.test.js`、`column-resize.test.js`。补图像/字体与视口重测、空定位、嵌套结构；保留测量次数、缓存/对象引用、单次 DOM 扫描等断言 | P1/P2 |
| `column-viewport-index.test.js` | 全部七项：万列读取次数、失效与引用、乱序固定列、阴影边界、空区间 | `virtual-scroll.test.js`、`layout.test.js`、`combinations/fixed-column-virtual-scroll.test.js`。补滚动两端阴影及窗口变化；在 Browser Hook 宿主保留读取次数、bucket 引用和 spacer，不必渲染万列 DOM | P2 |
| `data.test.js` | 旁路行身份、`pagedData`、行初始化与树索引切换/重新初始化 | `pagination.test.js`、`tree.test.js`。分页可见结果已有相关覆盖；补身份稳定、不污染源行、数组/行引用和动态树索引契约；同步键解析、列树计算保留 Unit | P1 |
| `row-index.test.js` | 平铺/树索引惰性快照；增量、定位、回调变更、校验和 retarget；追加、中插与删除，包括参数化首次读取时机 | `tree.test.js`、`pagination.test.js`、`callback-contracts.test.js`。补公开行为；直接在 Browser 宿主保留 Map 懒建、getter 次数、增量引用、索引与重建断言。逐测试区分纯索引计算，不按文件整体迁移 | P2 |
| `row-key-access.test.js` | 旁路 ID 和组键优先级、动态 rowKey wrapper | `selection.test.js`、`tree.test.js`、`grouping.test.js`。补动态 key 后选择/定位；在 Browser 断言身份稳定及闭包行为；同步 getter/proxy 字段访问及读取次数保留 Unit | P1/P2 |
| `selection.test.js` | 全部选择状态：全选、单行、半选、Shift、禁选、受控和树选择；数据替换后选中保留 | `selection.test.js`、`callback-contracts.test.js`、`combinations/pagination-selection.test.js`。补事件 payload、取消全选、排序后 Shift、受控解除、树级联/独立、同 key 新对象替换；跨页保留不等价于数据替换 | P0 |
| `selection-scale.test.js` | 2000/5000 行筛排、mock Worker、索引回包、字段投影和行引用；文件名虽为 selection，实际测试筛排 | `controlled-sort-filter.test.js` 仅小规模结果。Browser Hook 宿主保留阈值、无查询不派发、payload、索引映射与引用；真实 Worker 另测。阈值常量的纯断言保留 Unit | P2 |
| `group.test.js` | 核对分组身份、对象状态/聚合、展开收起；组 key、组块拖动和小计混合场景 | `grouping.test.js`、`row-drag.test.js`、`combinations/group-merge-resize.test.js`。补多级、空值组、拖动及小计值/位置；内部身份和批量顺序视具体依赖分类。同步分组、树序、拖拽算法及 18 万行算法规模断言保留 Unit，规模本身不是迁移理由 | P1/P2 |
| `pagination.test.js` | remote/本地与分组分页切换；分页开关、页码、条数、字段映射、单页显示 | `pagination.test.js` 已覆盖多数外部效果。重点补 remote→本地与分组分页切换、已在第一页改 pageSize 时不发页码事件；validator 纯计算保留 Unit | P0 |

### 排序、筛选与回调

| Unit 文件 | 非纯计算或混合测试簇 | Browser 对照与待补契约 | 优先级 |
| --- | --- | --- | --- |
| `filter.test.js` | 设置/同步/单列清除筛选；确认、重置、状态清空、remote、本地谓词和单值同步 | `filtering.test.js`、`controlled-sort-filter.test.js`、`callback-contracts.test.js`。补 `update:filters` 参数、单列清除、remote 不执行谓词/禁发事件、Map 与单值包装；纯匹配及 worker 路径模拟算法保留 Unit | P0/P1 |
| `sort.test.js` | `useSort` 执行次数、受控状态、remote、apply/clear 与事件 | `sorting.test.js`、`controlled-sort-filter.test.js`。补连续操作、动态列 `sortOrder`、清除 API 和 `sort-change` 载荷；同轮过滤次数在 Browser 宿主 spy。原标题提及 `update:sorter` 但未断言，若添加应标为新增覆盖；纯排序算法保留 Unit | P0/P2 |
| `controlled-sort-filter.test.js` | 同轮 `clearSort` 后排序；初始化及双筛选批处理；字段与列键冲突 | `controlled-sort-filter.test.js` 已覆盖最终显示的一部分。补同轮操作、冲突与比较器，Hook 宿主保留 `execFilter` 和 watcher 次数 | P1 |
| `callback-contracts.test.js` | 无 rowKey 身份、lazy 节点状态；虚滚 selectable 和 formatter/render 的内部断言 | `callback-contracts.test.js`、`tree.test.js` 已覆盖虚滚索引对外行为。补 lazy 状态及身份；保留 `RenderCell` 类型和 VNode props 等未覆盖部分，可在 Browser 直接断言；同步 tooltip helper 等纯计算保留 Unit，真实 tooltip 行为可另补 | P1 |
| `filter-density.test.js` | small/large/default 注入尺寸传给三个筛选控件 | `filtering.test.js`、`appearance.test.js`。用真实 adapter 打开面板检查尺寸；必要时 Browser 宿主注入 stub 保留三个控件的传参断言 | P1 |
| `pivot-origin-sort-view.test.js` | 普通表 `useSort` 无排序时保留源数组引用，视图可写且公开结果更新 | `plugin-host.test.js` 只检查普通表数据。Browser 宿主需保留引用和写入断言；该测试不是 Pivot 集成测试 | P2 |

### 交互、事件与生命周期

| Unit 文件 | 非纯计算或混合测试簇 | Browser 对照与待补契约 | 优先级 |
| --- | --- | --- | --- |
| `events-payload-align.test.js` | filter-change 非枚举属性与引用、单列清筛选、选择事件幂等、clearSort 静默、scroll 精确载荷 | `filtering.test.js`、`selection.test.js`、`sorting.test.js`、`scrollbar.test.js`。逐项补事件参数、次数、其他条件保留和属性描述符；可控 RAF 时序在 Browser 宿主保留 | P0 |
| `expose-align.test.js` | selection API、current-change 新旧参数及幂等、columns/layout/scroll API | `selection.test.js`、`events.test.js`、`layout.test.js`、`scrollbar.test.js`。补选择返回值与 `select` 静默、当前行清空和列 API；不要只断言方法存在 | P0 |
| `expand.test.js` | 父子展开后收起子行，`expand-change` 返回完整剩余展开行 | `expand.test.js` 只验证显示。补事件第二参数及父行内容 | P0 |
| `infinite-scroll.test.js` | 不切分页、页码递增及 `infinite-load` | `pagination.test.js` 的普通关闭分页不等价。补真实触底、事件与数据；原首例只断言 30 行，分页器隐藏是新增断言；内部页码可在 Browser 宿主检查 | P0 |
| `edit-epoch-protocol.test.js` | 等长 `updateRow` 后当前行身份、高亮和重复事件抑制 | `editing.test.js` 有相似断言但缺虚滚条件。补真实虚滚窗口和更新后的身份，不以相同标题直接删除 | P0 |
| `drag.test.js` | 无挂载元素时不创建 Sortable | `row-drag.test.js`、`column-drag.test.js` 只覆盖真实拖拽。Browser 中隔离 mock，保留 `Sortable.create` 未调用断言 | P1 |
| `motion.test.js` | 无 WAAPI 的立即完成降级；跳过动画时六种菜单动作映射 | `context-menu.test.js` 只覆盖自定义菜单。Browser 中受控模拟缺失 `animate` 并恢复环境，另测真实动画或 reduced-motion；如发现无法可靠隔离，记录具体复现和阻碍，保留源测试并标记迁移阻塞，不预先视为例外完成 | P1 |
| `render.test.js` | 装饰及插件覆盖优先级；普通内容、`RenderCell` 和拖拽 Fragment | `appearance.test.js`、`callback-contracts.test.js` 部分覆盖。补插件覆盖及回调未执行；VNode/Fragment 可在 Browser 直接验证；formatter、null 等纯 helper 保留 Unit | P1 |
| `explicit-layout-lifecycle.test.js` | 同轮布局请求合并、后续请求；卸载后排队及保留 API 失效 | `layout.test.js` 验证布局效果。Browser 宿主保留 nextTick 前后 update/sync 次数及卸载后零调用，另检查真实布局 | P1 |
| `table-layout-lifecycle.test.js` | 恢复请求合并和用户滚动竞态；卸载取消帧；两种受控筛选下列替换与批处理 | `virtual-scroll.test.js`、`controlled-sort-filter.test.js`。Browser 受控 appstate/RAF，保留帧数、取消、pipeline 次数和参数，另验证真实恢复与筛选结果 | P1/P2 |
| `scroll.test.js` | 合并覆盖格和特殊键定位、居中与横向保持；省略偏移、三种 position、空容器；滚动记忆、零尺寸、aftershow；同步竞态、合并、双向和卸载 | `scrollbar.test.js`、`virtual-scroll.test.js`、`merge.test.js`、`combinations/fixed-column-virtual-scroll.test.js`。补特殊键、单轴保留、恢复及竞态；Browser 宿主控制事件、microtask、RAF，保留次数和顺序；纯索引/居中数值计算保留 Unit | P1/P2 |
| `span-window.test.js` | owner/window、滚动不重算和 epoch 重建；固定区/spacer/特殊列；DEV 阈值警告 | `merge.test.js` 已覆盖部分真实合并及滚动不重算。Browser 宿主补 Map、owner、epoch、特殊列与警告次数；先确认 DEV 分支在 Browser 构建存在，否则记录例外；区间纯计算保留 Unit | P1/P2 |

### 状态、事务与 Worker

| Unit 文件 | 非纯计算或混合测试簇 | Browser 对照与待补契约 | 优先级 |
| --- | --- | --- | --- |
| `table-history.test.js` | 整表快照隔离、通知重入/异常、total、深树、混合历史、插入与事务拒绝；四种失败回滚、事务原子性、八种无效键及字符串键冲突；批量历史顺序、undo/redo 失败重试、缺行、拒写和通知异常 | `plugin-host.test.js`、`editing.test.js`、`combinations/edit-history-pagination.test.js` 仅部分覆盖。用插件入口补事务和快照；Browser Hook/受控回调宿主保留全部参数化、异常、回滚及 redo。Vue 组件事件异常传播与直接回调不同，不机械迁移 `toThrow` | P1/P2 |
| `table-state.test.js` | 五组 span 保留双虚拟轴、编辑行身份及标记转移、shallow 数据与 `touchData`、total 和数组替换独立通知 | `editing.test.js` 覆盖部分身份和事件。Browser 宿主保留五组参数、引用、watch/emit 次数及标记 | P1 |
| `plugin-props.test.js` | 响应式优先级；Boolean 和默认工厂；未知键/Symbol/枚举；值与动态 type 的读取顺序 | 未见同契约的 Browser 对照。Browser 运行 Proxy/响应式测试并保留全部边界，另按需补真实组件 props/attrs 变化 | P1 |
| `shared.host.test.js` | 共享剪贴板与菜单 paste，替换并恢复 `document.execCommand` 和缓存 | `context-menu.test.js` 不覆盖共享剪贴板。Browser 受控环境保留写入断言；如补真实剪贴板需处理权限和隔离。两个列 key 计算用例保留 Unit；共享缓存与选区实例缓存不是同一契约 | P1 |
| `worker-fallback.test.js` | 无条件同步、清排序/remote 使旧结果失效、offload、函数配置降级、fallback 原因、`filterMode` 与列式 payload | `controlled-sort-filter.test.js` 仅覆盖 remote/本地结果。迁移可控 mock Worker 与 Hook 宿主，保留调用次数、payload 和旧回包断言；另补真实 Worker 集成 | P2 |
| `worker-pool.test.js` | 乱序/重复回包、owner release、错误和超时、引用计数、同帧复用、模块 URL、首次执行才创建等全部 pool/惰性测试 | 未见直接对照。评估 Browser mock Worker/fake timers，保留原时序并恢复全局；另测真实 module Worker 加载及卸载 | P2 |
| `worker-stale-response.test.js` | 两次重叠 pipeline 及 mock Worker 的结果 | 未见直接对照。迁移时补显式控制回包倒序和旧结果不得覆盖；原 mock 微任务在主线程计算，不能宣称已验证真实线程或所有乱序竞态 | P2 |
| `perf-gate.test.js` | 追加索引身份、50 次表格编辑、宽树勾选、千行全选/清空及 400ms 门限 | `editing.test.js`、`selection.test.js` 仅小规模部分覆盖。保留规模、引用及集合断言并评估 Browser 执行；400ms 强依赖机器和负载，先建立固定环境基准，不直接机械搬成 Browser 门禁。等价性能门限未落实前保留原测试，此项不得标记完成 | P2 |

### 纯计算与 Node 例外

| Unit 文件 | 分类与处理 |
| --- | --- |
| `columnar-store.test.js` | 五项列式投影、索引与主线程一致性为纯计算，保留 Unit；Browser 最终显示不能替代列式协议。 |
| `context-menu-placement.test.js` | 菜单翻转、位置和高度五项为纯计算，保留 Unit；可另测真实视口边缘，但不替代数值边界。 |
| `grid-aria.test.js` | ARIA 属性和展开索引计算保留 Unit；可另补真实 treegrid、行列序号和展开属性。 |
| `grid-extras.test.js` | 列宽自适应和列结构的九项计算保留 Unit；可另补真实布局。 |
| `tree.test.js` | 五项树扁平化、增量 patch 和后代收集为纯算法，保留 Unit。`browser/combinations/tree-pagination.test.js` 当前标记 `it.fails`，不能算通过覆盖；先复核缺陷及配置，树形本地分页按根节点计数，展开子行不占分页条数。 |
| `emits-contract.test.js` | 事件名称、去重及硬编码基线为纯结构断言，保留 Unit；其基线检查不等于编译实际类型。 |
| `props-contract.test.js` | 属性定义、validator 和默认工厂隔离为纯结构断言，保留 Unit；Browser 用户行为不替代定义契约。 |
| `props-emits-partitions.lock.test.js` | 分区互斥、并集和冻结为纯结构断言，保留 Unit。 |
| `plugin-host.test.js` | 剩余 13 项直接宿主注册、hook/slot 顺序、菜单组合和插件安装边界为受控同步协议，保留 Unit；已迁移的完整表格集成在 `browser/plugin-host.test.js`。 |
| `mount-profile.test.js` | profile 汇总是纯计算；异步 sourcemap 映射的被测模块顶层导入 `node:fs/promises`，暂留当前 Unit project。如需迁移，先拆出无 Node 导入的逻辑并注入 loader。 |
| `props-contract.types.test.js` | 读取 `shared/src/types.ts` 并以文本提取键，依赖 Node 文件系统，暂留当前 Unit project；这不是 TypeScript 编译检查，可另评估 TS AST/类型检查。 |
| `theme-styles.test.js` | 依赖 Node 模块解析、Sass 编译和 PostCSS 结构解析，暂留当前 Unit project；`appearance.test.js` 的真实样式测试不能证明源码规则结构。行高契约为最小高度，内容可撑高。 |

## 实施步骤

1. 每次选一个测试簇，列出源测试的配置、全部参数、实际断言、时序、清理及已有 Browser 对照；必要时先拆分混合用例。
2. 先在合适的现有 Browser 文件补齐缺失契约；不合适时新增 Browser 文件。完整表格使用真实 adapter，纯内部协议使用最小 Browser 宿主。
3. 尺寸、滚动和资源优先使用真实浏览器测量、可滚动容器和 `expect.poll`；仅在验证确定性调用次数、异常或调度时使用受控 mock，避免把 jsdom 假尺寸当成真实布局。
4. 保留 `it.each` 全部参数、引用身份、事件 payload、调用次数、观察器/计时器清理与卸载行为；确认逐项等价后才删除源用例。`it.fails` 不算已通过覆盖。
5. 单独运行涉及的 Unit 和 Browser 测试，再运行 `packages/xtable` 的 `pnpm test`、相关格式检查和 `git diff --check`。同时检查暂存与未暂存变更，不覆盖已有工作。
6. 记录每批迁移文件、原测试与目标测试映射、保留/例外原因、测试结果和警告。以相同环境多次测量中位数比较 Unit 与全量耗时，单次耗时不能证明优化效果。

## 已知风险

- `browser/scrollbar.test.js` 的横向轨道出现/消失场景此前输出 `ResizeObserver loop completed with undelivered notifications.`；原因未确定，不屏蔽警告，也不因本迁移擅自修改产品代码。
- 不要全局切换 `vmThreads` 或 `no-isolate`：本仓库此前分别出现 Browser DOM 残留以及跨文件 mock 污染；同一 Browser 文件中的交互测试不要为了提速盲目并发。
- 真浏览器会夹紧不可滚动元素的 offset，字体、尺寸与异步布局也会影响结果；应验证可观察契约和合理容差，不复制人工 offset 并误称真实布局覆盖。
- Worker mock 和真实 Worker 是不同层次；浏览器执行 mock 并不证明打包 URL、结构化克隆、真实线程与卸载行为。
- 全局 stub、fake timers、observer、spy、剪贴板和组件必须可靠恢复；失败路径也需释放，防止污染其他测试。
