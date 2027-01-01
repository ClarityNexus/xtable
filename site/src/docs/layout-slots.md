# 插槽与布局

表格提供 `header`、`footer`、`empty`、`loading`、`pagination`、`append` 插槽。条目见[插槽](/docs/api/slots)。

## 自定义空状态与加载

```:::demo vue
<script setup>
import { ref } from 'vue';
import { useUI } from '@claritynexus/shared';
import { XTable } from '@claritynexus/xtable';

const { Button } = useUI();

const loading = ref(false);

const rows = ref([]);

const columns = [
  { prop: 'orderNo', label: '订单号', width: 118 },
  { prop: 'name', label: '物料', minWidth: 150 },
  { prop: 'dept', label: '产线', width: 110 },
  { prop: 'status', label: '状态', width: 96 },
  { prop: 'owner', label: '负责人', width: 96 },
  { prop: 'qty', label: '数量', width: 80 },
  { prop: 'amount', label: '金额', width: 110 },
];

/**
 * 模拟加载并填入示例行
 */
function fill() {
  loading.value = true;
  setTimeout(() => {
    rows.value = [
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
    ];
    loading.value = false;
  }, 400);
}
</script>

<template>
  <p>
    <Button @click="fill">加载数据</Button>
    <Button @click="rows = []">清空</Button>
  </p>
  <XTable
    :data="rows"
    :columns="columns"
    :pager="false"
    :loading="loading"
    row-key="id"
  >
    <template #empty>暂无订单，点击上方按钮加载。</template>
    <template #loading>正在读取订单列表…</template>
  </XTable>
</template>
```

## 页头与页脚

```:::demo vue
<script setup>
import { XTable } from '@claritynexus/xtable';

const rows = [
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
];

const columns = [
  { prop: 'orderNo', label: '订单号', width: 118 },
  { prop: 'name', label: '物料', minWidth: 150 },
  { prop: 'dept', label: '产线', width: 110 },
  { prop: 'status', label: '状态', width: 96 },
  { prop: 'owner', label: '负责人', width: 96 },
  { prop: 'qty', label: '数量', width: 80 },
  { prop: 'amount', label: '金额', width: 110 },
];
</script>

<template>
  <XTable
    :data="rows"
    :columns="columns"
    :pager="false"
    row-key="id"
  >
    <template #header>本周销售订单</template>
    <template #footer>共 {{ rows.length }} 笔订单</template>
  </XTable>
</template>
```
