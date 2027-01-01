# 远程分页

打开 `remote` 后，表格展示你传入的当前页。分页变化时由应用重新请求，再回写 `data`、`total`、`pageNo` 和 `pageSize`。

入门教程中的复制步骤见[远程分页](/docs/guide-remote)。排序和筛选也走服务端时，见[服务端排序与筛选](/docs/server-filter)。配置见 [`remote`](/docs/api/options#remote)。

## 按页请求

`page-change` 给出目标页码（从 1 开始），`size-change` 给出新的每页条数。改条数后应把页码重置为 1，再请求。

```:::demo vue
<script setup>
import { onMounted, ref } from 'vue';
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

const source = Array.from({ length: 36 }, (_, index) => {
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

const rows = ref([]);

const total = ref(0);

const pageNo = ref(1);

const pageSize = ref(10);

const loading = ref(false);

const columns = [
  { prop: 'orderNo', label: '订单号', width: 118, sortable: true },
  { prop: 'name', label: '物料', minWidth: 150, sortable: true },
  { prop: 'dept', label: '产线', width: 110 },
  { prop: 'owner', label: '负责人', width: 96 },
  { prop: 'qty', label: '数量', width: 80 },
  { prop: 'amount', label: '金额', width: 110, sortable: true },
  { prop: 'status', label: '状态', width: 96 },
];

/**
 * 按当前页从内存数据源切片并回写表格
 * @returns {Promise<void>} 取数结束
 */
async function fetchPage() {
  loading.value = true;
  const start = (pageNo.value - 1) * pageSize.value;

  rows.value = source.slice(start, start + pageSize.value);
  total.value = source.length;
  loading.value = false;
}

/**
 * 切换页码后重新取数
 * @param {number} page 目标页码
 */
function handlePageChange(page) {
  pageNo.value = page;
  fetchPage();
}

/**
 * 切换每页条数后回到第一页并重新取数
 * @param {number} size 每页条数
 */
function handleSizeChange(size) {
  pageSize.value = size;
  pageNo.value = 1;
  fetchPage();
}

onMounted(fetchPage);
</script>

<template>
  <XTable
    remote
    :data="rows"
    :total="total"
    :page-no="pageNo"
    :page-size="pageSize"
    :loading="loading"
    :columns="columns"
    row-key="id"
    @page-change="handlePageChange"
    @size-change="handleSizeChange"
  />
</template>
```

## 使用说明

- `remote: true` 时必须同时传服务端 `total`，否则分页器不知道总条数。
- 受控页码和条数也可以监听 `update:page`、`update:pageSize`。
- 当前 `data` 只是这一页。提交、汇总或导出前，应重新向服务端取完整结果。
- 若排序、筛选也在服务端完成，继续读[服务端排序与筛选](/docs/server-filter)。
