# 保存与差异

编辑后可通过事件或实例方法读取变更。`keepSource` 默认为 `true`，表格会保留比较快照。

相关 API：[`getDifferenceSource`](/docs/api/methods#getdifferencesource)、[`values-change`](/docs/api/events#values-change)。

## 读取差异行

```:::demo vue
<script setup>
import { h, ref } from 'vue';
import { useUI } from '@claritynexus/shared';
import { XTable } from '@claritynexus/xtable';

const { Button, Input } = useUI();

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

const tableRef = ref(null);

const message = ref('修改金额后点击读取差异');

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
  { prop: 'name', label: '物料', minWidth: 140 },
  { prop: 'dept', label: '产线', width: 110 },
  { prop: 'owner', label: '负责人', width: 96 },
  { prop: 'status', label: '状态', width: 96 },
  { prop: 'amount', label: '金额', width: 140, component: TextEditor },
];

/**
 * 读取并展示差异行数
 */
function showDiff() {
  const diff = tableRef.value.getDifferenceSource();

  message.value = diff.length ? `差异 ${diff.length} 行` : '没有差异';
}
</script>

<template>
  <p>{{ message }}</p>
  <p><Button @click="showDiff">读取差异</Button></p>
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

- 提交给后端前读取 `dataSource.data` 或差异行，不要读 DOM。
- `resetComparisonSource()` 把当前数据当作新的比较基准。
- 远程分页场景不要把当前页数据当成完整业务数据提交。
