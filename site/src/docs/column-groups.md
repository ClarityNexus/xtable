# 多级表头

在列配置里写 `children`，即可组成多级表头。子列会继承父级的固定配置。

完整字段见[列配置](/docs/api/columns)。

## 两级表头

父列只负责分组标题，叶子列对应真实字段。

```:::demo vue
<script setup>
import { XTable } from '@claritynexus/xtable';

const rows = [
  {
    id: 1,
    orderNo: 'SO-260114',
    name: '伺服电机 750W',
    dept: '装配一线',
    owner: '陈晓雯',
    planQty: 120,
    actualQty: 114,
    planAmount: 128000,
    actualAmount: 121600,
  },
  {
    id: 2,
    orderNo: 'SO-260118',
    name: '行星减速机',
    dept: '检测工位',
    owner: '林海',
    planQty: 80,
    actualQty: 80,
    planAmount: 96000,
    actualAmount: 96000,
  },
  {
    id: 3,
    orderNo: 'SO-260121',
    name: '工业触摸屏 10寸',
    dept: '装配一线',
    owner: '周宁',
    planQty: 60,
    actualQty: 52,
    planAmount: 184000,
    actualAmount: 159700,
  },
  {
    id: 4,
    orderNo: 'SO-260125',
    name: '光电传感器',
    dept: '包装线',
    owner: '赵倩',
    planQty: 240,
    actualQty: 240,
    planAmount: 72000,
    actualAmount: 72000,
  },
  {
    id: 5,
    orderNo: 'SO-260129',
    name: '伺服驱动器',
    dept: '装配二线',
    owner: '陈晓雯',
    planQty: 96,
    actualQty: 88,
    planAmount: 124800,
    actualAmount: 114400,
  },
  {
    id: 6,
    orderNo: 'SO-260133',
    name: '直线导轨 800mm',
    dept: '检测工位',
    owner: '林海',
    planQty: 64,
    actualQty: 70,
    planAmount: 25600,
    actualAmount: 28000,
  },
  {
    id: 7,
    orderNo: 'SO-260137',
    name: '气动夹爪',
    dept: '包装线',
    owner: '赵倩',
    planQty: 48,
    actualQty: 48,
    planAmount: 17280,
    actualAmount: 17280,
  },
  {
    id: 8,
    orderNo: 'SO-260141',
    name: 'PLC 控制器',
    dept: '装配二线',
    owner: '周宁',
    planQty: 24,
    actualQty: 21,
    planAmount: 52800,
    actualAmount: 46200,
  },
];

const columns = [
  { prop: 'orderNo', label: '订单号', width: 118, fixed: 'left' },
  { prop: 'name', label: '物料', minWidth: 150, fixed: 'left' },
  { prop: 'dept', label: '产线', width: 110 },
  { prop: 'owner', label: '负责人', width: 96 },
  {
    label: '产量',
    children: [
      { prop: 'planQty', label: '计划', width: 90 },
      { prop: 'actualQty', label: '实际', width: 90 },
    ],
  },
  {
    label: '产值',
    children: [
      { prop: 'planAmount', label: '计划', width: 100 },
      { prop: 'actualAmount', label: '实际', width: 100 },
    ],
  },
];
</script>

<template>
  <XTable
    :data="rows"
    :columns="columns"
    :pager="false"
    row-key="id"
  />
</template>
```

## 使用说明

- 叶子列需要 `prop` 或 `key`。分组列本身不必绑定字段。
- 父级 `fixed` 会传到子列。
- 列顺序、显隐 API 按叶子列字段工作。
