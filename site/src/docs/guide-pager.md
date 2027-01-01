# 分页、排序与筛选

默认会显示分页。给列打开 `sortable`，并提供 `filterOptions` 或 `filterMethod`，即可在本地完成排序和筛选。

完整配置见[配置项](/docs/api/options)。在线交互见[排序筛选示例](/demos/sort)。

## 本地分页、排序和筛选

```:::demo vue
<script setup>
import { ref } from 'vue';
import { XTable } from '@claritynexus/xtable';

const PRODUCTS = [
  '伺服电机 750W',
  '行星减速机',
  '工业触摸屏 10寸',
  '光电传感器',
  '伺服驱动器',
  '直线导轨 800mm',
  '气动夹爪',
  'PLC 控制器',
];

const SKUS = [
  'MTR-750A',
  'GBX-040',
  'HMI-10',
  'SEN-P12',
  'DRV-750',
  'RAIL-800',
  'GRP-32',
  'PLC-1214',
];

const LINES = ['装配一线', '装配二线', '检测工位', '包装线'];

const OWNERS = ['陈晓雯', '林海', '周宁', '赵倩'];

const STATUSES = ['进行中', '已完成', '待发货'];

const rows = ref(
  Array.from({ length: 36 }, (_, index) => {
    const slot = index % PRODUCTS.length;

    return {
      id: index + 1,
      orderNo: `SO-26${String(114 + index).padStart(4, '0')}`,
      name: PRODUCTS[slot],
      sku: SKUS[slot],
      dept: LINES[index % LINES.length],
      owner: OWNERS[index % OWNERS.length],
      qty: 8 + (index % 16),
      amount: 4200 + ((index * 137) % 16800),
      status: STATUSES[index % STATUSES.length],
    };
  }),
);

const columns = [
  { prop: 'orderNo', label: '订单号', width: 118, sortable: true },
  { prop: 'name', label: '物料', minWidth: 150, sortable: true },
  { prop: 'dept', label: '产线', width: 110 },
  { prop: 'owner', label: '负责人', width: 96 },
  {
    prop: 'status',
    label: '状态',
    width: 110,
    sortable: true,
    filterOptions: [
      { label: '进行中', value: '进行中' },
      { label: '已完成', value: '已完成' },
      { label: '待发货', value: '待发货' },
    ],
  },
  { prop: 'amount', label: '金额', width: 110, sortable: true },
];
</script>

<template>
  <XTable
    :data="rows"
    :columns="columns"
    :page-size="10"
    row-key="id"
  />
</template>
```

## 使用说明

- `pager` 默认为 `true`。需要关掉分页时显式写 `:pager="false"`。
- 本地点击表头即可排序；`sortable: true` 的列会使用内置比较。
- `filterOptions` 适合枚举值。自定义规则用 `filterMethod(value, row, column)`。
- 数据量很大时，排序筛选会在超过 `workerThreshold` 后走 Worker。

服务端分页见[远程分页](/docs/guide-remote)。
