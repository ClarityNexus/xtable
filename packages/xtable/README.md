# @claritynexus/xtable

Clarity XTable 的 Vue 3 社区核心表格，提供数据展示、编辑和行列管理。透视、导出、框选等能力通过可选插件接入。

## 目录

- [功能](#功能)
- [安装](#安装)
- [快速开始](#快速开始)
- [主要配置](#主要配置)
- [API](#api)
- [插件](#插件)
- [国际化](#国际化)
- [开发](#开发)
- [许可](#许可)

## 功能

- 双向虚拟滚动、固定列、多级表头、单元格合并与内容溢出提示。
- 本地或远程分页、排序筛选，以及大数据量排序筛选 Worker。
- 树形、懒加载、行分组、展开行与汇总行。
- 行选择、编辑校验、撤销重做、键盘导航与右键菜单。
- 列显隐、顺序、宽度、冻结和行列拖拽。
- `zh-cn`、`en-us`、`it-it` 国际化，以及应用级或实例级插件配置。

## 安装

```bash
pnpm add @claritynexus/xtable@trial @claritynexus/shared@trial vue@3.5.34 vue-i18n@11.4.13
```

核心依赖共享包，并由应用提供 UI 适配器。示例版本与当前仓库锁定一致，精确 peer 范围以本包 `package.json` 为准。本包已配置公开访问，安装仍取决于包源与实际发行状态，见[发行状态](../../README.md#发行状态)。以下示例使用 Element Plus；也可实现符合共享协议的其他 UI 集成。

```bash
pnpm add element-plus
```

## 快速开始

应用入口 `main.js` 配置 UI 适配器、加载指令和样式。这里提供核心常用控件，插件使用额外控件时需继续扩展适配器：

```js
import { createApp } from 'vue';
import {
  ElButton,
  ElInput,
  ElInputNumber,
  ElSelectV2,
  ElCheckbox,
  ElCheckboxGroup,
  ElRadio,
  ElPopover,
  ElMessageBox,
  ElLoadingDirective,
} from 'element-plus';
import { UI_ADAPTER_KEY } from '@claritynexus/shared';
import '@claritynexus/shared/theme/index.css';
import '@claritynexus/xtable/theme/index.css';
import 'element-plus/dist/index.css';
import App from './App.vue';

const app = createApp(App);
app.provide(UI_ADAPTER_KEY, {
  Button: ElButton,
  Input: ElInput,
  InputNumber: ElInputNumber,
  Select: ElSelectV2,
  Checkbox: ElCheckbox,
  CheckboxGroup: ElCheckboxGroup,
  Radio: ElRadio,
  Popover: ElPopover,
  MessageBox: ElMessageBox,
});
app.directive('loading', ElLoadingDirective);
app.mount('#app');
```

`App.vue`：

```vue
<script setup>
import { ref } from 'vue';
import { XTable } from '@claritynexus/xtable';

const tableRef = ref(null);
const rows = ref([
  { id: 1, name: '设备 A', amount: 120 },
  { id: 2, name: '设备 B', amount: 240 },
]);
const columns = [
  { prop: 'name', label: '名称', flex: 1, minWidth: 160 },
  { prop: 'amount', label: '金额', width: 120, sortable: true },
];

function handleResetWidths() {
  tableRef.value.resetColumnWidths();
}
</script>

<template>
  <button @click="handleResetWidths">恢复列宽</button>
  <XTable
    ref="tableRef"
    :data="rows"
    :columns="columns"
    :height="360"
    :pager="false"
    row-key="id"
    virtualized
    bordered
  />
</template>
```

`XTable`、具名导出 `ClarityXTable` 和默认导出引用同一组件。局部导入可直接用于模板；全局注册使用 `app.use(XTable)`，注册名称为 `ClarityXTable`。

即使关闭分页，当前核心仍需 UI 适配器。未注入时 `useUI()` 抛错；未注册 `loading` 指令时会出现 Vue 警告且没有默认加载遮罩。自定义适配器需遵循 `modelValue` / `update:modelValue`、`change` 事件、attrs 与插槽透传约定，详见 [共享包 API](../shared/README.md#主要-api)。

## 主要配置

### 数据与布局

| 配置 | 默认值 | 说明 |
| --- | --- | --- |
| `data` | `[]` | 行数据数组 |
| `columns` | `[]` | 列配置数组 |
| `rowKey` | `undefined` | 字段名（支持点分路径）或 `(row) => string \| number`；未配置时在旁路 WeakMap 生成内部行 id（不写回行字段），推荐显式稳定唯一键 |
| `total` | `0` | 远程数据总数，用于分页 |
| `remote` | `false` | 远程模式，由应用处理排序、筛选和分页 |
| `height` | 未设置 | 表格高度，数字为像素，也支持 CSS 高度字符串 |
| `maxHeight` | 未设置 | 表格最大高度，数字为像素，也支持 CSS 高度字符串 |
| `minHeight` | 未设置 | 表格最小高度，数字为像素，也支持 CSS 高度字符串 |
| `flexHeight` | `false` | 在 flex 布局中适应父容器高度 |
| `size` | `'default'` | `'default'`、`'small'`、`'large'` |
| `bordered` | `false` | 显示边框 |
| `stripe` | `false` | 显示斑马纹 |
| `showHeader` | `true` | 显示表头 |
| `showOverflowTooltip` | `true` | 显示单元格内容溢出提示 |
| `tableLayout` | `'fixed'` | 列宽内容测量策略，支持 `'fixed'`、`'auto'` |
| `fit` | `false` | 没有显式正数 `flex` 时，按基础宽度比例分配剩余宽度 |
| `loading` | `false` | 加载状态，禁用分页操作 |
| `emptyText` | 未设置 | 空数据文案 |
| `cellEmptyText` | 未设置 | 空单元格文案 |

`tableLayout="auto"` 按当前已渲染内容测量没有显式 `width`、`flex` 的普通列，不等于原生 CSS 自动表格布局。未渲染列暂用默认宽度；渲染行样本或横向窗口变化、表格编辑及图片／字体加载后会重新测量。正数 `flex` 按权重承接剩余空间，受 `minWidth` / `maxWidth` 约束；空间不足时保留最小宽度并横向滚动。没有显式正数 `flex` 时，`fit` 可按基础宽度比例拉伸未配置宽度的普通非固定列。用户调整列宽后可调用 `resetColumnWidths()` 恢复配置策略。

渲染函数引用不变、但其闭包数据改变时，不自动深监听闭包。内容更新后调用 `tableRef.value.doLayout()` 可显式重测当前内容列宽，保留已提交的用户宽度；同一轮更新中的重测请求会合并。

### 列配置

| 字段 | 说明 |
| --- | --- |
| `prop` | 数据字段 |
| `key` | 列标识，优先于 `prop` |
| `label` | 列标题 |
| `width` | 列宽 |
| `minWidth` | 列宽下限 |
| `maxWidth` | 列宽上限 |
| `flex` | 弹性宽度权重；固定列、特殊列不参与弹性分配 |
| `type` | 核心特殊列：`'index'`、`'radio'`、`'selection'`、`'expand'`、`'drag'` |
| `fixed` | `true` 或 `'left'` / `'right'` 固定列 |
| `children` | 子列配置，构成多级表头并继承父级固定配置 |
| `align` | 单元格内容对齐 |
| `titleAlign` | 表头对齐，优先于 `headerAlign` |
| `headerAlign` | 表头对齐，未配置 `titleAlign` 时使用 |
| `sortable` | 排序开关 |
| `sorter` | 排序器 |
| `sortBy` | 排序字段或取值函数：点分路径、`(row,index,array?)` 或多字段数组 |
| `sortMethod` | `sortMethod(a,b)` 比较行，由框架应用排序方向（三参旧签名兼容） |
| `filterOptions` | 筛选选项 |
| `filter` | 筛选函数：`filter(value, row)` |
| `filterMethod` | 筛选函数：`filterMethod(value, row, column)` |
| `filterMode` | 筛选条件组合方式：`'and'` 或 `'or'` |
| `formatter` | 单元格格式化：`formatter(row, column, cellValue, index)` |
| `tooltipFormatter` | 溢出提示格式化：`tooltipFormatter({ row, column, cellValue })`，列级优先于表格级 |
| `index` | 序号：`number` 或 `(i) => number`，`i` 为零基索引 |
| `selectable` | `selectable(row, index)` 判断行是否可选，仅用于 `type=selection` |
| `render` | 单元格渲染，作用域含 `row`、`column`、`$index` |
| `renderHeader` | 表头渲染，作用域为 `{ column, $index }` |
| `component` | 编辑组件 |
| `rules` | AsyncValidator 校验规则 |
| `required` | 必填标记 |
| `readonly` | 只读 |
| `options` | 选项数据 |
| `optionLabel` | 选项显示标签字段 |
| `resizable` | 是否允许拖拽调整列宽 |
| `v-if` | 是否显示列 |
| `cellProps` | `(row, column, rowIndex, columnIndex) => object`，与表格级属性合并，列级优先 |
| `aggregate` | 分组聚合：`'sum'`、`'avg'`、`'count'` 或 `(rows, prop) => value` |

表格级 `renderCell({ row, column, value })` 接收格式化后的值；列自定义渲染优先。`rowClassName` / `rowStyle`、`cellClassName` / `cellStyle` 及表头样式回调接收作用域对象，不是 `(row, index)` 位置参数。单元格合并使用 `spanMethod({ row, column, rowIndex, columnIndex })`，返回 `{ rowspan, colspan }` 或二元数组。

外部 `columns` 使用数组引用替换作为更新入口。修改嵌套列属性后应替换顶层数组，例如 `columns.value = [...columns.value]`；内部会复制并归一化列树，不回写源列身份。列显隐、排序和冻结可使用实例 API，不需要深监听外部列树。`doLayout()` 只重测当前内部列，不导入外部嵌套修改。

列宽支持有限非负数字、数字字符串和 `px` 字符串，显式零宽度有效；拖拽预览与提交只接受有限非负数字。浏览器挂载后，`width` / `minWidth` / `maxWidth` 的相对 CSS 长度（如 `%`、`rem`、`calc()`）会解析为内部像素布局，渲染、固定偏移与横向虚拟滚动共用该结果；百分比以表体滚动容器的 `clientWidth` 为基准，而不是溢出的表格总宽度。容器缩放、窗口缩放、主题／密度变化及字体加载后重新解析；外部字体大小或 CSS 变量变更而未触发这些事件时，调用 `doLayout()`。原始列配置不回写，特殊列实测内容下限优先。隐藏的零宽容器等待恢复尺寸后解析；SSR 或首次 DOM 测量前不保证相对长度的像素几何。`auto`、`min-content`、`max-content` 等内在尺寸关键字不属于此相对长度解析契约。

#### 宽度数据流

管线顺序：`config → widths(+相对长度解析) → autoWidths → viewport → cache → render → fit`。

| 阶段 | 产出 | 谁读 |
| --- | --- | --- |
| 相对 CSS 长度 | 叶子列上的像素 `width` / `minWidth` / `maxWidth` | 后续宽度合并 |
| 内容测宽 `autoWidths` | 列键 → 内容像素宽 | 仅经 `layoutWidths` 合并后使用 |
| 用户提交 `resizableWidths` | 拖拽/API 已提交宽 | 同上；**不要**用 `getResizableWidth` 做布局几何 |
| 拖拽预览 `previewWidths` | 单列临时宽 | 同上 |
| **`layoutWidths` / `getLayoutWidth`** | 测量 + 提交 + 预览 + flex/`fit` 分配后的最终布局宽 | 视窗、固定偏移、渲染、colgroup 的统一入口 |
| 视窗 / 渲染 | spacer、可见列、阴影、表头行 | DOM |

`doLayout()`：显式内容重测并合并同轮调度；不覆盖已提交用户宽；不导入外部嵌套 `columns` 修改。外部列更新入口仍是替换顶层 `columns` 数组。

### 分页、排序与虚拟滚动

| 配置 | 默认值 | 说明 |
| --- | --- | --- |
| `pager` | `true` | 分页开关或布局字符串 |
| `pageNo` | `1` | 页码 |
| `pageSize` | `10` | 每页条数 |
| `pageSizes` | `[10, 20, 30, 40, 50, 100, 200]` | 每页条数选项 |
| `paginationBehaviorOnFilter` | `'current'` | `'first'` 在结果视图替换时恢复配置的 `pageNo`（未配置时为 1），`'current'` 尽量保留当前页 |
| `paginateSinglePage` | `false` | 单页数据时是否显示分页区域 |
| `sortOrders` | `null` | 排序映射：`{ [prop 或 key]: 'ascending' \| 'descending' \| false }`；初始值与后续变化均生效 |
| `filterOptionValue` | `null` | 字段到单值的受控筛选映射 |
| `filterOptionValues` | `null` | 字段到值列表的受控筛选映射，非 null 时优先于 `filterOptionValue` |
| `workerThreshold` | `5000` | 排序筛选 Worker 阈值 |
| `workerFallback` | `null` | Worker 降级到主线程的回调：`({ reasons, rowCount })` |
| `virtualized` | `false` | 同时开启横向和纵向虚拟滚动 |
| `virtualScrollX` | `false` | 开启列虚拟化 |
| `virtualScrollY` | `false` | 开启行虚拟化 |
| `headerVirtualScrollX` | `true` | 表头是否参与列虚拟化；`false` 时表头渲染全列，表体仍可虚滚 |
| `buffer` | `200` | 纵向缓冲像素数 |
| `columnBuffer` | `5` | 横向缓冲列数 |
| `estimateRowHeight` | `'fixed'` | `'fixed'`、`'average'`、`'firstMeasured'` |
| `throttle` | `100` | 滚动结束判定延迟，单位毫秒；不限制窗口更新频率 |
| `updateInterval` | `0` | 窗口更新最小间隔，单位毫秒 |
| `infiniteScroll` | `false` | 开启触底加载 |
| `infiniteDistance` | `80` | 触底加载距离阈值，单位像素 |
| `infiniteDisabled` | `false` | 停止触底加载 |
| `infiniteLoadingText` | `''` | 覆盖本地化触底加载文案 |

纵向虚拟滚动需设置有效的高度约束。远程模式由应用监听 `sort-change`、`update:filters`、`page-change`、`size-change` 后请求并更新 `data` / `total`；`remote: true` 展示服务端返回的当前页，不再进行本地分页切片，内置分页器使用服务端 `total`。

合并单元格支持双向虚拟滚动：`spanMethod` 和列级 `rowSpan` / `colSpan` 在当前页数据视图上建立稀疏合并索引，滚动只查询相交区间并渲染视窗片段，不补渲染窗口外的全部行列。片段显示主单元格内容，编辑和单元格事件仍指向主行与主列；原生 `rowspan` / `colspan` 限于片段，可访问性跨度保留逻辑范围。固定区域分别渲染片段，功能列不被合并覆盖，纵向跨度不越过当前页或分组结构行。`spanMethod.columnIndex` 使用完整叶子列索引。

合并回调应为无副作用的确定性规则：数据、排序、筛选、分页、列配置或回调响应式依赖变化时重建索引，覆盖单元格不重复调用规则。任意回调首次索引最坏需要遍历当前页行列，成本为 `O(行数 × 列数)`，但不会创建同等规模的 DOM；仅配置列级规则时，未配置的列不执行回调。滚动只查询已建稀疏索引，不会按视窗增量重建；就地编辑若 bump `rowEpoch` 仍会整页重建（`spanMethod` 可读单元格值）。开发环境下当「当前页行数 × 叶列数」≥ `50000` 时会 `console.warn` 一次。超大页或频繁全量规则变化请配合分页 / 减小页宽；视窗增量索引为可选方向，默认未开启。

大数据量建议：用 `shallowRef(rows)` 持有行数组，行对象保持 plain（避免对万行 `reactive` 深代理）。单元格字段更新走表格编辑 API / `updateRow`，由内部 `rowEpoch` 刷新可见窗；替换整表或筛选排序结果时会递增结构代数并重建行高索引。平铺数据在公共前后缀同引用时的尾追加 / 尾删 / 中插 / 中删走行索引增量路径，避免每次 O(n) 重建；`posByKey` 始终是源数据下标，选择 / 校验 / 滚动定位以筛选排序（及树展开）后的视图行为准。`tableLayout: 'auto'` 仅适合小数据列宽探测，大表请使用 `fixed`。行级旁路元数据（WeakMap，行身份替换时自动迁移）：编辑态、内部 id、树层级/序号，以及分组合成行描述。分组行本身是空壳对象，元数据在旁路表；导出业务数据仍可用 `removeVirtualProperties`。

`sortOrders`、`filterOptionValue`、`filterOptionValues` 的初始非空值会参与首轮本地结果计算，后续属性变化继续同步；无需宿主预处理或挂载后调用实例方法。`sortOrders` 支持按 `prop` 或列 key 查找列，key 与 `prop` 不同时仍按列的 `prop` 和排序器配置执行排序；字段匹配优先于列 key 匹配。两种筛选属性均全量同步；`filterOptionValues` 非 null 时优先（空对象表示清空），移除后恢复当前单值记录，单值记录设为 null 或空对象会清空旧条件。`paginationBehaviorOnFilter: 'first'` 监听结果视图替换，排序或源数据更新也可能触发页码恢复，不只响应筛选条件变化。

函数式筛选或排序不能传输给 Worker 时会降级到主线程；`workerFallback` 是回调而不是事件。

### 选择、编辑、树形与分组

| 配置 | 默认值 | 说明 |
| --- | --- | --- |
| `rowSelection` | `false` | 行选择 |
| `checkedRowKeys` | `null` | 受控选中键；非受控初值为 `defaultCheckedRowKeys` |
| `selectable` | `null` | 行是否可选的判断函数 |
| `selectOnIndeterminate` | `true` | 半选时的全选策略 |
| `highlightCurrentRow` | `false` | 当前行高亮 |
| `currentRowKey` | 未设置 | 受控当前行键；传入后高亮**只跟该受控键**（`setCurrentRow` 仍更新内部当前行并触发 `current-change`，需父组件同步改 `currentRowKey` 才会变高亮） |
| `editable` | 未设置 | `'ALL'`、`'CLICK'`、`'CLICK_ALL'`、`'DBLCLICK'`、`'DBLCLICK_ALL'` |
| `readonly` | `false` | 只读 |
| `keepSource` | `true` | 保留比较快照 |
| `trim` | `false` | 字符串输入去首尾空白 |
| `keyboard` | `true` | 键盘导航 |
| `cellFocus` | `false` | 单元格焦点视觉效果 |
| `contextMenu` | `true` | 核心菜单；`false` 使用浏览器菜单，数组或函数自定义菜单 |
| `expandRowKeys` | 未设置 | 受控展开键 |
| `defaultExpandedRowKeys` | `[]` | 非受控展开键初值 |
| `defaultExpandAll` | `false` | 默认展开全部行 |
| `stickyExpanded` | `false` | 展开内容吸顶 |
| `treeProps` | `{ children: 'children', hasChildren: 'hasChildren', checkStrictly: false }` | 子节点字段、待加载标记和选择级联开关 |
| `lazy` | `false` | 开启树形懒加载 |
| `load` | `null` | 树形懒加载函数：`(row, node, resolve)` |
| `indent` | `16` | 树形层级缩进像素数 |
| `treeIndex` | `false` | 显示树形层级序号 |
| `groupBy` | `null` | 分组配置 |
| `expandedGroupKeys` | 未设置 | 受控展开分组键 |
| `showSummary` | `false` | 显示汇总 |
| `summaryPlacement` | `'bottom'` | 汇总位置：`'top'` 或 `'bottom'` |
| `summaryMethod` | `null` | 汇总函数：`({ data, columns }) => Array \| Array[]` |
| `sumText` | `'Sum'` | 汇总首列标题 |
| `rowDrag` | `false` | 行拖拽排序 |
| `columnDrag` | `false` | 列拖拽排序 |
| `rowResize` | `false` | 行高拖拽 |

树形数据通过 `children`（或 `treeProps.children`）组织。懒加载回调签名为 `(row, treeNode, resolve)`：`treeNode` 含 `level` / `expanded` / `loading` / `indent` 等状态；也可自行写入 `row.children` 后调用 `resolve()`，或写入后完成返回的 Promise。仅 `resolve(children)` 不会自动回填子行，需配合 `updateKeyChildren` 或自行赋值。

`groupBy` 支持字段名、字段数组、`(row) => value` 或 `{ keys, defaultExpandAll, label, emptyText, footer }`。同时配置 `footer: true` 和列 `aggregate` 时在展开组尾显示小计；普通分组按展平后的可见行分页，组标题和小计也计入切片，一个组可能跨页。

核心键盘支持方向键、Tab、Enter 编辑、Esc 将焦点移回单元格（不关闭行编辑状态）、空格勾选、Ctrl/Meta + Z 撤销、Ctrl/Meta + Shift + Z 或 Ctrl/Meta + Y 重做、F4 定位校验错误。查找快捷键、区域复制粘贴和填充属于对应插件，不随核心自动启用。

## API

通过模板 ref 调用实例方法。`TableProps`、`TableColumn`、`TableInstance` 等类型由共享包定义，并在核心的 `src/types.ts` 中重新导出。

### 实例方法

| API | 说明 |
| --- | --- |
| `dataSource` | 响应式 `{ data, total }`，不是函数 |
| `setDataSource({ data?, total? })` / `resetDataSource()` | 更新或清空数据源 |
| `updateDataSource(prop, index, value)` / `updateRow(row, value, customizer?)` | 按顶层零基索引更新字段或合并行 |
| `insertRow(target, ...items)` / `removeRow(row?)` | 目标之前插入；`0` 为头部，`-1` 为尾部；不传删除目标时清空数据 |
| `getFilteredAndSortedData()` / `removeVirtualProperties(data)` | 读取结果视图；后者复制并剥离内部键（`isInternalRowProp`） |
| `sort(prop, order)` / `clearSort()` | 应用或清空排序；方向为 `'ascending'`、`'descending'`、`null` |
| `filter(state)` / `clearFilter(columnKeys?)` | 应用字段到单值或值列表的映射；`null` 或无清除列参数时清空筛选 |
| `page(number)` / `resetPageNo()` | 设置内部页码或恢复 `pageNo` 配置，不主动派发分页通知 |
| `clearSelection()` / `toggleRowSelection(row, selected?, ignoreSelectable?)` / `toggleAllSelection(selected?)` | 清除、设置或切换行选择；API 切换不发 `select` |
| `getSelectionRows()` / `getHalfSelectionRows()` | 已选 / 半选行浅拷贝 |
| `toggleCascadeSelection(node, checked?)` / `setCurrentRow(row?)` | 树级联选择；设置内部当前行（变化发 `current-change`）。若同时传了 `currentRowKey`，视觉高亮仍以 prop 为准 |
| `setCurrentEditingRow(row)` | 开启行编辑 |
| `validate(row?, key?, scrollIntoView?)` | 返回 Promise；成功返回筛选数据，失败拒绝并保留校验错误定位。整表校验与当前视图行一致（树/分组折叠不可见行不参与；分组标题与尾行不校验）；传入 `row` 时可校验折叠业务行 |
| `clearValidate()` / `locateNextError()` | 清空校验状态、循环定位错误 |
| `undo()` / `redo()` | 撤销或重做，返回是否完成操作 |
| `getDifferenceSource()` / `resetComparisonSource()` | 读取差异行、清空原始比较快照 |
| `toggleRowExpansion(row, expanded?)` / `onExpandChange(row)` | 设置或切换行展开；旧名仅 toggle |
| `updateKeyChildren(key, data)` | 懒加载节点更新子行（需 `lazy` + `rowKey`） |
| `scrollToRow(index \| row \| rowid, field?, options?)` / `scrollToCell(rowIndex \| row, columnIndex \| field)` | 当前页定位，不自动跨页；数字为索引，行/id/字段按 rowKey / prop 解析；`options.isAlignCenter` 垂直居中 |
| `scrollTo(options \| x, y?)` / `setScrollTop(top?)` / `setScrollLeft(left?)` | 像素滚动；支持数字重载 |
| `doLayout()` | 重新测量并同步布局 |
| `columns` / `getColumns()` | 当前可见叶子列，包含功能列；前者为响应式属性，后者返回数组浅拷贝 |
| `getFullColumns()` | 全量列树，含隐藏列、分组与功能列；返回顶层数组浅拷贝，不深拷贝列对象 |
| `getColumnByField(field)` | 从完整列树查找首个匹配列；优先匹配 prop（缺省时匹配 type），再匹配规范化 key；未找到返回 `undefined` |
| `setColumnVisible(field, visible)` / `getColumnVisible(field)` / `resetColumnVisible()` | 设置、查询或清除列显隐覆盖 |
| `setColumnOrder(keys)` | 应用叶子列顺序，返回是否成功 |
| `autoSizeColumn(fieldOrColumn)` / `autoSizeAllColumns()` / `sizeColumnsToFit()` | 内容适配列宽或适配容器宽度 |
| `resetColumnWidths()` | 清除手动及预览列宽，不清空数据或列显隐 |
| `freezeColumns(field)` / `unfreezeColumns()` | 冻结目标及之前的数据列、取消数据列左固定 |
| `freezeRows(index)` / `unfreezeRows()` | 冻结零基索引及之前的顶部行、取消行冻结 |
| `insertColumn(field, 'before' \| 'after')` / `deleteColumn(field)` | 目标旁插入新列、删除数据列（保留至少一列） |
| `onReset()` | 重置页码、虚拟滚动和列宽 |
| `resetAll()` | 清空数据、选择和差异比较并重置虚拟滚动；不是无损重置 |

Worker 路径的 `sort` / `clearSort` 可返回 Promise；`filter` 不返回异步任务。`filter-change` 可枚举键为筛选条件 `Record<field, values[]>`，并附带非枚举结果行：`rows`（推荐）与历史别名 `datas` 指向同一数组，勿分叉赋值；不要只靠该事件当作最终视图提交完成通知。`clearSort` 静默不发 `sort-change`。插件方法仅在启用相应插件时存在。Hooks / 工厂命名见仓库 [`docs/hooks-naming-contract.md`](../../docs/hooks-naming-contract.md)。

### 事件与插槽

| 事件 | 载荷 |
| --- | --- |
| `data-change` | 当前源行数组，初始化也触发 |
| `filter-change` / `sort-change` | 条件 Record（非枚举 `rows`，别名 `datas`） / `{ column, prop, order }` |
| `update:filters` / `update:sorter` | `(filterState, sourceColumn)` / 排序状态或 `null` |
| `page-change` / `size-change` | 页码 / 每页条数 |
| `update:page` / `update:pageSize` | 请求更新页码 / 每页条数 |
| `infinite-load` | 触底加载通知，无载荷 |
| `select` / `select-all` / `selection-change` | `(selection, row)` / `selection` / `selection` |
| `update:checkedRowKeys` | `(keys, rows, { row, action })` |
| `current-change` | `(currentRow, oldRow)` |
| `values-change` | `({ $prop, $index, ...row }, filteredData, differenceSource)` |
| `edit-history-change` | `{ operation, changedCells, table? }`，撤销或重做通知 |
| `expand-change` / `update:expandedRowKeys` | `(row, expandedRows \| boolean)` / 展开键数组 |
| `group-expand-change` / `update:expandedGroupKeys` | `{ row, expanded, expandedGroupKeys }` / 分组键数组 |
| `cell-click` / `cell-dblclick` / `cell-contextmenu` / `cell-mouse-enter` / `cell-mouse-leave` | `(row, column, cell, event)` |
| `row-click` / `row-dblclick` / `row-contextmenu` | `(row, column, event)` |
| `header-click` / `header-contextmenu` | `(column, event)` |
| `header-dragend` | `(newWidth, oldWidth, column, event)` |
| `row-drag-sort` / `column-drag-sort` | `(fromKey, toKey, placeAfter)` / `(fromKey, toKey)` |
| `menu-select` / `scroll` | `(key, context)` / `{ scrollLeft, scrollTop, scrollWidth, scrollHeight }` |
| `plugin-error` | 插件报告的错误 |

展开受控输入名为 `expandRowKeys`，更新事件名为 `update:expandedRowKeys`，两者不相同。需要受控展开时显式绑定属性和事件；`expand-change` 第二参数在展开列模式为展开行对象数组，树模式为布尔值。

| 插槽                | 说明                                      |
| ------------------- | ----------------------------------------- |
| `header` / `footer` | 顶部区域 / 表格容器内底部区域             |
| `empty` / `loading` | 自定义空状态 / 加载内容（也用于触底加载） |
| `pagination`        | 接管分页内容                              |
| `append`            | 数据行之后、底部汇总之前的 tbody 内容     |

### 公开工具

```js
import { collectTreeKeys } from '@claritynexus/xtable/utils/tree';
import {
  resolveGroupedTree,
  collectGroupKeys,
} from '@claritynexus/xtable/utils/group';
```

仅 `utils/tree` 和 `utils/group` 提供构建后的公开工具入口；其余核心 hooks/utils 不作为消费端子路径。通用工具从 `@claritynexus/shared` 导入。

## 插件

在快速开始的同一 `app` 挂载前注册需要的插件，或用实例 `plugins` 属性指定：

```js
import { registerTablePlugins } from '@claritynexus/xtable';
import { PivotPlugin } from '@claritynexus/plugin-pivot';
import '@claritynexus/plugin-pivot/theme/index.css';

registerTablePlugins(app, [PivotPlugin]);
```

上述片段接续应用入口，`app` 为入口创建的 Vue 应用。实例未传 `plugins` 时读取应用默认值；显式 `plugins: []` 禁用默认插件。列表在 setup 时确定，变更需通过组件 `key` 重建实例。插件专属属性、事件和 API 见各包文档：

| 包 | 能力 |
| --- | --- |
| [plugin-pivot](../plugin-pivot/README.md) | 透视分析、图表、下钻与远程协议 |
| [plugin-export](../plugin-export/README.md) | CSV/XLSX 导出、XLSX 导入与打印 |
| [plugin-range](../plugin-range/README.md) | 区域框选、复制粘贴、填充、统计与图表 |
| [plugin-find](../plugin-find/README.md) | 查找替换 |
| [plugin-format](../plugin-format/README.md) | 条件格式 |
| [plugin-sparkline](../plugin-sparkline/README.md) | 单元格迷你图 |
| [plugin-master-detail](../plugin-master-detail/README.md) | 主从子表格 |

插件 API 版本为 `pluginApiVersion === 1`。自定义插件使用共享包的 `TablePlugin` / `TablePluginHooks` 类型，通过生命周期、渲染和菜单钩子接入，不从核心内部路径导入实现。

### 插件单元格索引约定

虚滚下窗口内渲染索引与完整数据视图索引可能不同，钩子字段含义如下：

| 钩子 | `rowIndex` | `dataIndex` |
| --- | --- | --- |
| `cell.state` | **窗口内**渲染行索引（与 DOM 窗口一致） | **完整数据视图**零基索引；选区 / 查找等请用此字段 |
| `cell.renderer` / `cell.prefix` / `cell.content` 等渲染类 | 已规范为完整数据视图索引 | 与 `rowIndex` 同为数据视图索引 |
| `cell.decoration` / `cell.displayContent` | 同渲染类，传数据视图索引 | 同左 |

`table.scrollY(rowIndex)`、`revealCell` / `focusAt` 的行参为**当前页 / 数据视图**零基索引，不是窗口内偏移。写入或匹配业务行时优先 `dataIndex`（或已规范化的 `rowIndex`），不要用窗口 `rowIndex` 去索引 `pagedData`。

## 国际化

核心语言资源仅包含核心表格文案，需和共享组件资源深合并。在快速开始入口创建 `app` 后、挂载前加入：

```js
import { createI18n } from 'vue-i18n';
import sharedEn from '@claritynexus/shared/locales/en-us';
import tableEn from '@claritynexus/xtable/locales/en-us';

const i18n = createI18n({
  legacy: false,
  locale: 'en-us',
  messages: { 'en-us': {} },
});
for (const messages of [sharedEn, tableEn]) {
  i18n.global.mergeLocaleMessage('en-us', messages);
}
app.use(i18n);
```

同样支持 `/locales/zh-cn` 和 `/locales/it-it`，语言入口不带扩展名且为纯数据。使用插件时按其 README 导入自有资源；多个包共享嵌套命名空间，不要用顶层对象展开合并。注册目标语言后，通过 `i18n.global.locale.value` 切换；应用覆盖文案最后合并。

`vue-i18n` 模块是共享包必需依赖。未注册应用 i18n 实例或消息缺失时，核心使用自身及共享组件的中文兜底，不会自动注册或修改应用消息。适配器所用 UI 库的国际化需由应用另行配置。

## 开发

在仓库根目录执行：

```bash
pnpm install
pnpm --filter @claritynexus/shared build
pnpm --filter @claritynexus/xtable build
pnpm --filter @claritynexus/xtable test
```

部署时保留核心构建产物中的 Worker `assets` 目录。严格 `worker-src 'self'` CSP 场景应检查消费端资源内联配置，例如 Vite 使用 `build.assetsInlineLimit: 0`。

构建、类型支持状态与集成验证见[根 README](../../README.md#开发)。

## 许可

MIT，见 [LICENSE](./LICENSE) 和 [NOTICE.md](./NOTICE.md)。可选插件适用 CXCPL 商业授权（见仓库 [docs/plugin-commercial-licensing.md](../../docs/plugin-commercial-licensing.md)），安装插件不会改变核心包许可。
