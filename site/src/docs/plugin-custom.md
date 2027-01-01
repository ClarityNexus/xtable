# 自定义插件

插件通过 `registerTablePlugins` 在应用入口注册，或用实例 `plugins` 覆盖。公开契约以 `TablePlugin` 为准。

## 注册

```js
import { registerTablePlugins } from '@claritynexus/xtable';

registerTablePlugins(app, [CustomPlugin]);
```

实例未传 `plugins` 时使用应用默认列表。显式 `plugins: []` 会关掉默认插件。插件列表在 setup 时确定，更换插件需要给表格换 `key`。

## 示例

下面的插件通过 `cell.decoration` 给金额列加上颜色。该钩子按流水线调用，第一个参数是已有装饰，第二个参数才是单元格作用域。示例用实例 `plugins` 只启用这一个插件。

```:::demo vue
<script setup>
import { XTable, pluginApiVersion } from '@claritynexus/xtable';

const rows = [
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
];

const columns = [
  { prop: 'orderNo', label: '订单号', width: 118 },
  { prop: 'name', label: '物料', minWidth: 150 },
  { prop: 'dept', label: '产线', width: 110 },
  { prop: 'status', label: '状态', width: 96 },
  { prop: 'owner', label: '负责人', width: 96 },
  { prop: 'qty', label: '数量', width: 80 },
  { prop: 'amount', label: '金额', width: 110 },
];

/**
 * 按金额给单元格加颜色的示例插件
 */
const highlightAmountPlugin = {
  name: 'docs.highlight-amount',
  apiVersion: pluginApiVersion,
  /**
   * 注册金额列装饰钩子
   * @param {object} context 插件上下文
   * @param {Function} context.hook 钩子注册函数
   */
  setup(context) {
    context.hook('cell.decoration', (decoration, { column, row }) => {
      if (column.prop !== 'amount') return decoration;

      return {
        ...decoration,
        style: {
          ...decoration?.style,
          color: row.amount >= 12000 ? '#1d4ed8' : '#6b7280',
          fontWeight: 600,
        },
      };
    });
  },
};
</script>

<template>
  <XTable
    :data="rows"
    :columns="columns"
    :plugins="[highlightAmountPlugin]"
    :pager="false"
    row-key="id"
  />
</template>
```

## 插件对象

```js
/**
 * 自定义插件骨架
 * @type {{ name: string, apiVersion: number, setup: Function }}
 */
export const CustomPlugin = {
  name: 'custom',
  apiVersion: 1,
  /**
   * 注册自定义单元格渲染钩子
   * @param {object} ctx 插件上下文
   * @param {Function} ctx.hook 钩子注册函数
   */
  setup(ctx) {
    ctx.hook('cell.renderer', () => null);
  },
};
```

钩子名称见共享包 `TablePluginHooks`。不要依赖未导出的内部 hooks。现成能力见侧栏「专业插件」。
