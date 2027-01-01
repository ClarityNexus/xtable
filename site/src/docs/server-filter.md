# 服务端排序与筛选

远程模式下，排序和筛选变化后由应用重新请求。表格展示你传入的当前页，不再做本地切片。

远程分页基础见[远程分页](/docs/server-remote)。配置见 [`remote`](/docs/api/options#remote)。

## 按事件回写当前页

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

const pageSize = ref(8);

const sortState = ref({ prop: '', order: null });

const filters = ref({});

const columns = [
  { prop: 'orderNo', label: '订单号', width: 118, sortable: true },
  { prop: 'name', label: '物料', minWidth: 150, sortable: true },
  {
    prop: 'dept',
    label: '产线',
    width: 120,
    filterOptions: [
      { label: '装配一线', value: '装配一线' },
      { label: '装配二线', value: '装配二线' },
      { label: '检测工位', value: '检测工位' },
      { label: '包装线', value: '包装线' },
    ],
  },
  { prop: 'owner', label: '负责人', width: 96 },
  { prop: 'amount', label: '金额', width: 110, sortable: true },
  {
    prop: 'status',
    label: '状态',
    width: 110,
    filterOptions: [
      { label: '进行中', value: '进行中' },
      { label: '已完成', value: '已完成' },
      { label: '待发货', value: '待发货' },
    ],
  },
];

/**
 * 按筛选、排序和分页切出当前页
 */
function fetchPage() {
  let list = [...source];

  const dept = filters.value.dept || [];

  const status = filters.value.status || [];

  if (dept.length) list = list.filter((row) => dept.includes(row.dept));

  if (status.length) list = list.filter((row) => status.includes(row.status));

  if (sortState.value.order) {
    const dir = sortState.value.order === 'descending' ? -1 : 1;

    list.sort((a, b) =>
      a[sortState.value.prop] > b[sortState.value.prop] ? dir : -dir,
    );
  }

  total.value = list.length;
  const start = (pageNo.value - 1) * pageSize.value;

  rows.value = list.slice(start, start + pageSize.value);
}

/**
 * 切换页码后重新取数
 * @param {number} page 目标页码
 */
function onPageChange(page) {
  pageNo.value = page;
  fetchPage();
}

/**
 * 切换每页条数后回到第一页并重新取数
 * @param {number} size 每页条数
 */
function onSizeChange(size) {
  pageSize.value = size;
  pageNo.value = 1;
  fetchPage();
}

/**
 * 记录排序后回到第一页并重新取数
 * @param {{ prop: string, order: string }} payload 排序状态
 * @param {string} payload.prop 排序字段
 * @param {string} payload.order 排序方向
 */
function onSortChange({ prop, order }) {
  sortState.value = { prop, order };
  pageNo.value = 1;
  fetchPage();
}

/**
 * 记录筛选后回到第一页并重新取数
 * @param {Record<string, unknown>} state 当前筛选
 */
function onFiltersChange(state) {
  filters.value = state;
  pageNo.value = 1;
  fetchPage();
}

fetchPage();
</script>

<template>
  <XTable
    :data="rows"
    :columns="columns"
    :total="total"
    :page-no="pageNo"
    :page-size="pageSize"
    :filter-option-values="filters"
    row-key="id"
    remote
    @page-change="onPageChange"
    @size-change="onSizeChange"
    @sort-change="onSortChange"
    @update:filters="onFiltersChange"
  />
</template>
```

上面用内存数组模拟接口。复制后把 `fetchPage` 换成真实请求，并继续回写 `update:filters`。
