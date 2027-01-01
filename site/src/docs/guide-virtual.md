# 虚拟滚动

数据行很多时，打开虚拟滚动，并给表格有效高度。纵向虚拟滚动只渲染视窗附近的行。

完整配置见[配置项](/docs/api/options)。在线交互见[虚拟滚动示例](/demos/virtual)。

## 开启虚拟滚动

```:::demo vue
<script setup>
import { shallowRef } from 'vue';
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

const SPECS = [
  '750W / 3000rpm',
  '减速比 40',
  '10.1 寸电容屏',
  'PNP / 12-24V',
  '750W 三相',
  '800mm / HGH20',
  '行程 32mm',
  '14DI / 10DO',
];

const LINES = ['装配一线', '装配二线', '检测工位', '包装线'];

const OWNERS = ['陈晓雯', '林海', '周宁', '赵倩'];

const STATUSES = ['进行中', '已完成', '待发货'];

const rows = shallowRef(
  Array.from({ length: 2000 }, (_, index) => ({
    id: index + 1,
    orderNo: `SO-26${String(114 + index).padStart(4, '0')}`,
    name: PRODUCTS[index % PRODUCTS.length],
    dept: LINES[index % LINES.length],
    owner: OWNERS[index % OWNERS.length],
    spec: SPECS[index % SPECS.length],
    qty: 20 + (index % 80),
    amount: 4200 + ((index * 137) % 16800),
    status: STATUSES[index % STATUSES.length],
  })),
);

const columns = [
  { prop: 'orderNo', label: '订单号', width: 118 },
  { prop: 'name', label: '物料', minWidth: 150 },
  { prop: 'dept', label: '产线', width: 110 },
  { prop: 'owner', label: '负责人', width: 96 },
  { prop: 'spec', label: '规格', width: 110 },
  { prop: 'qty', label: '数量', width: 80 },
  { prop: 'amount', label: '金额', width: 110 },
  { prop: 'status', label: '状态', width: 96 },
];
</script>

<template>
  <XTable
    :data="rows"
    :columns="columns"
    :height="420"
    :pager="false"
    row-key="id"
    virtualized
  />
</template>
```

## 使用说明

- `virtualized` 同时打开横向和纵向虚拟滚动。也可以分别使用 `virtualScrollX`、`virtualScrollY`。
- 纵向虚拟滚动需要 `height`、`maxHeight` 或 `flexHeight` 之一形成滚动容器。
- 大数据量用 `shallowRef` 持有行数组，避免对整表做深层响应式代理。
- 需要跳到某一行时调用 `scrollToRow`。该方法定位当前页，不会自动跨页。

下一步：[远程分页](/docs/guide-remote)。
