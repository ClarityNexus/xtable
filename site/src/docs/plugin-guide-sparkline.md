# 迷你图

本页给出可运行示例。完整参数见[迷你图 API](/docs/api/sparkline)，包说明见[迷你图](/docs/sparkline)。

## 示例

列上配置 `sparkline`，单元格字段需要是数组。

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
    trend: [18, 22, 20, 26, 28, 31, 29],
  },
  {
    id: 2,
    orderNo: 'SO-260118',
    name: '行星减速机',
    dept: '检测工位',
    owner: '林海',
    trend: [12, 11, 14, 13, 15, 16, 14],
  },
  {
    id: 3,
    orderNo: 'SO-260121',
    name: '工业触摸屏 10寸',
    dept: '装配一线',
    owner: '周宁',
    trend: [9, 8, 10, 7, 6, 8, 7],
  },
  {
    id: 4,
    orderNo: 'SO-260125',
    name: '光电传感器',
    dept: '包装线',
    owner: '赵倩',
    trend: [30, 32, 28, 34, 36, 38, 40],
  },
  {
    id: 5,
    orderNo: 'SO-260129',
    name: '伺服驱动器',
    dept: '装配二线',
    owner: '陈晓雯',
    trend: [16, 18, 17, 19, 21, 20, 22],
  },
  {
    id: 6,
    orderNo: 'SO-260133',
    name: '直线导轨 800mm',
    dept: '检测工位',
    owner: '林海',
    trend: [10, 12, 11, 13, 12, 14, 15],
  },
  {
    id: 7,
    orderNo: 'SO-260137',
    name: '气动夹爪',
    dept: '包装线',
    owner: '赵倩',
    trend: [8, 7, 9, 8, 10, 9, 11],
  },
  {
    id: 8,
    orderNo: 'SO-260141',
    name: 'PLC 控制器',
    dept: '装配二线',
    owner: '周宁',
    trend: [4, 5, 4, 6, 5, 4, 5],
  },
];

const columns = [
  { prop: 'orderNo', label: '订单号', width: 118 },
  { prop: 'name', label: '物料', minWidth: 150 },
  { prop: 'dept', label: '产线', width: 110 },
  { prop: 'owner', label: '负责人', width: 96 },
  {
    prop: 'trend',
    label: '近 7 日产量',
    width: 220,
    sparkline: { variant: 'area', height: 28, domain: [0, 42] },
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

## 柱状迷你图

`variant: 'bar'` 用纵向柱显示同一组数组。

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
    trend: [18, 22, 20, 26, 28, 31, 29],
  },
  {
    id: 2,
    orderNo: 'SO-260118',
    name: '行星减速机',
    dept: '检测工位',
    owner: '林海',
    trend: [12, 11, 14, 13, 15, 16, 14],
  },
  {
    id: 3,
    orderNo: 'SO-260121',
    name: '工业触摸屏 10寸',
    dept: '装配一线',
    owner: '周宁',
    trend: [9, 8, 10, 7, 6, 8, 7],
  },
  {
    id: 4,
    orderNo: 'SO-260125',
    name: '光电传感器',
    dept: '包装线',
    owner: '赵倩',
    trend: [30, 32, 28, 34, 36, 38, 40],
  },
  {
    id: 5,
    orderNo: 'SO-260129',
    name: '伺服驱动器',
    dept: '装配二线',
    owner: '陈晓雯',
    trend: [16, 18, 17, 19, 21, 20, 22],
  },
  {
    id: 6,
    orderNo: 'SO-260133',
    name: '直线导轨 800mm',
    dept: '检测工位',
    owner: '林海',
    trend: [10, 12, 11, 13, 12, 14, 15],
  },
  {
    id: 7,
    orderNo: 'SO-260137',
    name: '气动夹爪',
    dept: '包装线',
    owner: '赵倩',
    trend: [8, 7, 9, 8, 10, 9, 11],
  },
  {
    id: 8,
    orderNo: 'SO-260141',
    name: 'PLC 控制器',
    dept: '装配二线',
    owner: '周宁',
    trend: [4, 5, 4, 6, 5, 4, 5],
  },
];

const columns = [
  { prop: 'orderNo', label: '订单号', width: 118 },
  { prop: 'name', label: '物料', minWidth: 150 },
  { prop: 'dept', label: '产线', width: 110 },
  { prop: 'owner', label: '负责人', width: 96 },
  {
    prop: 'trend',
    label: '近 7 日产量',
    width: 220,
    sparkline: { variant: 'bar', height: 28, domain: [0, 42] },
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

- 插件适用 CXCPL，注册方式见[注册插件](/docs/guide-plugins)。
- 未检出私有包时，文档站示例无法启用对应能力。
