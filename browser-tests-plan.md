# XTable 浏览器模式功能测试迁移与目录规划

## 总体方案

- 使用 `vitest-browser-vue` 直接挂载 `XTable`，演示页面 `/demos/data` 用于人工观察和确认可访问名称。
- 每个测试文件覆盖一个可独立描述的功能，同一功能的界面操作、公开 API 和插槽测试集中在同一个文件中。
- 复杂组合场景放入 `combinations` 目录，按业务场景命名。
- 交互优先使用 `vitest/browser` 的真实事件，例如点击、键盘、滚轮和指针操作。
- 仅在验证外部程序化滚动或特殊边界时使用手动事件，并说明原因。
- 测试描述使用简单中文，直接说明用户操作和预期结果。

## 目录规划

```text
packages/xtable/__tests__/browser/
├─ support/
│  ├─ mount-table.js
│  ├─ table-fixtures.js
│  └─ table-locators.js
├─ pagination.test.js
├─ scrollbar.test.js
├─ layout.test.js
├─ column-resize.test.js
├─ row-resize.test.js
├─ column-drag.test.js
├─ row-drag.test.js
├─ sorting.test.js
├─ filtering.test.js
├─ selection.test.js
├─ expand.test.js
├─ tree.test.js
├─ grouping.test.js
├─ editing.test.js
├─ keyboard-navigation.test.js
├─ context-menu.test.js
├─ column-visibility.test.js
├─ summary.test.js
├─ merge.test.js
├─ appearance.test.js
├─ virtual-scroll.test.js
└─ combinations/
   ├─ pagination-selection.test.js
   ├─ pagination-filtering.test.js
   ├─ tree-pagination.test.js
   ├─ group-merge-resize.test.js
   ├─ edit-history-pagination.test.js
   ├─ fixed-column-virtual-scroll.test.js
   └─ virtual-merge.test.js
```

`pagination.test.js` 集中覆盖分页按钮、页码、每页条数、范围文本、分页公开 API、数据增删后的分页变化和自定义分页插槽。分页功能不拆分为 API 或插槽专属文件。

`appearance.test.js` 覆盖行与单元格样式、空数据、加载状态和通用展示插槽。`merge.test.js` 覆盖行合并、列合并和合并单元格的实际边界。

已有挂载逻辑放在 `support/mount-table.js` 中，用于统一注入真实 UI adapter 和 loading 指令。公共测试数据与定位器在多个测试文件需要复用时，分别抽取到 `table-fixtures.js` 和 `table-locators.js`。

组合测试按具体场景命名，只覆盖功能共同使用时产生的影响，不重复测试各自的基础行为。第一批优先覆盖分页与选择、分页与筛选、树形与分页。其余组合在对应迁移批次中创建。

## 测试编写约定

- 点击、双击、键盘、滚轮和拖拽优先使用 Vitest 浏览器模式提供的真实交互。
- 拖拽和调整尺寸时读取真实元素位置，再执行指针按下、移动和释放。
- 只有验证程序化事件或特殊边界时才手动派发事件，并用中文注释说明原因。
- 优先使用 `getByRole`、`getByText` 等 `getByXXX` 方法定位元素；无法满足需求或直接使用 DOM API 更简洁时，可以使用 DOM API。
- 获取组件实例的引用使用 `shallowRef`，并以 `xxxRef` 命名，例如 `tableRef`，以区别元素定位器和普通数据。
- 使用 `expect.element` 等待界面变化，使用 `expect.poll` 等待尺寸、滚动位置和异步数据变化。
- 布局断言读取实际尺寸、溢出范围、固定列位置和合并单元格边界。
- 每个测试独立创建数据和组件实例，并在测试结束后清理挂载内容。
- 测试标题直接描述操作和结果，例如“点击下一页后显示下一组数据”“拖动列边缘后表头和单元格一起变宽”。

## 功能缺陷记录

浏览器测试确认当前实现存在功能错误时，可以使用 Vitest 的 `it.fails` 暂时记录。先确认失败来自产品逻辑，并排查挂载配置、元素定位和等待条件。断言应表达正确行为，中文注释需要说明操作步骤、当前错误表现、预期行为和判断依据。交付说明中列出对应测试及预期逻辑。功能修复后，将意外通过的 `it.fails` 改为普通 `it`。

## 第一批迁移范围

从现有真实浏览器 Playwright 用例中优先迁移核心功能，包括排序、筛选、选择、行展开、树形数据、分组、单元格编辑、键盘导航、右键菜单、行列尺寸调整、行列拖拽、列显示隐藏、合计、单元格合并、外观、空数据、加载状态、插槽和基础虚拟滚动。

列布局用例按功能放入相应文件。`layout.test.js` 覆盖真实表格尺寸、相对列宽、CSS 变量、隐藏容器恢复布局和固定列边界。`column-resize.test.js` 覆盖列宽调整、表头与表体宽度同步及列宽重置。`row-resize.test.js` 覆盖悬停与拖拽行高、最小行高、双击恢复、冻结行偏移和取消清理。`row-drag.test.js` 覆盖行拖拽重排、前后方向、自定义手柄、分组移动和动态开关。`column-drag.test.js` 覆盖列拖拽重排、前后方向、固定列与排序按钮过滤、目标提示、多级表头分组移动和动态开关。`virtual-scroll.test.js` 覆盖虚拟滚动相关布局和横向滚动。

`/demos/data` 中切换示例后缓存页面实例仍正确绑定公开 API，属于站点页面行为，继续由 Playwright 覆盖。

## Playwright 测试迁移规则

1. 在 Vitest Browser Mode 的对应功能文件中新增用例，并直接挂载 `XTable`。
2. 运行新用例，并与原 Playwright 用例核对关键行为和断言。
3. 只删除已被完整覆盖的 Playwright 测试块，保留同一文件中未迁移的测试。
4. 只有文件已无剩余测试时，才删除对应文件。
5. `memory-*` 和 `performance-*` Playwright 测试保持现状。
6. `audit-combinations.spec.mjs`、`virtual-measurements.spec.mjs` 和 `virtual-spans.spec.mjs` 放到后续批次，完成对应浏览器测试后再逐项清理重复用例。

Playwright 继续承担内存、性能以及演示页面切换和缓存实例绑定等站点级测试。

## 验收标准

- `pnpm test:browser` 能发现并运行新增功能及组合测试。
- 第一批核心功能均有对应浏览器测试，分页相关测试集中在 `pagination.test.js`。
- `pnpm test:unit` 和 `pnpm test` 正常运行。
- 已迁移功能的重复 Playwright 测试完成清理。
- 普通用户操作通过真实浏览器交互完成，特殊事件测试有原因说明。
- 每个 `it.fails` 都能稳定复现已确认的问题，并写明预期的正确逻辑。
- 测试标题和失败信息使用简洁中文。

## 默认假设

- 第一批只迁移核心功能，虚拟合并、虚拟测量和审计组合放到后续批次。
- 组件功能测试直接挂载 `XTable`，站点页面切换测试继续使用 Playwright。
- 现有 `pagination.test.js`、`scrollbar.test.js` 和 `support/mount-table.js` 作为浏览器模式测试的基础。
