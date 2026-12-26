# 分页、排序与筛选

默认会显示分页。给列打开 `sortable`，并提供 `filterOptions` 或 `filterMethod`，即可在本地完成排序和筛选。

完整配置见[分页、排序与虚拟滚动](/docs/table#分页排序与虚拟滚动)。在线交互见[排序筛选示例](/demos/sort)。

## 复制代码

```vue
<script setup>
import { ref } from 'vue';
import { XTable } from '@claritynexus/xtable';

const rows = ref(
  Array.from({ length: 36 }, (_, index) => ({
    id: index + 1,
    name: `工单 ${index + 1}`,
    status: index % 2 === 0 ? '进行中' : '已完成',
    amount: 80 + ((index * 17) % 220),
  })),
);

const columns = [
  { prop: 'name', label: '工单', minWidth: 140, sortable: true },
  {
    prop: 'status',
    label: '状态',
    width: 120,
    sortable: true,
    filterOptions: [
      { label: '进行中', value: '进行中' },
      { label: '已完成', value: '已完成' },
    ],
  },
  { prop: 'amount', label: '金额', width: 120, sortable: true },
];
</script>

<template>
  <XTable
    :data="rows"
    :columns="columns"
    :height="420"
    :page-size="10"
    row-key="id"
    bordered
  />
</template>
```

## 要点

- `pager` 默认为 `true`。需要关掉分页时显式写 `:pager="false"`。
- 本地点击表头即可排序；`sortable: true` 的列会使用内置比较。
- `filterOptions` 适合枚举值。自定义规则用 `filterMethod(value, row, column)`。
- 数据量很大时，排序筛选会在超过 `workerThreshold` 后走 Worker。

服务端分页见[远程分页](/docs/guide-remote)。
