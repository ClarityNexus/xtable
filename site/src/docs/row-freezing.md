# 行冻结

`freezeRows(index)` 冻结零基索引及之前的顶部行。`unfreezeRows()` 取消行冻结。冻结行在纵向滚动时保持可见。

完整 API 见[实例方法](/docs/api/methods)。

## 冻结顶部行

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

const LINES = ['装配一线', '装配二线', '检测工位', '包装线'];

const OWNERS = ['陈晓雯', '林海', '周宁', '赵倩'];

const STATUSES = ['进行中', '已完成', '待发货'];

const tableRef = ref(null);

const rows = Array.from({ length: 16 }, (_, index) => ({
  id: index + 1,
  orderNo: `SO-26${String(114 + index).padStart(4, '0')}`,
  name: PRODUCTS[index % PRODUCTS.length],
  dept: LINES[index % LINES.length],
  owner: OWNERS[index % OWNERS.length],
  qty: 8 + (index % 16),
  amount: 4200 + index * 860,
  status: STATUSES[index % STATUSES.length],
}));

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
  <p>
    <Button @click="tableRef.freezeRows(1)">冻结前两行</Button>
    <Button @click="tableRef.unfreezeRows()">取消行冻结</Button>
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

- 行冻结依赖有效的表格高度。
- 纵向虚拟滚动开启时，冻结行仍保持在视口顶部。
