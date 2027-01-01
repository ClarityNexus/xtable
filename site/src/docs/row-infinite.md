# 触底加载

打开 `infiniteScroll` 后，表体接近底部时派发 `infinite-load`。由应用追加数据，并用 `infiniteDisabled` 停止继续加载。

配置见 [`infiniteScroll`](/docs/api/options#infinitescroll)、事件见 [`infinite-load`](/docs/api/events#infinite-load)。

## 追加下一页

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

/**
 * 按下标生成一条订单示例
 * @param {number} index 从 0 开始的序号
 * @returns {object} 订单行
 */
function makeOrder(index) {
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
}

const rows = ref(Array.from({ length: 16 }, (_, index) => makeOrder(index)));

const columns = [
  { prop: 'orderNo', label: '订单号', width: 118 },
  { prop: 'name', label: '物料', minWidth: 150 },
  { prop: 'dept', label: '产线', width: 110 },
  { prop: 'owner', label: '负责人', width: 96 },
  { prop: 'qty', label: '数量', width: 80 },
  { prop: 'amount', label: '金额', width: 110 },
  { prop: 'status', label: '状态', width: 96 },
];

const disabled = ref(false);

/**
 * 触底后追加下一批订单
 */
function loadMore() {
  if (disabled.value) return;

  const start = rows.value.length;

  const next = Array.from({ length: 8 }, (_, index) =>
    makeOrder(start + index),
  );

  rows.value = [...rows.value, ...next];
  if (rows.value.length >= 40) disabled.value = true;
}
</script>

<template>
  <XTable
    :data="rows"
    :columns="columns"
    :height="320"
    :pager="false"
    row-key="id"
    infinite-scroll
    :infinite-disabled="disabled"
    @infinite-load="loadMore"
  />
</template>
```
