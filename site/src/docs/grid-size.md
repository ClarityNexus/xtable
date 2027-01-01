# 表格尺寸

纵向虚拟滚动需要有效高度。可以用像素、CSS 高度字符串，或让表格在 flex 布局中吃满父容器。

相关配置见 [`height`](/docs/api/options#height)、[`maxHeight`](/docs/api/options#maxheight)、[`flexHeight`](/docs/api/options#flexheight)。

## 固定高度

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

const LINES = ['装配一线', '装配二线', '检测工位', '包装线'];

const OWNERS = ['陈晓雯', '林海', '周宁', '赵倩'];

const STATUSES = ['进行中', '已完成', '待发货'];

const rows = Array.from({ length: 20 }, (_, index) => ({
  id: index + 1,
  orderNo: `SO-26${String(114 + index).padStart(4, '0')}`,
  name: PRODUCTS[index % PRODUCTS.length],
  dept: LINES[index % LINES.length],
  owner: OWNERS[index % OWNERS.length],
  qty: 8 + (index % 16),
  amount: 4200 + ((index * 137) % 16800),
  status: STATUSES[index % STATUSES.length],
}));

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
    :height="280"
    :pager="false"
    row-key="id"
    virtualized
  />
</template>
```

## 最大高度

数据较少时表格随内容增高，超过 `maxHeight` 后出现滚动条。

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

const LINES = ['装配一线', '装配二线', '检测工位', '包装线'];

const OWNERS = ['陈晓雯', '林海', '周宁', '赵倩'];

const STATUSES = ['进行中', '已完成', '待发货'];

const rows = Array.from({ length: 12 }, (_, index) => ({
  id: index + 1,
  orderNo: `SO-26${String(114 + index).padStart(4, '0')}`,
  name: PRODUCTS[index % PRODUCTS.length],
  dept: LINES[index % LINES.length],
  owner: OWNERS[index % OWNERS.length],
  qty: 8 + (index % 16),
  amount: 4200 + ((index * 137) % 16800),
  status: STATUSES[index % STATUSES.length],
}));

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
    :max-height="320"
    :pager="false"
    row-key="id"
  />
</template>
```

## 填满父容器

父级已经是纵向 flex，并且给出了明确高度时，打开 `flexHeight` 让表格占满剩余空间。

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

const LINES = ['装配一线', '装配二线', '检测工位', '包装线'];

const OWNERS = ['陈晓雯', '林海', '周宁', '赵倩'];

const STATUSES = ['进行中', '已完成', '待发货'];

const rows = Array.from({ length: 24 }, (_, index) => ({
  id: index + 1,
  orderNo: `SO-26${String(114 + index).padStart(4, '0')}`,
  name: PRODUCTS[index % PRODUCTS.length],
  dept: LINES[index % LINES.length],
  owner: OWNERS[index % OWNERS.length],
  qty: 8 + (index % 16),
  amount: 4200 + ((index * 137) % 16800),
  status: STATUSES[index % STATUSES.length],
}));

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
  <div style="display: flex; flex-direction: column; height: 320px; gap: 8px">
    <p style="margin: 0">本周待产订单，表格占满剩余高度</p>
    <div style="flex: 1; min-height: 0">
      <XTable
        :data="rows"
        :columns="columns"
        :pager="false"
        row-key="id"
        flex-height
        virtual-scroll-y
      />
    </div>
  </div>
</template>
```

## 使用说明

- `height` 优先约束表体可视高度。
- `flexHeight` 适合父级已经是纵向 flex 的页面。
- 尺寸相关配置：`size` 控制控件密度，见[主题与外观](/docs/theme)。
