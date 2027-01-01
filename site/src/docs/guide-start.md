# 第一张表

先完成[快速上手](/docs/overview)里的安装和入口注册，再把下面的 `App.vue` 贴进项目。本页示例会渲染表格，并用实例方法恢复列宽。

完整参数见[API 参考](/docs/api)。在线交互见[基础示例](/demos/data)。

## 渲染第一张表

```:::demo vue
<script setup>
import { ref } from 'vue';
import { useUI } from '@claritynexus/shared';
import { XTable } from '@claritynexus/xtable';

const { Button } = useUI();

const tableRef = ref(null);

const rows = ref([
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
]);

const columns = [
  { prop: 'orderNo', label: '订单号', width: 118 },
  { prop: 'name', label: '物料', flex: 1, minWidth: 160 },
  { prop: 'dept', label: '产线', width: 110 },
  { prop: 'owner', label: '负责人', width: 96 },
  { prop: 'status', label: '状态', width: 96 },
  { prop: 'amount', label: '金额', width: 120, sortable: true },
];

/**
 * 清除手动列宽并恢复配置策略
 */
function handleResetWidths() {
  tableRef.value.resetColumnWidths();
}
</script>

<template>
  <p>
    <Button @click="handleResetWidths">恢复列宽</Button>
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

- `XTable`、具名导出 `ClarityXTable` 和默认导出是同一个组件。局部导入后可直接写在模板里。
- 给每一行稳定且唯一的 `row-key`。未配置时表格会生成内部 id，不适合业务提交。
- 通过模板 `ref` 调用实例方法，例如 `resetColumnWidths()`、`setDataSource()`。
- 即使 `:pager="false"`，应用入口仍需注册 UI 适配器。

下一步：[分页、排序与筛选](/docs/guide-pager)。
