# XTable 测试规则

## 测试目录职责

- `packages/xtable/__tests__/unit` 只验证与真实浏览器行为无关的内容。
- Unit 测试可以使用 Vue 挂载、伪造尺寸、mock、fake timer 和手动构造事件，断言应关注函数结果、数据状态、事件参数、公开 API 协议、异步竞态和生命周期清理。
- `packages/xtable/__tests__/browser` 负责真实浏览器行为，包括点击、双击、右键、键盘、焦点、滚轮、拖拽、真实尺寸、真实滚动位置、元素可见性、CSS class、style、固定列、合并单元格和虚拟窗口。
- 组件在真实浏览器中的可见结果优先放在 Browser Mode。Unit 不应通过 jsdom 模拟的布局或滚动结果判断用户能看到的行为。
- Worker、纯函数、数据转换、树和分组计算、筛选排序算法、列宽计算、ARIA 属性生成、事件 payload、公开 API 状态协议和异步竞态继续放在 Unit。

## 新增或迁移测试前的检查

- 先搜索 `packages/xtable/__tests__/browser` 是否已经覆盖相同或相近行为。
- 已有 Browser Mode 覆盖完整操作和结果时，不新增重复测试。
- 已有测试只覆盖部分结果时，扩展已有功能文件，保留缺少的断言。
- 同一功能的交互、公开 API 和插槽测试放在同一个 Browser Mode 文件中。
- 只有多个功能组合后产生新的共同问题时，才在 `browser/combinations` 中新增组合测试。
- 不为了迁移而复制同一操作到多个文件。

## Unit 测试编写规则

- 测试必须与真实浏览器行为无关。不要在 Unit 中使用 `.trigger('click')`、`.trigger('contextmenu')`、原生 `.click()`、真实拖拽、真实键盘流程或真实焦点流程来验证界面结果。
- 需要验证浏览器交互时，迁移到 Browser Mode，并通过真实用户事件验证最终结果。
- 需要验证事件协议时，直接调用被测函数或使用 mock 事件，断言参数结构和调用次数。
- 需要验证滚动、尺寸和布局算法时，可以使用伪造的 `clientWidth`、`clientHeight`、`offsetWidth`、`offsetHeight` 和滚动值，但断言必须是计算协议，不应声称验证了真实浏览器布局。
- 静态 `import` 必须集中放在文件顶部。禁止把 `import` 放在 `describe`、`it`、条件块或已有测试代码之后。
- 动态加载必须使用 `await import(...)`，并写在实际需要加载的位置。
- 不在合并后的测试块之间添加 `// ---- xxx.test.js ----` 这类来源文件分隔注释。文件名和 `describe` 应直接表达测试内容。
- 需要合并相关 Unit 文件时，先迁移浏览器相关用例，再合并剩余纯逻辑用例。合并后清理重复 import、无用 helper 和无用测试数据。

## Browser Mode 测试编写规则

- 使用 `@claritynexus/devkit/helpers/browser/mount-table` 中的 `mountTable` 或 `mountTableWithApi`。
- 点击、右键、键盘、滚轮和拖拽优先使用 `vitest/browser` 的 `userEvent`。
- 元素优先使用 `screen.getByRole`、`screen.getByText` 和稳定的 CSS 定位器。
- 使用 `expect.element` 等待可见性、属性和 class 变化，使用 `expect.poll` 等待滚动位置、尺寸和异步数据变化。
- 不使用固定延时等待界面变化。
- 只有布局、尺寸、几何位置、程序化滚动或特殊焦点边界需要时，才读取原生 DOM 节点或手动派发事件，并在测试中用中文注释说明原因。
- 测试应创建独立数据和组件实例，不依赖其他测试留下的页面状态。
- 需要通过公开滚动 API 定位虚拟表格时，先使用真实滚轮建立可观察的滚动状态，再调用定位 API。
- Browser Mode 测试标题使用简单中文，直接描述用户操作和看到的结果。例如“点击下一页后显示下一组数据”“拖动列边缘后表头和单元格一起变宽”。

## 测试描述要求

- 标题使用大白话和结果导向表达，让不了解内部实现的人也能看懂。
- 不使用“验证某个 composable”“调用内部 hook”“对齐 expose”等内部实现描述。
- 推荐描述用户动作和结果，例如“展开父行后能看到子行，收起后子行消失”。
- 测试注释只解释必要的操作原因、浏览器限制或已确认的缺陷，不添加来源文件分隔注释。

## 缺陷和预期失败

- 使用 `it.fails` 前必须确认失败来自产品逻辑，而不是挂载配置、定位器或等待条件。
- `it.fails` 的测试标题和中文注释必须写清操作、当前表现、正确预期和判断依据。
- 产品修复后立即将 `it.fails` 改回普通 `it`。

## 验收命令

- Unit 测试使用 `pnpm test:unit`。
- Browser Mode 使用 `pnpm test:browser`。
- 只修改 Unit 时至少运行 `pnpm test:unit`，只修改 Browser Mode 时至少运行 `pnpm test:browser`。
- 同时迁移两种模式时，两条命令都必须运行。
- 交付前检查 `git diff --check`，并检查是否仍有 Unit 中间位置的静态 import、真实浏览器交互或重复 Browser Mode 测试。

## 修改范围

- 只修改实现当前测试目标所需的测试、测试 helper 和测试环境配置。
- 不修改产品逻辑来迁就错误的测试归属。
- 不删除尚未由 Browser Mode 完整覆盖的 Unit 断言。
- 不修改与当前测试迁移无关的工作区文件。
