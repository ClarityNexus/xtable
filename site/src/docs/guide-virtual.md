# 虚拟滚动

数据行很多时，打开虚拟滚动，并给表格有效高度。纵向虚拟滚动只渲染视窗附近的行。

完整配置见[分页、排序与虚拟滚动](/docs/table#分页排序与虚拟滚动)。在线交互见[虚拟滚动示例](/demos/virtual)。

## 复制代码

```vue
<script setup>
import { shallowRef } from 'vue';
import { XTable } from '@claritynexus/xtable';

const rows = shallowRef(
  Array.from({ length: 2000 }, (_, index) => ({
    id: index + 1,
    name: `物料 ${index + 1}`,
    spec: `规格-${(index % 12) + 1}`,
    qty: 20 + (index % 80),
  })),
);

const columns = [
  { prop: 'name', label: '物料', minWidth: 160 },
  { prop: 'spec', label: '规格', width: 140 },
  { prop: 'qty', label: '数量', width: 100 },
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
    bordered
  />
</template>
```

## 要点

- `virtualized` 同时打开横向和纵向虚拟滚动。也可以分别使用 `virtualScrollX`、`virtualScrollY`。
- 纵向虚拟滚动需要 `height`、`maxHeight` 或 `flexHeight` 之一形成滚动容器。
- 大数据量用 `shallowRef` 持有行数组，避免对整表做深层响应式代理。
- 需要跳到某一行时调用 `scrollToRow`。该方法定位当前页，不会自动跨页。

下一步：[树形数据](/docs/guide-tree)。
