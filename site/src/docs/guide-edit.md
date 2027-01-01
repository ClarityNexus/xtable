# 单元格编辑与校验

列上提供 `component` 编辑器，并设置表格 `editable`。编辑器需要使用 `modelValue` / `update:modelValue`。本页按钮和输入框来自当前 UI 适配器，通过 `useUI()` 读取 `Button`、`Input`。

完整配置见[配置项](/docs/api/options)。在线交互见[编辑示例](/demos/edit)。

## 编辑单元格并校验

```:::demo vue
<script setup>
import { h, ref } from 'vue';
import { useUI } from '@claritynexus/shared';
import { XTable } from '@claritynexus/xtable';

const { Button, Input } = useUI();

const tableRef = ref(null);

const message = ref('');

/**
 * 文本单元格编辑器，把输入值同步回表格
 */
const TextEditor = {
  inheritAttrs: false,
  props: { modelValue: { type: [String, Number], default: '' } },
  emits: ['update:modelValue'],
  /**
   * 渲染输入框编辑器
   * @param {object} props 组件属性
   * @param {string | number} [props.modelValue] 当前单元格值
   * @param {{ emit: Function, attrs: object }} context 组件上下文
   * @param {Function} context.emit 事件派发
   * @param {object} context.attrs 透传属性
   * @returns {Function} 渲染函数
   */
  setup(props, { emit, attrs }) {
    return () =>
      h(Input, {
        modelValue: props.modelValue ?? '',
        'onUpdate:modelValue': (value) => emit('update:modelValue', value),
        onBlur: attrs.onBlur,
      });
  },
};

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
    name: '',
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
]);

const columns = [
  { prop: 'orderNo', label: '订单号', width: 118 },
  {
    prop: 'name',
    label: '物料',
    minWidth: 168,
    component: TextEditor,
    required: true,
    rules: [{ required: true, message: '物料不能为空' }],
  },
  { prop: 'dept', label: '产线', width: 110 },
  { prop: 'owner', label: '负责人', width: 96 },
  { prop: 'qty', label: '数量', width: 108, component: TextEditor },
  { prop: 'amount', label: '金额', width: 128, component: TextEditor },
  { prop: 'status', label: '状态', width: 96 },
];

/**
 * 校验整表并回写结果文案
 * @returns {Promise<void>} 校验结束
 */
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
  <p>
    <Button @click="handleValidate">校验整表</Button>
    <span>{{ message }}</span>
  </p>
  <XTable
    ref="tableRef"
    :data="rows"
    :columns="columns"
    :pager="false"
    row-key="id"
    editable="ALL"
  />
</template>
```

## 使用说明

- `editable="ALL"` 会让可编辑单元格一直处于编辑态。单击或双击进入编辑可用 `'CLICK'`、`'DBLCLICK'`。
- `validate()` 成功时返回当前视图数据，失败时拒绝 Promise。`locateNextError()` 可循环定位错误。
- 修改会留在表格数据源中。提交前读取 `dataSource.data`，或用 `getDifferenceSource()` 取差异行。
- Ctrl / Meta + Z 撤销，Ctrl / Meta + Shift + Z 或 Ctrl / Meta + Y 重做。

下一步：[树形数据](/docs/guide-tree)。
