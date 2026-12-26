# 行选择

打开 `row-selection` 后，表格会出现选择列。用实例方法或 `selection-change` 读取当前勾选行。

完整配置见[选择、编辑、树形与分组](/docs/table#选择编辑树形与分组)。在线交互见[选择示例](/demos/selection)。

## 复制代码

```vue
<script setup>
import { ref } from 'vue';
import { XTable } from '@claritynexus/xtable';

const tableRef = ref(null);
const selectedCount = ref(0);
const rows = ref([
  { id: 1, name: '设备 A', amount: 120 },
  { id: 2, name: '设备 B', amount: 240 },
  { id: 3, name: '设备 C', amount: 80 },
]);
const columns = [
  { type: 'selection', width: 48 },
  { prop: 'name', label: '名称', minWidth: 160 },
  { prop: 'amount', label: '金额', width: 120 },
];

function handleSelectionChange(selection) {
  selectedCount.value = selection.length;
}

function handleReadSelection() {
  selectedCount.value = tableRef.value.getSelectionRows().length;
}
</script>

<template>
  <p>已选 {{ selectedCount }} 行</p>
  <button type="button" @click="handleReadSelection">读取已选行</button>
  <XTable
    ref="tableRef"
    :data="rows"
    :columns="columns"
    :height="360"
    :pager="false"
    row-key="id"
    row-selection
    @selection-change="handleSelectionChange"
  />
</template>
```

## 要点

- 选择列可以写成 `{ type: 'selection' }`，同时打开表格 `row-selection`。
- `getSelectionRows()` 返回已选行的浅拷贝。`clearSelection()` 清空选择。
- 需要禁用某些行时，给表格或选择列传入 `selectable(row, index)`。
- 受控选择使用 `checkedRowKeys` 和 `update:checkedRowKeys`。

下一步：[单元格编辑与校验](/docs/guide-edit)。
