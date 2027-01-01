# 树形数据

把子节点放在 `children` 里。表格会按层级缩进，并支持展开、折叠和级联选择。

完整配置见[配置项](/docs/api/options)。在线交互见[树形示例](/demos/tree)。

## 展示树形数据

```:::demo vue
<script setup>
import { ref } from 'vue';
import { XTable } from '@claritynexus/xtable';

const rows = ref([
  {
    id: 1,
    name: '华南制造基地',
    city: '深圳',
    owner: '陈晓雯',
    qty: 96,
    status: '生产中',
    children: [
      {
        id: 11,
        name: '装配一线',
        city: '深圳',
        owner: '周宁',
        qty: 38,
        status: '生产中',
      },
      {
        id: 12,
        name: '装配二线',
        city: '深圳',
        owner: '林海',
        qty: 28,
        status: '待料',
      },
      {
        id: 13,
        name: '包装线',
        city: '深圳',
        owner: '赵倩',
        qty: 30,
        status: '生产中',
      },
    ],
  },
  {
    id: 2,
    name: '华东制造基地',
    city: '苏州',
    owner: '周宁',
    qty: 74,
    status: '生产中',
    children: [
      {
        id: 21,
        name: '检测工位',
        city: '苏州',
        owner: '林海',
        qty: 22,
        status: '待检',
      },
      {
        id: 22,
        name: '装配三线',
        city: '苏州',
        owner: '陈晓雯',
        qty: 52,
        status: '生产中',
      },
    ],
  },
  {
    id: 3,
    name: '华北制造基地',
    city: '天津',
    owner: '赵倩',
    qty: 41,
    status: '检修',
    children: [
      {
        id: 31,
        name: '机加一线',
        city: '天津',
        owner: '林海',
        qty: 19,
        status: '检修',
      },
      {
        id: 32,
        name: '包装线',
        city: '天津',
        owner: '周宁',
        qty: 22,
        status: '待发货',
      },
    ],
  },
]);

const columns = [
  { prop: 'name', label: '组织 / 产线', minWidth: 200 },
  { prop: 'city', label: '城市', width: 80 },
  { prop: 'owner', label: '负责人', width: 96 },
  { prop: 'qty', label: '在制数量', width: 100 },
  { prop: 'status', label: '状态', width: 96 },
];
</script>

<template>
  <XTable
    :data="rows"
    :columns="columns"
    :pager="false"
    row-key="id"
    default-expand-all
  />
</template>
```

## 使用说明

- 子节点字段默认为 `children`，可用 `treeProps.children` 改名。
- `default-expand-all` 默认展开全部。受控展开使用 `expandRowKeys` 和 `update:expandedRowKeys`。
- 懒加载打开 `lazy`，并实现 `load(row, node, resolve)`。回填子行后调用 `resolve()`，或使用 `updateKeyChildren`。
- 树形选择默认可级联。父节点不关联子节点时设置 `treeProps.checkStrictly`。

下一步：[虚拟滚动](/docs/guide-virtual)。
