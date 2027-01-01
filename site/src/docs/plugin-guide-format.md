# 条件格式

本页给出可运行示例。完整参数见[条件格式 API](/docs/api/format)，包说明见[条件格式](/docs/format)。

## 示例

表级 `cellRules` 按字段匹配后合并样式。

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
    sales: 114,
    growth: 8,
  },
  {
    id: 2,
    orderNo: 'SO-260118',
    name: '行星减速机',
    dept: '检测工位',
    owner: '林海',
    sales: 80,
    growth: -4,
  },
  {
    id: 3,
    orderNo: 'SO-260121',
    name: '工业触摸屏 10寸',
    dept: '装配一线',
    owner: '周宁',
    sales: 52,
    growth: -12,
  },
  {
    id: 4,
    orderNo: 'SO-260125',
    name: '光电传感器',
    dept: '包装线',
    owner: '赵倩',
    sales: 240,
    growth: 18,
  },
  {
    id: 5,
    orderNo: 'SO-260129',
    name: '伺服驱动器',
    dept: '装配二线',
    owner: '陈晓雯',
    sales: 88,
    growth: 3,
  },
  {
    id: 6,
    orderNo: 'SO-260133',
    name: '直线导轨 800mm',
    dept: '检测工位',
    owner: '林海',
    sales: 70,
    growth: 9,
  },
  {
    id: 7,
    orderNo: 'SO-260137',
    name: '气动夹爪',
    dept: '包装线',
    owner: '赵倩',
    sales: 48,
    growth: -2,
  },
  {
    id: 8,
    orderNo: 'SO-260141',
    name: 'PLC 控制器',
    dept: '装配二线',
    owner: '周宁',
    sales: 21,
    growth: -6,
  },
];

const columns = [
  { prop: 'orderNo', label: '订单号', width: 118 },
  { prop: 'name', label: '物料', minWidth: 150 },
  { prop: 'dept', label: '产线', width: 110 },
  { prop: 'owner', label: '负责人', width: 96 },
  { prop: 'sales', label: '本周产量', width: 160 },
  { prop: 'growth', label: '环比', width: 96 },
];

const cellRules = [
  { field: 'sales', type: 'dataBar', color: '#93c5fd' },
  { field: 'growth', op: '<', value: 0, style: { color: '#dc2626' } },
];
</script>

<template>
  <XTable
    :data="rows"
    :columns="columns"
    :cell-rules="cellRules"
    :pager="false"
    row-key="id"
  />
</template>
```

## 色阶

`colorScale` 按当前列数值映射颜色。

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
    sales: 114,
  },
  {
    id: 2,
    orderNo: 'SO-260118',
    name: '行星减速机',
    dept: '检测工位',
    owner: '林海',
    sales: 80,
  },
  {
    id: 3,
    orderNo: 'SO-260121',
    name: '工业触摸屏 10寸',
    dept: '装配一线',
    owner: '周宁',
    sales: 52,
  },
  {
    id: 4,
    orderNo: 'SO-260125',
    name: '光电传感器',
    dept: '包装线',
    owner: '赵倩',
    sales: 240,
  },
  {
    id: 5,
    orderNo: 'SO-260129',
    name: '伺服驱动器',
    dept: '装配二线',
    owner: '陈晓雯',
    sales: 88,
  },
  {
    id: 6,
    orderNo: 'SO-260133',
    name: '直线导轨 800mm',
    dept: '检测工位',
    owner: '林海',
    sales: 70,
  },
  {
    id: 7,
    orderNo: 'SO-260137',
    name: '气动夹爪',
    dept: '包装线',
    owner: '赵倩',
    sales: 48,
  },
  {
    id: 8,
    orderNo: 'SO-260141',
    name: 'PLC 控制器',
    dept: '装配二线',
    owner: '周宁',
    sales: 21,
  },
];

const columns = [
  { prop: 'orderNo', label: '订单号', width: 118 },
  { prop: 'name', label: '物料', minWidth: 150 },
  { prop: 'dept', label: '产线', width: 110 },
  { prop: 'owner', label: '负责人', width: 96 },
  { prop: 'sales', label: '本周产量', width: 160 },
];

const cellRules = [
  {
    field: 'sales',
    type: 'colorScale',
    minColor: '#dbeafe',
    maxColor: '#1d4ed8',
  },
];
</script>

<template>
  <XTable
    :data="rows"
    :columns="columns"
    :cell-rules="cellRules"
    :pager="false"
    row-key="id"
  />
</template>
```

## 使用说明

- 插件适用 CXCPL，注册方式见[注册插件](/docs/guide-plugins)。
- 未检出私有包时，文档站示例无法启用对应能力。
