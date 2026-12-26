# 第一张表

先完成[快速上手](/docs/overview)里的安装和入口注册，再把下面的 `App.vue` 贴进项目。本页示例会渲染表格，并用实例方法恢复列宽。

完整参数见[核心表格与 API](/docs/table)。在线交互见[基础示例](/demos/data)。

## 复制代码

```vue
<script setup>
import { ref } from 'vue';
import { XTable } from '@claritynexus/xtable';

const tableRef = ref(null);
const rows = ref([
  { id: 1, name: '设备 A', amount: 120 },
  { id: 2, name: '设备 B', amount: 240 },
]);
const columns = [
  { prop: 'name', label: '名称', flex: 1, minWidth: 160 },
  { prop: 'amount', label: '金额', width: 120, sortable: true },
];

function handleResetWidths() {
  tableRef.value.resetColumnWidths();
}
</script>

<template>
  <button type="button" @click="handleResetWidths">恢复列宽</button>
  <XTable
    ref="tableRef"
    :data="rows"
    :columns="columns"
    :height="360"
    :pager="false"
    row-key="id"
    virtualized
    bordered
  />
</template>
```

## 要点

- `XTable`、具名导出 `ClarityXTable` 和默认导出是同一个组件。局部导入后可直接写在模板里。
- 给每一行稳定且唯一的 `row-key`。未配置时表格会生成内部 id，不适合业务提交。
- 通过模板 `ref` 调用实例方法，例如 `resetColumnWidths()`、`setDataSource()`。
- 即使 `:pager="false"`，应用入口仍需注册 UI 适配器。

下一步：[分页、排序与筛选](/docs/guide-pager)。
