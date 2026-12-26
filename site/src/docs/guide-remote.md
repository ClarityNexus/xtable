# 远程分页

打开 `remote` 后，表格展示你传入的当前页，不再做本地切片。分页、排序和筛选变化时，由应用重新请求，再回写 `data` 和 `total`。

完整说明见[分页、排序与虚拟滚动](/docs/table#分页排序与虚拟滚动)。在线交互见[排序筛选示例](/demos/sort)中的远程开关。

## 复制代码

下面用内存数组模拟接口，复制后把 `fetchPage` 换成真实请求即可。

```vue
<script setup>
import { onMounted, ref } from 'vue';
import { XTable } from '@claritynexus/xtable';

const source = Array.from({ length: 36 }, (_, index) => ({
  id: index + 1,
  name: `工单 ${index + 1}`,
  amount: 80 + ((index * 13) % 160),
}));

const rows = ref([]);
const total = ref(0);
const pageNo = ref(1);
const pageSize = ref(10);
const loading = ref(false);

const columns = [
  { prop: 'name', label: '工单', minWidth: 160, sortable: true },
  { prop: 'amount', label: '金额', width: 120, sortable: true },
];

async function fetchPage() {
  loading.value = true;
  const start = (pageNo.value - 1) * pageSize.value;
  rows.value = source.slice(start, start + pageSize.value);
  total.value = source.length;
  loading.value = false;
}

function handlePageChange(page) {
  pageNo.value = page;
  fetchPage();
}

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
    :height="420"
    row-key="id"
    bordered
    @page-change="handlePageChange"
    @size-change="handleSizeChange"
  />
</template>
```

## 要点

- `remote: true` 时必须同时传服务端 `total`，否则分页器不知道总条数。
- 监听 `page-change`、`size-change`；若服务端排序筛选，再监听 `sort-change`、`update:filters`。
- 当前 `data` 只是这一页。提交、汇总或导出前，应重新向服务端取完整结果，不要把当前页当成全部业务数据。

下一步：[注册插件](/docs/guide-plugins)。
