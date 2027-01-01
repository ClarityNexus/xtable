# 撤销重做

编辑后可用 `undo()` / `redo()`，或快捷键 Ctrl/Meta + Z、Ctrl/Meta + Shift + Z、Ctrl/Meta + Y。

完整说明见[配置项](/docs/api/options)。

## 编辑后撤销

```:::demo vue
<script setup>
import { h, ref } from 'vue';
import { useUI } from '@claritynexus/shared';
import { XTable } from '@claritynexus/xtable';

const { Button, Input } = useUI();

const tableRef = ref(null);

const message = ref('先改一个单元格，再撤销');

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
    name: '行星减速机',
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
  {
    id: 7,
    orderNo: 'SO-260137',
    name: '气动夹爪',
    sku: 'GRP-32',
    dept: '包装线',
    owner: '赵倩',
    qty: 24,
    amount: 8640,
    status: '待发货',
  },
  {
    id: 8,
    orderNo: 'SO-260141',
    name: 'PLC 控制器',
    sku: 'PLC-1214',
    dept: '装配二线',
    owner: '周宁',
    qty: 6,
    amount: 13200,
    status: '已完成',
  },
]);

const columns = [
  { prop: 'orderNo', label: '订单号', width: 118 },
  { prop: 'name', label: '物料', minWidth: 168, component: TextEditor },
  { prop: 'dept', label: '产线', width: 110 },
  { prop: 'owner', label: '负责人', width: 96 },
  { prop: 'qty', label: '数量', width: 108, component: TextEditor },
  { prop: 'amount', label: '金额', width: 128, component: TextEditor },
  { prop: 'status', label: '状态', width: 96 },
];
</script>

<template>
  <p>{{ message }}</p>
  <p>
    <Button @click="message = tableRef.undo() ? '已撤销' : '没有可撤销的操作'"
      >撤销</Button
    >
    <Button @click="message = tableRef.redo() ? '已重做' : '没有可重做的操作'"
      >重做</Button
    >
  </p>
  <XTable
    ref="tableRef"
    :data="rows"
    :columns="columns"
    :pager="false"
    row-key="id"
    editable="ALL"
    @edit-history-change="message = '编辑历史已更新'"
  />
</template>
```

## 使用说明

- `undo()` / `redo()` 返回是否完成操作。
- `getDifferenceSource()` 读取相对快照的差异行。`keepSource` 默认为 `true`。
