# Pivot 分片准备取消边界评审

## 范围

2026-11-25 检查 `preparePivotWorkerInChunks` 与 Worker 宿主调度。现有辅助函数只在片间续接 Promise microtask，没有真正让浏览器让帧；`usePivotAsync` 仍调用一次性 `createPivotWorkerHostPayload`，未接入分片函数。不能将函数名或既有注释作为让帧实现或跨片快照一致性的证据。

本轮仅修复已有辅助函数的取消完成边界，没有改变实际 Worker 主路径、公开配置、同步模式失效契约或业务授权。

## 复现与修复

新增四项确定性回归，修复前全部失败，原有 50 项 transport 测试通过：

- 最后一片第一行 getter 标记取消后，准备仍返回成功。
- 最后一片最后一行 getter 标记取消后，准备仍返回成功。
- 已取消的空源没有进入循环，完全不检查取消。
- 列配置复制 getter 标记取消后，准备仍返回成功。

Getter 用于模拟同步重入取消，不代表普通浏览器事件能在同步行循环中抢占执行。失败日志保留于 `/tmp/xtable-chunk-cancel-repro-20261125.log`。

最小修复复用局部 `assertNotAborted`，在每片开始、全部行投影之后与列配置复制之后检查 `shouldAbort`。保持 AbortError、共享日期副本、字段投影与原源引用语义；不增加每行轮询，也不改变 microtask 调度。取消谓词的检查次数增加，调用方应提供读取取消状态的纯谓词，不依赖调用次数推进业务状态。注释同步改为明确不保证浏览器让帧或源快照一致性。

## 验证

- Transport / Worker 集成：2 文件 / 94 项通过，日志 `/tmp/xtable-chunk-cancel-targeted-20261125.log`。
- 当前 PivotPlugin / Shared / Playground：112 文件 / 1690 项通过，日志 `/tmp/xtable-chunk-cancel-full-20261125.log`。
- 生产源码 ESLint 无错误 / 警告，日志 `/tmp/xtable-chunk-cancel-source-lint-20261125.log`。
- Transport fixture 使用 `--no-ignore`、声明 `vi` 及限定 CLI 例外后 ESLint 无错误 / 警告，日志 `/tmp/xtable-chunk-cancel-test-lint-scoped-20261125.log`；默认忽略输出不作为通过证据。

本轮只新增四项回归，总数包含当前工作区其他已存在测试，不将历史批次计数差异全部归因本修复。Fixture CLI 例外仅覆盖既有命名、导入排序、类数量、声明空行、浏览器兼容与函数语句数规则，不修改全局 ESLint 配置。测试仍有既有 Vue stub / Sass 提示。

运行使用本机已安装 Node v18.20.8 的显式 PATH，不修改依赖、包版本或许可证。未重建或重跑浏览器性能 / 打包消费；相关历史门禁不是本轮产物的重新验证。临时日志是本机证据，不是长期归档地址。

## Task Yield 原型

2026-11-25 后续将辅助函数的默认片间调度从 Promise microtask 改为零延迟 `setTimeout` task，并增加内部选项 `yieldControl` 供确定性测试或宿主调度注入。这是让出事件循环的基础实现，不保证浏览器每片绘制、timer 精确延迟或后台页面及时运行；首片仍同步执行，未接入 `usePivotAsync` 主路径。

配置与列在首次让出前复制，源长度固定为本次准备入口的长度；日期继续共用同一个 WeakMap。字段值仍逐片读取，不建立无条件原子源快照。调用方必须在所需源字段、数组结构或配置变化时失效准备代次，并以纯 `shouldAbort` 谓词检查；普通对象无响应式通知、Date 原位变更或外部静默写入不自动受此保证覆盖。长度固定不是增删行一致性门禁，版本取消才是本原型的隔离条件。

新增七项回归：fake timer 验证仅清空 microtask 不会执行下一片；四种跨片源变化（已投影字段、后续字段、追加、删除）失效旧代次后拒绝部分结果，最新准备通过真实共享 Worker handler 核对聚合及有序原引用；另行验证配置 / 列在让出前独立复制、共享日期副本，以及调度失败原样拒绝而不返回部分快照。自定义测试调度不代表浏览器让帧验收。

定向 **2 文件 / 101 项通过**，日志 `/tmp/xtable-task-yield-targeted-20261125.log`；Pivot / Shared / Playground 单 Worker 串行 **112 文件 / 1697 项通过**，日志 `/tmp/xtable-task-yield-full-20261125.log`。正常源码与既有限定 fixture lint、显式 Prettier 检查通过，日志 `/tmp/xtable-task-yield-source-lint-final-20261125.log`、`/tmp/xtable-task-yield-fixture-lint-final-20261125.log`。原有四项取消回归保留。

本轮仍未重建或运行浏览器性能 / 打包消费，没有新增公开 Pivot 选项或修改普通源 Worker 投影路径。默认等待 timer 不会被谓词立即移除，只在后续执行前拒绝；自定义 `yieldControl` 必须最终结算，永不结算的调度会留下未完成 Promise。下一步接入宿主时须单独解决可取消等待句柄和隐藏 / 卸载的结算，不能直接用本辅助函数替换所有源准备。

## 可取消等待

2026-11-25 后续为分片辅助函数增加内部 `signal: AbortSignal` 选项。取消默认等待时立即清除 timer、移除 abort listener，并结算等待；下一片入口统一拒绝 AbortError。正常等待完成与调度失败也清理 listener，重复取消或自定义调度的迟到成功 / 失败不会再次结算。同步片段不能被信号抢占，仍保留片入口及最终完成检查。

自定义 `yieldControl` 即使永不结算，signal 取消也能结束本辅助函数的等待；这不取消第三方 scheduler 自有任务，它的外部资源仍由调用方清理。仅改变 `shouldAbort` 谓词不能主动唤醒等待，宿主须同时调用 controller.abort。调度拒绝原因原样保留，包括 undefined / null / false，不将其误判为成功。

本轮新增九项回归：默认 timer 立即清除且不读取后续行、重复取消、永不结算调度的主动取消及迟到成功 / 失败、预取消无投影 / 调度、正常成功 / 失败清理 listener，以及三种空拒绝原因。Pivot / Shared / Playground 单 Worker 串行 **112 文件 / 1706 项通过**，日志 `/tmp/xtable-abort-wait-full-20261125.log`；正常源码与既有限定 fixture lint 干净，日志 `/tmp/xtable-abort-wait-source-lint-final-20261125.log`、`/tmp/xtable-abort-wait-fixture-lint-final-20261125.log`。

本轮完成的是可取消等待能力，不是已接入隐藏 / 卸载的宿主生命周期验收。`usePivotAsync` 仍未调用该分片辅助函数；下一步接入时须绑定每代 controller、clearPrepare / hidden / unmount 取消及启动前代次检查，并测试真实宿主跨片源变化。未重建、运行浏览器或重新测量性能。

## 宿主接入

2026-11-25 将分片准备接入 `usePivotAsync`：源超过 2500 行且源数组或行响应式时启用分片，普通源与小源继续既有一次性载荷路径。每代创建 AbortController，把取消函数交给 `cancelPrepare`；源修改、隐藏和卸载沿用现有 clearPrepare 入口主动取消等待。准备完成后再检查 disposed / generation / hidden，过期准备不启动 Worker；finally 仅在取消函数身份仍属于本代时清空，避免旧 Promise 抹掉新代取消入口。

新增三项 hook 集成回归，以 2501 行跨越两片，覆盖已投影首行修改、隐藏后修改并恢复、等待中卸载。fake timer 验证等待句柄被清除、旧任务不启动及不降级；恢复只启动最新载荷，核对两个分组值 1259 / 1250 和全部 2501 条有序原源引用。精确状态分别为 pending / pending / ready、pending / idle / pending / ready，卸载后保持原 pending 无迟到事件。

串行 Pivot / Shared / Playground **112 文件 / 1709 项通过**，日志 `/tmp/xtable-host-chunks-full-20261125.log`；最终增加完整聚合 / 引用断言及调整 Promise 链后，Worker 集成定向再次通过，日志 `/tmp/xtable-host-chunks-targeted-final-20261125.log`。源码正常 lint 干净，日志 `/tmp/xtable-host-chunks-lint-final-20261125.log`；fixture 使用显式 CLI 例外核对，不代表全局无例外 lint。未新增公开配置、修改同步编辑语义或宿主授权。

当前为确定性 hook 调度验证，未重新构建或运行真实浏览器 / 性能基准。响应式依赖读取和返回引用恢复仍同步，timer 调度会增加等待成本；不宣称端到端提速或无 LongTask。下一步必须重建并跑真实 Worker 编辑 / 批量替换 / 审计动作基准，补充浏览器跨片生命周期证据，再决定调度参数是否适合保留。

## 真实浏览器验证

2026-11-25 在保留旧构建与链式 sourcemap 后，重新构建 Shared / XTable / Pivot 及独立生产宿主。归档 `/tmp/xtable-pre-host-chunks-build-20261125.tar.gz`；构建与原有五项浏览器门禁通过，日志 `/tmp/xtable-host-chunks-actions-20261125.log`。保留 Sass legacy API、data URL 和大 chunk 构建提示，没有通过修改告警阈值隐藏提示。

新增 2501 行真实 Worker 跨片回归。索引 2499 / 2500 的所需字段 getter 分别计数；首片末行第二次读取时排入 microtask 修改已投影首行。修改入口明确断言读取计数为 `[2, 1]`，即依赖追踪均已读取、首片完成且后片尚未投影，不通过 sleep 或机器耗时猜测边界。最终只出现 pending / pending / ready，ready 属于最新 generation，East / West 聚合及实际 DOM 为 1259 / 1250；完整有序原引用下钻和源恢复通过，无错误或 fallback。Getter 仅作测试边界标记，修改在片后 microtask 执行，不代表同步循环可被事件抢占。

单项通过后，连续五次重复通过，日志 `/tmp/xtable-cross-slice-repeat-20261125.log`；随后完整 **6 项生产浏览器用例通过**，日志 `/tmp/xtable-host-chunks-actions-final-20261125.log`。包含两行编辑、跨片替换、十万行编辑、同 tick 批量与 prepare 前替换、审计 pivot 和受控筛选 / 排序。fixture 显式 Prettier 与限定 CLI lint 通过，保留三项既有动态报告路径 security warning；未修改全局规则，初次未限定 fixture lint 的失败日志仍保留。此次只新增浏览器 fixture，未再次修改生产源码；1709 项单测证据属于前一宿主接入阶段，没有声称本阶段重跑。

两批未启用 CDP profiling 的十万行响应式编辑样本如下。每批独立挂载，一次预热、三次采样，Chrome 157.0.8103.38 / macOS arm64 / 1440 × 900 / Node 18.20.8。所有样本聚合、实际 DOM、状态、完整原引用下钻、源恢复及无 fallback 断言通过。

| 批次 / 样本 | Vue flush (ms) | 结果就绪 (ms) | DOM 就绪 (ms) | 两次 RAF 后 (ms) | LongTask 数 / 最大 (ms) |
| --- | --: | --: | --: | --: | --: |
| 首批 1 | 76.9 | 413.5 | 413.5 | 433.2 | 1 / 77 |
| 首批 2 | 118.9 | 480.8 | 480.8 | 482.2 | 1 / 133 |
| 首批 3 | 104.6 | 461.5 | 461.5 | 465.8 | 1 / 105 |
| 最终 1 | 75.2 | 407.2 | 407.2 | 416.7 | 1 / 75 |
| 最终 2 | 106.7 | 436.7 | 436.8 | 453.0 | 1 / 120 |
| 最终 3 | 80.3 | 404.7 | 404.7 | 416.7 | 1 / 81 |

结果就绪中位数分别 461.5 / 407.2 ms；最终恢复就绪为 407.7 / 422.0 / 499.9 ms。原始 `pivot-reactive-edit-100k.json` 与动作报告分别位于 `/tmp/xtable-host-chunks-actions-20261125/`、`/tmp/xtable-host-chunks-actions-final-20261125/`。相较历史独立批次 235.3 / 253.2 ms，当前端到端等待明显更高；这些不是同环境随机交替 A/B，不能量化因果回退幅度，但也不能把正确性通过写成性能通过或稳定提速。39 次片间 timer 等待包含浏览器调度成本，本报告没有单独测量每次等待，不能把全部差异归因 timer clamp。

## 原生 Task Yield 优化

2026-11-25 新增独立调度测量：同页交替顺序执行 39 次连续等待，一次预热、三次采样。timer 总等待为 146.8 / 171.1 / 145.9 ms，原生 `scheduler.yield()` 为 0.1 / 0.1 / 0.2 ms，日志与逐次数据位于 `/tmp/xtable-task-waits-20261125/`。零值受计时精度影响，不表示没有调度开销；该测量没有行投影，也不证明绘制或端到端收益。连续 timer 的后段普遍约 4 ms，说明此环境存在明显等待成本。

分片等待现在在显式 yieldControl 之后优先使用经能力检测的原生 scheduler.yield，不支持时保留 timer task。通过 Reflect.get 读取可选全局能力，不修改全局兼容目标。取消会立即结算本地等待并移除 listener；原生 yield 本身没有取消句柄，其迟到完成 / 拒绝被 settled 门禁忽略，下一片仍统一检查 AbortError。不增加公开配置或改变 generation / source 协议。

新增四项 transport 回归，覆盖原生方法 receiver、等待期间不投影后片、成功 / 失败 / abort 清理与迟到拒绝，以及显式自定义调度优先级。定向 2 文件 / 117 项通过；最终 Pivot / Shared / Playground 串行 **112 文件 / 1713 项通过**，日志 `/tmp/xtable-native-yield-full-20261125.log`。源码正常 lint 干净；transport fixture 增加仅 CLI 的 max-lines 例外，浏览器 fixture 保留四项动态报告路径 warning。初次 lint 失败日志保留，没有修改全局规则。

旧 timer 生产构建归档 `/tmp/xtable-timer-chunks-build-20261125.tar.gz` 后重新构建，**7 项生产用例通过**，日志 `/tmp/xtable-native-yield-actions-20261125.log`。其中十万行编辑结果就绪为 219.2 / 211.2 / 210.1 ms，中位数 211.2 ms，LongTask 各一项，最大值 71 / 61 / 63 ms。

为避免仅比较历史构建，在同一新构建中由测试环境变量 `CLARITY_PIVOT_TIMER_YIELD=1` 隐藏可选 scheduler 全局，直接测试保留的 timer 回退；此开关只存在浏览器 fixture，不是生产 API。随后恢复默认能力运行原生路径，均保持一次预热与三次独立挂载、完整聚合 / DOM / 引用 / 恢复断言：

| 同构建批次 | 结果就绪样本 (ms)     | 中位数 (ms) | LongTask 最大值样本 (ms) |
| ---------- | --------------------- | ----------: | ------------------------ |
| 强制 timer | 387.5 / 454.1 / 396.2 |       396.2 | 66 / 113 / 75            |
| 原生 yield | 311.3 / 260.6 / 234.6 |       260.6 | 97 / 95 / 71             |

报告分别位于 `/tmp/xtable-yield-ab-timer-20261125/`、`/tmp/xtable-yield-ab-native-20261125/`。顺序为原生完整门禁、timer、原生，未随机交替端到端模式；本机小样本支持降低等待成本，不证明稳定百分比提速或无回退。原生路径再次通过已投影片段替换回归；不支持该能力的浏览器继续承受 timer 回退成本，尚未运行 Safari / Firefox。

## 当前边界

### 原生等待生命周期与热点复核

2026-11-25 将原有三项宿主跨片生命周期回归扩展为 timer / native-resolve / native-reject 三种调度，共九项。原生调度使用可控未结算 Promise，覆盖源修改、隐藏后修改且仍不调度、恢复只提交最新源，以及卸载后迟到成功 / 拒绝无 Worker 或状态 / 错误事件。旧等待在新代已经进入等待后才结算，核对无过期启动、最新聚合 1259 / 1250 与全部 2501 条有序原引用。新增六项用例，不改变生产源码。

定向 Worker fixture 49 项通过，日志 `/tmp/xtable-native-lifecycle-targeted-20261125.log`；Pivot / Shared / Playground 串行 **112 文件 / 1719 项通过**，日志 `/tmp/xtable-native-lifecycle-full-20261125.log`。显式 fixture lint 无错误，保留原有四项 JSDoc / 多组件 warning，日志 `/tmp/xtable-native-lifecycle-lint-20261125.log`。这些是 hook 与可控原生等待分支测试，不是实际浏览器隐藏或后台调度验收。

单测结束后，在上一轮匹配的生产产物上采集三份主线程 CDP profile，实际编辑聚合 / DOM / 引用 / 恢复门禁通过，日志 `/tmp/xtable-native-lifecycle-profile-20261125.log`。没有重建后再套用旧 map；链式映射摘要 `/tmp/xtable-native-lifecycle-profile-summary-20261125.json`，原始 profile 在 `/tmp/xtable-native-lifecycle-profile-20261125/`。

| 主线程包含子调用的采样位置 | 样本 1 (ms) | 样本 2 (ms) | 样本 3 (ms) |
| -------------------------- | ----------: | ----------: | ----------: |
| usePivotAsync watch getter |      61.212 |      68.790 |      74.021 |
| preparePivotWorkerInChunks |      37.964 |      27.355 |      31.449 |
| hydratePivotWorker         |      26.216 |      54.801 |      23.918 |

包含耗时重叠，不能相加；采样窗口为 364.685 / 725.118 / 350.217 ms，包含大量 idle / program / native 帧与 CDP 往返开销，不与未 profile 延迟对比，也不据此归因每一项 LongTask。三份采样均将同步 required-field getter 与 Vue 依赖维护列为热点，说明下一步应评估依赖追踪策略，而不是继续盲目增大投影片块。不得简单把字段读取移出 active watch getter，否则原位编辑不再失效；任何优化须保留必需字段、无关字段 no-op、数组增删、同 tick 合并和代次隔离回归。

所需响应式依赖读取和完整下钻引用恢复仍是同步 O(n) 工作，每个样本仍观察到一项 LongTask。首片同步，timer task 不保证绘制，也不限制 getter 执行时间。本轮覆盖真实浏览器已投影片段修改；隐藏 / 恢复 / 卸载仍是 hook fake-timer 证据，配置替换、跨片增删行和迟到 Worker 回复的浏览器边界尚未新增验证。

原生调度降低了本机等待成本，不以正确性门禁代替延迟验收。原生等待的受控 hook 隐藏 / 卸载已覆盖，实际浏览器后台生命周期仍未验收；下一步评估同步依赖追踪优化，不扩大公开配置、同步失效契约或业务授权。本轮未运行打包消费、发布或修改版本 / 许可证，临时报告不是长期归档或客户验收。

### 依赖追踪结构边界

2026-11-25 检查实际安装的 Vue 3.5.34 reactivity 实现：响应式数组 forEach 通过 shallowReadArray 追踪 ARRAY_ITERATE_KEY，再在原数组上调用原生 forEach 并包装行。现有外层循环已经避免逐个数组索引依赖；直接改为响应式索引循环不是明确的优化。字段读取仍须保留在 active watch getter 中，并保持 Reflect.get 的 receiver，以追踪访问器通过 this 读取的其他字段。本轮没有找到足以支持生产替换的最小方案，未修改生产源码，也未宣称减少 O(n) 工作或提高性能。

新增两项 hook-only 回归，分别使用深层与浅层响应式数组，覆盖索引替换、删除形成空洞、补洞、length 截断、splice 与同 tick 字段修改合并。替换或移除的行后续修改不再触发准备；补回的响应式行恢复字段追踪，无关字段不触发准备。刻意执行全部已捕获的过期 idle callback 后仍只提交一份最新载荷，最后仅由最新 Worker 回复进入 ready。浅层数组包含普通行，但不把普通行静默原位修改描述为响应式通知。空洞仅用于验证 watch 失效，不声称最终稀疏载荷已获完整聚合验收。

Worker fixture **51 项通过**，日志 `/tmp/xtable-tracking-boundaries-20261125.log`；Pivot / Shared / Playground 单 Worker 串行 **112 文件 / 1721 项通过**，日志 `/tmp/xtable-tracking-boundaries-full-20261125.log`。显式 fixture lint 无错误、五项 warning，日志 `/tmp/xtable-tracking-boundaries-lint-20261125.log`；新增一个 hook 组件使既有多组件 warning 增加一项，没有调整全局规则。Prettier 通过，原有 Sass / Vue stub 提示保留。

本轮仅补充追踪策略评估与结构回归，未重建、运行浏览器性能或打包消费；当前生产产物及匹配 profile 的 sourcemap 保持不变。下一次若引入行级依赖缓存或拆分 watcher，应先证明结构失效、访问器传递依赖与取消隔离等价，再用独立未 profile 浏览器样本评估其成本，不能用减少循环次数代替端到端证据。

### 行级 Computed 缓存实验

2026-11-25 在 `/tmp/xtable-row-tracking-experiment-20261125.mjs` 隔离评估每行 WeakMap / computed 缓存。缓存 getter 仍通过 Reflect.get 读取所需字段，用递增 revision 而不是聚合字段值作输出，确保访问器结果相同但响应式依赖变化时仍使外层 watcher 失效。普通原位修改、同 tick 合并、移除 / 重新插入以及停止侦听的基础断言，在 direct / cached 与深层 / 浅层数组四种组合通过。没有修改生产源码。

首次独立 Node 18.20.8 实验采用十万行、三个所需字段、四轮交替顺序，每次挂载后 GC 并测一项预热与三项单行修改。首轮 direct 编辑出现 258 / 646 / 715 ms 离群，保留不删除；后续三轮 direct 为 128-149 ms，cached 为 49-77 ms。direct 首次追踪 149-207 ms、cached 216-248 ms；包含源与依赖的 GC 后 heap 增量约 79-87 MiB 对 125 MiB。这些是 Node 开发入口、进程内 GC / JIT 影响下的依赖追踪实验，不是浏览器端到端、Worker、LongTask 或泄漏验收；不能据此接入或宣称生产提速。报告 `/tmp/xtable-row-tracking-experiment-20261125.json`。

随后找到确定性不等价边界：行 A 的 amount getter 根据非响应式标志选择 this.primary / this.alternate；标志切换后，行 B 的所需字段修改触发重算。direct 会重新读取 A，输出 15 并订阅 alternate；cached 跳过未标脏 A，仍观察到 10，后续 alternate 修改不触发 watcher。即使 deferred projection 当时能读到 15，也不能补回 active watcher 缺失的依赖，下一次编辑会失效。复现输出 `/tmp/xtable-row-tracking-experiment-boundary-20261125.json` 中 direct alternateInvalidated 为 true、cached 为 false。该复现同时运行单测，其计时受并行负载影响，不用作新的性能比较。

因此不接入无条件行级缓存。新增正式 hook 回归锁定上述跨行重算后条件 getter 的依赖切换、旧分支 no-op 与最新投影值。Worker fixture **52 项通过**，日志 `/tmp/xtable-row-cache-boundary-targeted-20261125.log`；Pivot / Shared / Playground 串行 **112 文件 / 1722 项通过**，日志 `/tmp/xtable-row-cache-boundary-full-20261125.log`。显式 fixture lint 无错误，保留六项 warning，新增 hook 组件比前轮增加一项多组件 warning，日志 `/tmp/xtable-row-cache-boundary-lint-20261125.log`。

未重建、提交或重新运行生产浏览器性能。下一候选若仅缓存自有标量数据属性行，必须先处理访问器、继承属性、ref 自动解包与字段集合 / 描述符变化的安全边界；不能无依据限制既有 getter 契约。保留现有直接追踪直到候选通过这些边界及真实浏览器门禁。

### 标量属性守卫实验

2026-11-25 在 `/tmp/xtable-scalar-tracking-experiment-20261125.mjs` 中逐次检查自有标量数据描述符；访问器、继承属性和 ref 回退直接追踪，字段集合变化清空缓存。动态标量转 getter、条件访问器、ref 解包、继承响应式属性、字段替换和移除行的隔离断言通过。没有用 toRaw 替代所需字段的响应式读取。

首次独立四轮交替 Node 实验，direct 编辑为 133-172 ms，守卫缓存为 60-96 ms；首次追踪为 direct 152-213 ms 对缓存 242-275 ms，GC 后包含源与依赖的 heap 增量约 79-87 MiB 对 125 MiB。十万行 / 三字段，每轮一次编辑预热和三次采样，未与单测并行。报告 `/tmp/xtable-scalar-tracking-experiment-20261125.json`。这是 Node 开发入口下的局部实验，不是浏览器端到端、LongTask 或内存泄漏验收。

进一步复现自定义 Proxy 边界：目标的 amount 描述符为普通标量数据属性，但 get trap 根据非响应式标志通过 receiver 读取 primary / alternate。toRaw 只解除 Vue 包装，不解除用户 Proxy；自有描述符不能证明读取是静态值。另一行修改后，direct 刷新分支并响应后续 alternate 编辑，守卫缓存漏掉依赖。报告 `/tmp/xtable-scalar-tracking-proxy-boundary-20261125.json` 的 invalidated 分别为 true / false。普通对象原型、Vue isProxy 和属性描述符均不能通用识别这种用户 Proxy。

不接入守卫缓存，不排除现有自定义 Proxy 输入。正式条件 getter 回归扩为 accessor / descriptor-change / proxy 三种，新增两项，核对新分支失效、旧分支 no-op 与最新投影值。静默描述符变更由另一行响应式编辑触发重算，不声称 defineProperty 自身通知 Vue。Worker **54 项通过**，日志 `/tmp/xtable-scalar-cache-boundary-targeted-20261125.log`；相关串行 **112 文件 / 1724 项通过**，日志 `/tmp/xtable-scalar-cache-boundary-full-20261125.log`。限定 fixture lint 无错误、六项既有 warning，日志 `/tmp/xtable-scalar-cache-boundary-lint-20261125.log`。

本轮未改生产源码、重建或运行浏览器 / 打包消费。两个缓存候选均有确定性不等价，停止默认行缓存尝试，保留直接追踪。下一阶段优先补实际 Worker 跨片结构修改正确性；若未来引入显式版本化源或受限行契约，应单独征求授权。

### 真实 Worker 跨片结构修改

2026-11-25 将现有生产浏览器跨片 fixture 扩为 edit / append / remove 三种，新增两项。继续使用首片末行和后片首行 getter 计数，在第二次读取首片末行后的 microtask 中记录边界，均断言 [2, 1]，不依赖 sleep 或执行速度。先把首行金额改为 7 触发准备，再在边界追加 West / 5 或删除已投影首行；edit 保留原有改为 9 的验证。

最新聚合及实际 DOM 分别为 edit 1259 / 1250、append 1257 / 1255、remove 1250 / 1250。源长度分别为 2501 / 2502 / 2500；remove 同时覆盖旧分片取消后切回小源一次性投影路径。三种均核对 pending / pending / ready 与递增代次、全部有序原引用下钻、保留行身份、完整源恢复及恢复后的 pending / ready，无 pageerror 或 fallback。恢复追加 / 删除结构与金额在同 tick 执行，不重新创建源行。

使用现有原生 yield 生产产物，无生产源码变更或重建。首次三项通过，日志 `/tmp/xtable-cross-slice-structure-20261125.log`；每种连续五次、共 **15 项通过**，日志 `/tmp/xtable-cross-slice-structure-repeat-20261125.log`。修正 fixture shadow / destructuring / nested ternary lint 问题后最终三项再次通过，日志 `/tmp/xtable-cross-slice-structure-final-20261125.log`。最终限定 fixture lint 无错误，保留四项动态报告路径 warning，日志 `/tmp/xtable-cross-slice-structure-lint-final-20261125.log`；初次失败日志保留，未放宽规则。

这是实际浏览器 / Worker 的跨片结构正确性证据，不是新增十万行性能采样或全量九项生产门禁。未重跑单测、打包消费或改动构建 / sourcemap。当前实际后台隐藏 / 恢复 / 卸载和跨片配置替换仍待补充；已有受控 hook 生命周期证据不能替代浏览器后台调度验收。

### 真实 Worker 跨片配置替换

2026-11-25 增加 config 分支，在相同 [2, 1] 投影边界通过宿主受控 shallowRef 替换 pivot，将 metric id amount 的源字段从 amount 改为 bonus。没有通过配置动作运行时或扩展场景模板授权，这是内部生产表格失效回归。最新聚合 / 实际 DOM 为 East 2502、West 2500，只有递增最新代次进入 ready，下钻保持全部有序原引用。

替换就绪后修改旧字段 amount，核对无状态事件且结果数组身份不变；再修改新字段 bonus，核对 pending / ready、实际聚合与 DOM 2505 / 2500 和完整下钻。同 tick 恢复配置、amount 与 bonus，核对原配置对象身份、全部源身份 / 字段、原聚合 / DOM 和恢复 pending / ready。避免仅检查换配置后的首次结果而漏掉所需字段依赖切换。

四种跨片操作首次 **4 项通过**，日志 `/tmp/xtable-cross-slice-config-20261125.log`；各连续五次 **20 项通过**，日志 `/tmp/xtable-cross-slice-config-repeat-20261125.log`。限定 fixture lint 无错误、四项既有动态报告路径 warning，日志 `/tmp/xtable-cross-slice-config-lint-20261125.log`。使用现有生产构建，本轮没有修改生产源码、重建、单测重跑、全量十项生产门禁或新增性能采样。实际浏览器后台隐藏 / 恢复 / 卸载仍未验收。

### 浏览器等待中卸载

2026-11-25 新增 native / timer 两种生产表格卸载 fixture。原生分支注入可控未结算 yield Promise，在确认进入等待后卸载并结算迟到 Promise；timer 分支保留真实 setTimeout，在首片末行第二次读取后排入 microtask，先于后片 timer 卸载。两者均确认计数边界 [2, 1]；卸载后修改响应式源、清空调度并等待两次 RAF，最终计数不变、状态仅 pending、Worker 构造次数为零，无错误 / fallback，表格 DOM 消失。

Worker 全局只用转发 construct 的 Proxy 计数，不伪造 Worker 响应；全局 Worker / scheduler 描述符在 finally 恢复。原生分支是实际浏览器生产组件加受控 yield 等待，不是未干预的原生后台调度；后续调用真实原生 yield 仅保证观察跨过一次实际 task，不表示底层任务被取消。两次 RAF 同样不是 paint 或无泄漏证明。

首次两项通过，日志 `/tmp/xtable-browser-unmount-20261125.log`。修正 fixture 声明顺序和 Promise executor lint 后，连同四项跨片源 / 配置回归各重复五次，**30 项通过**，日志 `/tmp/xtable-browser-unmount-repeat-20261125.log`。最终限定 lint 无错误、保留四项动态报告路径 warning，日志 `/tmp/xtable-browser-unmount-lint-final-20261125.log`。初次 lint 失败日志保留；未修改生产源码、重建、运行完整生产基准或单测。本轮补齐浏览器中受控等待卸载正确性，实际后台隐藏 / 恢复仍未验收。

### 浏览器宿主隐藏与恢复

2026-11-25 首先确认 Shared 的 onAppStateChange 只订阅 window 的 appstate-change，不订阅 document.visibilitychange；本仓库没有将浏览器标签页隐藏自动转成宿主事件的桥接。因此本轮验证明确限定为浏览器生产组件的宿主隐藏协议，不把切换标签页或 synthetic 事件描述为实际后台调度验收，不新增未授权自动桥接。

将 native / timer 卸载 fixture 扩展 hidden-resume，新增两项。在相同 [2, 1] 边界发送 afterhidden，等待 Vue flush 后修改源为 9；结算旧等待并跨过 task / RAF 后确认读数不变、Worker 构造零次、状态仅 pending / idle。随后同 tick 发送 beforeshow / aftershow，原生分支恢复真实 scheduler，timer 保留回退。只构造一次实际 Worker，最终 pending / idle / pending / ready，ready 属于最新代次，聚合与实际 DOM 1259 / 1250、完整有序原引用下钻及全部源字段通过。最后卸载再发送 aftershow 和修改源，不产生新状态。

首次四项生命周期用例通过，日志 `/tmp/xtable-browser-appstate-20261125.log`；修正 fixture shadow / loop closure / complexity 后，八项跨片源 / 配置 / 生命周期用例各重复五次，**40 项通过**，日志 `/tmp/xtable-browser-appstate-repeat-20261125.log`。限定 lint 无错误、四项动态报告路径 warning，日志 `/tmp/xtable-browser-appstate-lint-pass-20261125.log`。提取匹配谓词和全局恢复 helper 保留原有复杂度上限，没有关闭 complexity / no-loop-func。初次 lint 失败日志保留。

未修改生产源码或重建、重跑单测 / 完整生产基准 / 打包消费，没有新增性能结论。宿主事件隐藏与恢复的实际浏览器正确性已覆盖；真正标签页后台节流、浏览器 visibility 到宿主的外部桥接和其他浏览器引擎仍在范围之外。
