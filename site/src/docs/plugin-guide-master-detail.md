# 主从表格

本页给出可运行示例。完整参数见[主从表格 API](/docs/api/master-detail)，包说明见[主从表格](/docs/master-detail)。

## 示例

主表需要 `type: 'expand'` 列和稳定 `rowKey`。

```:::demo vue
<script setup>
import { XTable } from '@claritynexus/xtable';

const rows = [
  {
    id: 1,
    customer: '苏州精机',
    city: '苏州',
    owner: '陈晓雯',
    orders: [
      {
        id: 101,
        orderNo: 'SO-260114',
        name: '伺服电机 750W',
        qty: 12,
        amount: 12800,
        status: '进行中',
      },
      {
        id: 102,
        orderNo: 'SO-260129',
        name: '伺服驱动器',
        qty: 12,
        amount: 15600,
        status: '待发货',
      },
    ],
  },
  {
    id: 2,
    customer: '深圳华创',
    city: '深圳',
    owner: '周宁',
    orders: [
      {
        id: 201,
        orderNo: 'SO-260121',
        name: '工业触摸屏 10寸',
        qty: 20,
        amount: 18400,
        status: '进行中',
      },
      {
        id: 202,
        orderNo: 'SO-260141',
        name: 'PLC 控制器',
        qty: 6,
        amount: 13200,
        status: '已完成',
      },
    ],
  },
  {
    id: 3,
    customer: '武汉光谷机电',
    city: '武汉',
    owner: '林海',
    orders: [
      {
        id: 301,
        orderNo: 'SO-260118',
        name: '行星减速机',
        qty: 8,
        amount: 9600,
        status: '已完成',
      },
      {
        id: 302,
        orderNo: 'SO-260133',
        name: '直线导轨 800mm',
        qty: 16,
        amount: 6400,
        status: '进行中',
      },
    ],
  },
  {
    id: 4,
    customer: '东莞联科',
    city: '东莞',
    owner: '赵倩',
    orders: [
      {
        id: 401,
        orderNo: 'SO-260125',
        name: '光电传感器',
        qty: 60,
        amount: 7200,
        status: '已完成',
      },
      {
        id: 402,
        orderNo: 'SO-260137',
        name: '气动夹爪',
        qty: 24,
        amount: 8640,
        status: '待发货',
      },
    ],
  },
];

const columns = [
  { type: 'expand', width: 48 },
  { prop: 'customer', label: '客户', minWidth: 140 },
  { prop: 'city', label: '城市', width: 90 },
  { prop: 'owner', label: '跟进人', width: 96 },
];

const masterDetail = {
  detailColumns: [
    { prop: 'orderNo', label: '订单号', width: 118 },
    { prop: 'name', label: '物料', minWidth: 140 },
    { prop: 'qty', label: '数量', width: 80 },
    { prop: 'amount', label: '金额', width: 110 },
    { prop: 'status', label: '状态', width: 96 },
  ],
  detailFetcher: async (masterRow) => masterRow.orders,
};
</script>

<template>
  <XTable
    :data="rows"
    :columns="columns"
    :master-detail="masterDetail"
    :pager="false"
    row-key="id"
  />
</template>
```

## 程序化展开

`expandDetailRow` 可从按钮打开指定主行的详情。

```:::demo vue
<script setup>
import { ref } from 'vue';
import { useUI } from '@claritynexus/shared';
import { XTable } from '@claritynexus/xtable';

const { Button } = useUI();

const tableRef = ref(null);

const rows = [
  {
    id: 1,
    customer: '苏州精机',
    city: '苏州',
    owner: '陈晓雯',
    orders: [
      {
        id: 101,
        orderNo: 'SO-260114',
        name: '伺服电机 750W',
        qty: 12,
        amount: 12800,
        status: '进行中',
      },
      {
        id: 102,
        orderNo: 'SO-260129',
        name: '伺服驱动器',
        qty: 12,
        amount: 15600,
        status: '待发货',
      },
    ],
  },
  {
    id: 2,
    customer: '深圳华创',
    city: '深圳',
    owner: '周宁',
    orders: [
      {
        id: 201,
        orderNo: 'SO-260121',
        name: '工业触摸屏 10寸',
        qty: 20,
        amount: 18400,
        status: '进行中',
      },
      {
        id: 202,
        orderNo: 'SO-260141',
        name: 'PLC 控制器',
        qty: 6,
        amount: 13200,
        status: '已完成',
      },
    ],
  },
  {
    id: 3,
    customer: '武汉光谷机电',
    city: '武汉',
    owner: '林海',
    orders: [
      {
        id: 301,
        orderNo: 'SO-260118',
        name: '行星减速机',
        qty: 8,
        amount: 9600,
        status: '已完成',
      },
      {
        id: 302,
        orderNo: 'SO-260133',
        name: '直线导轨 800mm',
        qty: 16,
        amount: 6400,
        status: '进行中',
      },
    ],
  },
  {
    id: 4,
    customer: '东莞联科',
    city: '东莞',
    owner: '赵倩',
    orders: [
      {
        id: 401,
        orderNo: 'SO-260125',
        name: '光电传感器',
        qty: 60,
        amount: 7200,
        status: '已完成',
      },
      {
        id: 402,
        orderNo: 'SO-260137',
        name: '气动夹爪',
        qty: 24,
        amount: 8640,
        status: '待发货',
      },
    ],
  },
];

const columns = [
  { type: 'expand', width: 48 },
  { prop: 'customer', label: '客户', minWidth: 140 },
  { prop: 'city', label: '城市', width: 90 },
  { prop: 'owner', label: '跟进人', width: 96 },
];

const masterDetail = {
  detailColumns: [
    { prop: 'orderNo', label: '订单号', width: 118 },
    { prop: 'name', label: '物料', minWidth: 140 },
    { prop: 'qty', label: '数量', width: 80 },
    { prop: 'amount', label: '金额', width: 110 },
    { prop: 'status', label: '状态', width: 96 },
  ],
  detailFetcher: async (masterRow) => masterRow.orders,
};
</script>

<template>
  <p><Button @click="tableRef.expandDetailRow(rows[0])">展开第一行</Button></p>
  <XTable
    ref="tableRef"
    :data="rows"
    :columns="columns"
    :master-detail="masterDetail"
    :pager="false"
    row-key="id"
  />
</template>
```

## 使用说明

- 插件适用 CXCPL，注册方式见[注册插件](/docs/guide-plugins)。
- 未检出私有包时，文档站示例无法启用对应能力。
