# 行选择

打开 `row-selection` 后，表格会出现选择列。用实例方法或 `selection-change` 读取当前勾选行。

完整配置见[配置项](/docs/api/options)。在线交互见[选择示例](/demos/selection)。

## 勾选表格行

```:::demo vue
<script setup>
import { ref } from 'vue';
import { useUI } from '@claritynexus/shared';
import { XTable } from '@claritynexus/xtable';

const { Button } = useUI();

const tableRef = ref(null);

const selectedCount = ref(0);

const rows = ref([
  {
    id: 1,
    orderNo: 'SO-260114',
    name: '伺服电机 750W',
    sku: 'MTR-750A',
    dept: '装配一线',
    owner: '陈晓雯',
    qty: 12,
    amount: 12800,
    status: '进行中',
  },
  {
    id: 2,
    orderNo: 'SO-260118',
    name: '行星减速机',
    sku: 'GBX-040',
    dept: '检测工位',
    owner: '林海',
    qty: 8,
    amount: 9600,
    status: '已完成',
  },
  {
    id: 3,
    orderNo: 'SO-260121',
    name: '工业触摸屏 10寸',
    sku: 'HMI-10',
    dept: '装配一线',
    owner: '周宁',
    qty: 20,
    amount: 18400,
    status: '进行中',
  },
  {
    id: 4,
    orderNo: 'SO-260125',
    name: '光电传感器',
    sku: 'SEN-P12',
    dept: '包装线',
    owner: '赵倩',
    qty: 60,
    amount: 7200,
    status: '已完成',
  },
  {
    id: 5,
    orderNo: 'SO-260129',
    name: '伺服驱动器',
    sku: 'DRV-750',
    dept: '装配二线',
    owner: '陈晓雯',
    qty: 12,
    amount: 15600,
    status: '待发货',
  },
  {
    id: 6,
    orderNo: 'SO-260133',
    name: '直线导轨 800mm',
    sku: 'RAIL-800',
    dept: '检测工位',
    owner: '林海',
    qty: 16,
    amount: 6400,
    status: '进行中',
  },
  {
    id: 7,
    orderNo: 'SO-260137',
    name: '气动夹爪',
    sku: 'GRP-32',
    dept: '包装线',
    owner: '赵倩',
    qty: 24,
    amount: 8640,
    status: '待发货',
  },
  {
    id: 8,
    orderNo: 'SO-260141',
    name: 'PLC 控制器',
    sku: 'PLC-1214',
    dept: '装配二线',
    owner: '周宁',
    qty: 6,
    amount: 13200,
    status: '已完成',
  },
]);

const columns = [
  { type: 'selection', width: 48 },
  { prop: 'orderNo', label: '订单号', width: 118 },
  { prop: 'name', label: '物料', minWidth: 150 },
  { prop: 'dept', label: '产线', width: 110 },
  { prop: 'owner', label: '负责人', width: 96 },
  { prop: 'amount', label: '金额', width: 110 },
  { prop: 'status', label: '状态', width: 96 },
];

/**
 * 同步当前勾选行数
 * @param {object[]} selection 已选行
 */
function handleSelectionChange(selection) {
  selectedCount.value = selection.length;
}

/**
 * 通过实例方法读取已选行数
 */
function handleReadSelection() {
  selectedCount.value = tableRef.value.getSelectionRows().length;
}
</script>

<template>
  <p>
    <span>已选 {{ selectedCount }} 行</span>
    <Button @click="handleReadSelection">读取已选行</Button>
  </p>
  <XTable
    ref="tableRef"
    :data="rows"
    :columns="columns"
    :pager="false"
    row-key="id"
    row-selection
    @selection-change="handleSelectionChange"
  />
</template>
```

## 使用说明

- 选择列可以写成 `{ type: 'selection' }`，同时打开表格 `row-selection`。
- `getSelectionRows()` 返回已选行的浅拷贝。`clearSelection()` 清空选择。
- 需要禁用某些行时，给表格或选择列传入 `selectable(row, index)`。
- 受控选择使用 `checkedRowKeys` 和 `update:checkedRowKeys`。

下一步：[单元格编辑与校验](/docs/guide-edit)。
