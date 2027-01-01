# 透视分析

本页给出可运行示例。完整参数见[透视分析 API](/docs/api/pivot)，包说明见[透视分析](/docs/pivot)。

## 示例

传入原始明细和 `pivot` 配置。下面关闭配置面板，直接展示汇总结果。

```:::demo vue
<script setup>
import { ref } from 'vue';
import { XTable } from '@claritynexus/xtable';

const rows = [
  {
    id: 1,
    customer: '苏州精机',
    region: '华东',
    quarter: 'Q1',
    product: '伺服电机 750W',
    amount: 128000,
  },
  {
    id: 2,
    customer: '苏州精机',
    region: '华东',
    quarter: 'Q2',
    product: '伺服驱动器',
    amount: 156000,
  },
  {
    id: 3,
    customer: '宁波锐控',
    region: '华东',
    quarter: 'Q1',
    product: 'PLC 控制器',
    amount: 98000,
  },
  {
    id: 4,
    customer: '深圳华创',
    region: '华南',
    quarter: 'Q1',
    product: '工业触摸屏 10寸',
    amount: 184000,
  },
  {
    id: 5,
    customer: '深圳华创',
    region: '华南',
    quarter: 'Q2',
    product: '工业触摸屏 10寸',
    amount: 162000,
  },
  {
    id: 6,
    customer: '东莞联科',
    region: '华南',
    quarter: 'Q1',
    product: '光电传感器',
    amount: 72000,
  },
  {
    id: 7,
    customer: '武汉光谷机电',
    region: '华中',
    quarter: 'Q1',
    product: '直线导轨 800mm',
    amount: 64000,
  },
  {
    id: 8,
    customer: '武汉光谷机电',
    region: '华中',
    quarter: 'Q2',
    product: '行星减速机',
    amount: 96000,
  },
  {
    id: 9,
    customer: '成都智造',
    region: '西南',
    quarter: 'Q2',
    product: '气动夹爪',
    amount: 86400,
  },
  {
    id: 10,
    customer: '天津港机',
    region: '华北',
    quarter: 'Q1',
    product: '伺服电机 750W',
    amount: 112000,
  },
  {
    id: 11,
    customer: '宁波锐控',
    region: '华东',
    quarter: 'Q2',
    product: '光电传感器',
    amount: 54000,
  },
  {
    id: 12,
    customer: '东莞联科',
    region: '华南',
    quarter: 'Q2',
    product: '直线导轨 800mm',
    amount: 76800,
  },
  {
    id: 13,
    customer: '天津港机',
    region: '华北',
    quarter: 'Q2',
    product: '伺服驱动器',
    amount: 93600,
  },
  {
    id: 14,
    customer: '成都智造',
    region: '西南',
    quarter: 'Q1',
    product: 'PLC 控制器',
    amount: 79200,
  },
];

const columns = [
  { prop: 'customer', label: '客户', minWidth: 140 },
  { prop: 'region', label: '大区', width: 90 },
  { prop: 'quarter', label: '季度', width: 80 },
  { prop: 'product', label: '物料', minWidth: 140 },
  { prop: 'amount', label: '销售额', width: 110 },
];

const pivot = ref({
  rows: ['region'],
  columns: ['quarter'],
  values: [{ id: 'sales', field: 'amount', aggregate: 'sum', label: '销售额' }],
  totals: true,
});
</script>

<template>
  <XTable
    v-model:pivot="pivot"
    :data="rows"
    :columns="columns"
    :pivot-panel="false"
    :pager="false"
    row-key="id"
  />
</template>
```

## 打开配置面板

把 `pivotPanel` 设为默认值即可在表格上方调整行、列和指标。

```:::demo vue
<script setup>
import { ref } from 'vue';
import { XTable } from '@claritynexus/xtable';

const rows = [
  {
    id: 1,
    customer: '苏州精机',
    region: '华东',
    quarter: 'Q1',
    product: '伺服电机 750W',
    amount: 128000,
  },
  {
    id: 2,
    customer: '苏州精机',
    region: '华东',
    quarter: 'Q2',
    product: '伺服驱动器',
    amount: 156000,
  },
  {
    id: 3,
    customer: '宁波锐控',
    region: '华东',
    quarter: 'Q1',
    product: 'PLC 控制器',
    amount: 98000,
  },
  {
    id: 4,
    customer: '深圳华创',
    region: '华南',
    quarter: 'Q1',
    product: '工业触摸屏 10寸',
    amount: 184000,
  },
  {
    id: 5,
    customer: '深圳华创',
    region: '华南',
    quarter: 'Q2',
    product: '工业触摸屏 10寸',
    amount: 162000,
  },
  {
    id: 6,
    customer: '东莞联科',
    region: '华南',
    quarter: 'Q1',
    product: '光电传感器',
    amount: 72000,
  },
  {
    id: 7,
    customer: '武汉光谷机电',
    region: '华中',
    quarter: 'Q1',
    product: '直线导轨 800mm',
    amount: 64000,
  },
  {
    id: 8,
    customer: '武汉光谷机电',
    region: '华中',
    quarter: 'Q2',
    product: '行星减速机',
    amount: 96000,
  },
  {
    id: 9,
    customer: '成都智造',
    region: '西南',
    quarter: 'Q2',
    product: '气动夹爪',
    amount: 86400,
  },
  {
    id: 10,
    customer: '天津港机',
    region: '华北',
    quarter: 'Q1',
    product: '伺服电机 750W',
    amount: 112000,
  },
  {
    id: 11,
    customer: '宁波锐控',
    region: '华东',
    quarter: 'Q2',
    product: '光电传感器',
    amount: 54000,
  },
  {
    id: 12,
    customer: '东莞联科',
    region: '华南',
    quarter: 'Q2',
    product: '直线导轨 800mm',
    amount: 76800,
  },
  {
    id: 13,
    customer: '天津港机',
    region: '华北',
    quarter: 'Q2',
    product: '伺服驱动器',
    amount: 93600,
  },
  {
    id: 14,
    customer: '成都智造',
    region: '西南',
    quarter: 'Q1',
    product: 'PLC 控制器',
    amount: 79200,
  },
];

const columns = [
  { prop: 'customer', label: '客户', minWidth: 140 },
  { prop: 'region', label: '大区', width: 90 },
  { prop: 'quarter', label: '季度', width: 80 },
  { prop: 'product', label: '物料', minWidth: 140 },
  { prop: 'amount', label: '销售额', width: 110 },
];

const pivot = ref({
  rows: ['region'],
  columns: ['quarter'],
  values: [{ id: 'sales', field: 'amount', aggregate: 'sum', label: '销售额' }],
  totals: true,
});
</script>

<template>
  <XTable
    v-model:pivot="pivot"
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
