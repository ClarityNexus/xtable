# 单元格编辑与校验

列上提供 `component` 编辑器，并设置表格 `editable`。编辑器需要使用 `modelValue` / `update:modelValue`。本页用原生输入框，便于直接复制；项目里也可以换成适配器 `Input`。

完整配置见[选择、编辑、树形与分组](/docs/table#选择编辑树形与分组)。在线交互见[编辑示例](/demos/edit)。

## 复制代码

```vue
<script setup>
import { h, ref } from 'vue';
import { XTable } from '@claritynexus/xtable';

const tableRef = ref(null);
const message = ref('');

const TextEditor = {
  inheritAttrs: false,
  props: { modelValue: { type: [String, Number], default: '' } },
  emits: ['update:modelValue'],
  setup(props, { emit, attrs }) {
    return () =>
      h('input', {
        value: props.modelValue ?? '',
        onInput: (event) => emit('update:modelValue', event.target.value),
        onBlur: attrs.onBlur,
      });
  },
};

const rows = ref([
  { id: 1, name: '设备 A', amount: 120 },
  { id: 2, name: '', amount: 240 },
]);
const columns = [
  {
    prop: 'name',
    label: '名称',
    minWidth: 160,
    component: TextEditor,
    required: true,
    rules: [{ required: true, message: '名称不能为空' }],
  },
  { prop: 'amount', label: '金额', width: 120, component: TextEditor },
];

async function handleValidate() {
  try {
    await tableRef.value.validate();
    message.value = '校验通过';
  } catch {
    message.value = '存在未通过的单元格';
  }
}
</script>

<template>
  <p>{{ message }}</p>
  <button type="button" @click="handleValidate">校验整表</button>
  <XTable
    ref="tableRef"
    :data="rows"
    :columns="columns"
    :height="360"
    :pager="false"
    row-key="id"
    editable="ALL"
    bordered
  />
</template>
```

## 要点

- `editable="ALL"` 会让可编辑单元格一直处于编辑态。单击或双击进入编辑可用 `'CLICK'`、`'DBLCLICK'`。
- `validate()` 成功时返回当前视图数据，失败时拒绝 Promise。`locateNextError()` 可循环定位错误。
- 修改会留在表格数据源中。提交前读取 `dataSource.data`，或用 `getDifferenceSource()` 取差异行。
- Ctrl / Meta + Z 撤销，Ctrl / Meta + Shift + Z 或 Ctrl / Meta + Y 重做。

下一步：[虚拟滚动](/docs/guide-virtual)。
