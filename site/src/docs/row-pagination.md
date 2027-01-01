# 分页

`pager` 默认为 `true`。本地模式会对当前数据切片；远程模式展示你传入的当前页。

完整配置见[配置项](/docs/api/options)。远程用法见[远程分页](/docs/server-remote)。

## 本地分页

```:::demo vue
<script setup>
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

const rows = Array.from({ length: 36 }, (_, index) => {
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
});

const columns = [
  { prop: 'orderNo', label: '订单号', width: 118 },
  { prop: 'name', label: '物料', minWidth: 150 },
  { prop: 'dept', label: '产线', width: 110 },
  { prop: 'owner', label: '负责人', width: 96 },
  { prop: 'qty', label: '数量', width: 80 },
  { prop: 'amount', label: '金额', width: 110 },
  { prop: 'status', label: '状态', width: 96 },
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

- 关掉分页时写 `:pager="false"`。
- `pageNo`、`pageSize`、`pageSizes` 控制页码和每页条数。
- 即使关闭分页，应用入口仍需注册 UI 适配器。
