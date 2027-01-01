# 合并单元格

`spanMethod({ row, column, rowIndex, columnIndex })` 返回 `{ rowspan, colspan }` 或二元数组。列上也可以写 `rowSpan` / `colSpan`。

完整说明见[配置项](/docs/api/options)。在线交互见[合计与合并示例](/demos/display)。

## 按规则合并

```:::demo vue
<script setup>
import { XTable } from '@claritynexus/xtable';

const rows = [
  {
    id: 1,
    dept: '装配一线',
    orderNo: 'SO-260114',
    name: '伺服电机 750W',
    owner: '陈晓雯',
    qty: 12,
    amount: 12800,
    status: '进行中',
  },
  {
    id: 2,
    dept: '装配一线',
    orderNo: 'SO-260121',
    name: '工业触摸屏 10寸',
    owner: '周宁',
    qty: 20,
    amount: 18400,
    status: '进行中',
  },
  {
    id: 3,
    dept: '检测工位',
    orderNo: 'SO-260118',
    name: '行星减速机',
    owner: '林海',
    qty: 8,
    amount: 9600,
    status: '已完成',
  },
  {
    id: 4,
    dept: '检测工位',
    orderNo: 'SO-260133',
    name: '直线导轨 800mm',
    owner: '林海',
    qty: 16,
    amount: 6400,
    status: '进行中',
  },
  {
    id: 5,
    dept: '包装线',
    orderNo: 'SO-260125',
    name: '光电传感器',
    owner: '赵倩',
    qty: 60,
    amount: 7200,
    status: '已完成',
  },
  {
    id: 6,
    dept: '包装线',
    orderNo: 'SO-260137',
    name: '气动夹爪',
    owner: '赵倩',
    qty: 24,
    amount: 8640,
    status: '待发货',
  },
  {
    id: 7,
    dept: '装配二线',
    orderNo: 'SO-260129',
    name: '伺服驱动器',
    owner: '陈晓雯',
    qty: 12,
    amount: 15600,
    status: '待发货',
  },
  {
    id: 8,
    dept: '装配二线',
    orderNo: 'SO-260141',
    name: 'PLC 控制器',
    owner: '周宁',
    qty: 6,
    amount: 13200,
    status: '已完成',
  },
];

const columns = [
  { prop: 'dept', label: '产线', width: 110 },
  { prop: 'orderNo', label: '订单号', width: 118 },
  { prop: 'name', label: '物料', minWidth: 150 },
  { prop: 'status', label: '状态', width: 96 },
  { prop: 'owner', label: '负责人', width: 96 },
  { prop: 'qty', label: '数量', width: 80 },
  { prop: 'amount', label: '金额', width: 110 },
];

/**
 * 按产线合并相邻两行
 * @param {{ row: object, column: object, rowIndex: number }} payload 合并上下文
 * @param {object} payload.row 当前行
 * @param {object} payload.column 当前列
 * @param {number} payload.rowIndex 行索引
 * @returns {{ rowspan: number, colspan: number }} 合并跨度
 */
function spanMethod({ row, column, rowIndex }) {
  if (column.prop !== 'dept') return { rowspan: 1, colspan: 1 };

  if (rowIndex % 2 === 0 && rows[rowIndex + 1]?.dept === row.dept)
    return { rowspan: 2, colspan: 1 };

  if (rowIndex % 2 === 1 && rows[rowIndex - 1]?.dept === row.dept)
    return { rowspan: 0, colspan: 0 };

  return { rowspan: 1, colspan: 1 };
}
</script>

<template>
  <XTable
    :data="rows"
    :columns="columns"
    :pager="false"
    row-key="id"
    :span-method="spanMethod"
  />
</template>
```

## 使用说明

- 合并回调应是无副作用的确定性规则。
- `columnIndex` 使用完整叶子列索引。
- 合并单元格支持双向虚拟滚动，滚动时只渲染视窗片段。
