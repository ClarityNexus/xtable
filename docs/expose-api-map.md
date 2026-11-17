# 表格实例方法 ↔ emit 对照（createPublicApi）

公开 API 由 `use-table-pipeline` → `createPublicApi`（`createPublicApiData` / `Interaction` / `Render`）注册。按域分组如下（事件名为组件 `emits`；部分能力仅方法、无对称事件）。

**真源**：下表方法名与 `packages/shared` 的 `TableInstance`、以及 `createPublicApi*` 的**返回键**一致。管线袋内部字段（如 `applySort`）仅供装配，不写入本表。

**semver**：下表方法名、参数语义与对称 emit 均属对外契约；变更纪律见 `docs/hooks-naming-contract.md` §3。内部 hook 路径变更不得擅自改本表行为。

## 数据

| 实例方法 | 相关 emit |
| --- | --- |
| `dataSource`（只读属性） | — |
| `setDataSource` / `updateDataSource` / `resetDataSource` | （数据替换后走筛选管线；无专用 data-change 由内部 `data-change` 另发） |
| `insertRow` / `removeRow` / `updateRow` | — |
| `getFilteredAndSortedData` / `removeVirtualProperties` | `filter-change` / `sort-change`（管线内） |
| `undo` / `redo` | — |
| `getDifferenceSource` / `resetComparisonSource` | — |

## 筛选 / 排序 / 分页

| 实例方法 | 相关 emit |
| --- | --- |
| `sort` / `sortChange` / `clearSort` | `sort-change`（`clearSort` 静默不发） |
| `filter` / `clearFilter` | `filter-change`、`update:filters` |
| `resetPageNo` / `page` | `page-change` / `size-change`（`page` 仅改内部页码，不派发） |

## 选择 / 当前行 / 编辑

| 实例方法 | 相关 emit |
| --- | --- |
| `clearSelection` / `toggleRowSelection` / `toggleAllSelection` / `toggleCascadeSelection` | `selection-change`、`select`、`select-all` |
| `getSelectionRows` / `getHalfSelectionRows` | — |
| `setCurrentRow` / `onCurrentChange` / `setCurrentEditingRow` | `current-change` |

## 校验

| 实例方法 | 相关 emit |
| --- | --- |
| `validate` / `clearValidate` / `locateNextError` | — |

## 树 / 展开

| 实例方法 | 相关 emit |
| --- | --- |
| `onExpandChange` / `toggleRowExpansion` / `updateKeyChildren` | `expand-change` |

## 滚动 / 布局

| 实例方法 | 相关 emit |
| --- | --- |
| `scrollToRow` / `scrollToCell` / `scrollTo` / `setScrollTop` / `setScrollLeft` | `scroll` |
| `doLayout` | — |

## 列

| 实例方法 | 相关 emit |
| --- | --- |
| `columns`（只读属性） / `getColumns` / `getFullColumns` / `getColumnByField` | — |
| `setColumnVisible` / `getColumnVisible` / `resetColumnVisible` / `setColumnOrder` | — |
| `onHeaderDragend` | `header-dragend` |
| `autoSizeColumn` / `autoSizeAllColumns` / `sizeColumnsToFit` / `resetColumnWidths` | — |
| `freezeColumns` / `unfreezeColumns` / `insertColumn` / `deleteColumn` | — |

## 行冻结 / 重置

| 实例方法 | 相关 emit |
| --- | --- |
| `freezeRows` / `unfreezeRows` | — |
| `resetAll` / `onReset` | `reset`（预留） |

## 单元格 / 行事件代理

| 实例方法 | 相关 emit |
| --- | --- |
| `onCellClick` 等 | `cell-click` / `cell-dblclick` / `cell-contextmenu` |
| `onRowClick` 等 | `row-click` / `row-dblclick` / `row-contextmenu` |

插件经 `pluginMethods` / `host.expose` 注册的方法不在上表；冲突由 `createPublicApi` 检测。
