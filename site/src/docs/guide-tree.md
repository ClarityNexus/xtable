# 树形数据

把子节点放在 `children` 里。表格会按层级缩进，并支持展开、折叠和级联选择。

完整配置见[选择、编辑、树形与分组](/docs/table#选择编辑树形与分组)。在线交互见[树形示例](/demos/tree)。

## 复制代码

```vue
<script setup>
import { ref } from 'vue';
import { XTable } from '@claritynexus/xtable';

const rows = ref([
  {
    id: 1,
    name: '一车间',
    children: [
      { id: 11, name: '产线 A', qty: 12 },
      { id: 12, name: '产线 B', qty: 8 },
    ],
  },
  {
    id: 2,
    name: '二车间',
    children: [{ id: 21, name: '产线 C', qty: 20 }],
  },
]);

const columns = [
  { prop: 'name', label: '名称', minWidth: 200 },
  { prop: 'qty', label: '数量', width: 100 },
];
</script>

<template>
  <XTable
    :data="rows"
    :columns="columns"
    :height="360"
    :pager="false"
    row-key="id"
    default-expand-all
    bordered
  />
</template>
```

## 要点

- 子节点字段默认为 `children`，可用 `treeProps.children` 改名。
- `default-expand-all` 默认展开全部。受控展开使用 `expandRowKeys` 和 `update:expandedRowKeys`。
- 懒加载打开 `lazy`，并实现 `load(row, node, resolve)`。回填子行后调用 `resolve()`，或使用 `updateKeyChildren`。
- 树形选择默认可级联。父节点不关联子节点时设置 `treeProps.checkStrictly`。

下一步：[远程分页](/docs/guide-remote)。
