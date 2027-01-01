# 列虚拟化

列很多时打开横向虚拟滚动，只渲染视窗附近的列。`virtualized` 会同时打开横向和纵向虚拟滚动。

完整配置见[配置项](/docs/api/options)。在线交互见[虚拟滚动示例](/demos/virtual)。

## 横向虚拟滚动

给表格有效宽度约束，并打开 `virtualScrollX` 或 `virtualized`。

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

const METRICS = [
  '计划产量',
  '实际产量',
  '一次合格率',
  '返工数',
  '停机分钟',
  '换型次数',
  '原料耗用',
  '在制品',
  '已入库',
  '待检',
  '报废',
  '加班工时',
  '能耗 kWh',
  '稼动率',
  '节拍秒',
  '班组人数',
  '缺料项',
  '齐套率',
  '交期达成',
  '客诉',
  '安全隐患',
  '点检完成',
  '保养完成',
  '备注项',
];

const rows = Array.from({ length: 12 }, (_, rowIndex) => {
  const row = {
    id: rowIndex + 1,
    orderNo: `SO-26${String(114 + rowIndex).padStart(4, '0')}`,
    name: PRODUCTS[rowIndex % PRODUCTS.length],
    dept: LINES[rowIndex % LINES.length],
    owner: OWNERS[rowIndex % OWNERS.length],
  };

  for (let col = 1; col <= 24; col += 1) {
    row[`m${col}`] = 12 + ((rowIndex * 7 + col * 3) % 88);
  }

  return row;
});

const columns = [
  { prop: 'orderNo', label: '订单号', width: 118, fixed: 'left' },
  { prop: 'name', label: '物料', width: 150, fixed: 'left' },
  { prop: 'dept', label: '产线', width: 110 },
  { prop: 'owner', label: '负责人', width: 96 },
  ...METRICS.map((label, index) => ({
    prop: `m${index + 1}`,
    label,
    width: 110,
  })),
];
</script>

<template>
  <XTable
    :data="rows"
    :columns="columns"
    :height="320"
    :pager="false"
    row-key="id"
    virtual-scroll-x
  />
</template>
```

## 使用说明

- `columnBuffer` 控制横向缓冲列数，默认 `5`。
- `headerVirtualScrollX` 默认为 `true`。设为 `false` 时表头渲染全列，表体仍可横向虚滚。
- 固定列始终渲染，不进入普通列窗口。
