# 列冻结

冻结列在横向滚动时保持可见。初始化时给列设置 `fixed`，运行时可用 `freezeColumns` / `unfreezeColumns`。

完整字段见[列配置](/docs/api/columns)。在线交互见[列配置示例](/demos/columns)。

## 初始化冻结

`fixed: true` 或 `'left'` 固定在左侧，`'right'` 固定在右侧。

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

const rows = Array.from({ length: 8 }, (_, index) => ({
  id: index + 1,
  name: PRODUCTS[index % PRODUCTS.length],
  orderNo: `SO-26${String(114 + index).padStart(4, '0')}`,
  dept: LINES[index % LINES.length],
  spec: SPECS[index % SPECS.length],
  owner: OWNERS[index % OWNERS.length],
  qty: 8 + (index % 16),
  amount: 4200 + index * 860,
  status: STATUSES[index % STATUSES.length],
}));

const columns = [
  { prop: 'orderNo', label: '订单号', width: 118, fixed: 'left' },
  { prop: 'name', label: '物料', width: 140, fixed: 'left' },
  { prop: 'dept', label: '产线', width: 120 },
  { prop: 'spec', label: '规格', width: 140 },
  { prop: 'owner', label: '负责人', width: 96 },
  { prop: 'status', label: '状态', width: 96 },
  { prop: 'amount', label: '金额', width: 120, fixed: 'right' },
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

## 运行时冻结

`freezeColumns(field)` 冻结目标列及其之前的数据列。`unfreezeColumns()` 取消数据列左固定。

```:::demo vue
<script setup>
import { ref } from 'vue';
import { useUI } from '@claritynexus/shared';
import { XTable } from '@claritynexus/xtable';

const { Button } = useUI();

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

const tableRef = ref(null);

const rows = Array.from({ length: 8 }, (_, index) => ({
  id: index + 1,
  name: PRODUCTS[index % PRODUCTS.length],
  orderNo: `SO-26${String(114 + index).padStart(4, '0')}`,
  dept: LINES[index % LINES.length],
  spec: SPECS[index % SPECS.length],
  owner: OWNERS[index % OWNERS.length],
  qty: 8 + (index % 16),
  amount: 4200 + index * 860,
  status: STATUSES[index % STATUSES.length],
}));

const columns = [
  { prop: 'orderNo', label: '订单号', width: 118 },
  { prop: 'name', label: '物料', width: 140 },
  { prop: 'dept', label: '产线', width: 120 },
  { prop: 'spec', label: '规格', width: 140 },
  { prop: 'owner', label: '负责人', width: 96 },
  { prop: 'status', label: '状态', width: 96 },
  { prop: 'amount', label: '金额', width: 120 },
];
</script>

<template>
  <p>
    <Button @click="tableRef.freezeColumns('dept')">冻结到产线</Button>
    <Button @click="tableRef.unfreezeColumns()">取消列冻结</Button>
  </p>
  <XTable
    ref="tableRef"
    :data="rows"
    :columns="columns"
    :pager="false"
    row-key="id"
  />
</template>
```

## 使用说明

- 冻结列不参与横向虚拟滚动的普通列窗口。
- 右键菜单也可以冻结或取消冻结，见[右键菜单](/docs/menu-context)。
