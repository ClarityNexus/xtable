# 注册插件

透视、导出、框选、查找、条件格式、迷你图和主从表是可选插件，适用 CXCPL，不能从公共 npm 当作开源核心安装。取得授权后，按交付说明从私有渠道安装。

核心表格接入见[快速上手](/docs/overview)。包装分档见[专业插件](/plugins)。许可见[许可与商业授权](/docs/licensing)。

## 在入口注册

下面以导出插件为例。请先完成核心表格的适配器注册，再追加插件。本仓库公开工作区若未检出私有包，文档站会显示占位说明，完整 API 仍以对应包 README 为准。

```js
import { createApp } from 'vue';
import { createI18n } from 'vue-i18n';
import { uiAdapter } from '@claritynexus/ui-element-plus';
import { registerTablePlugins } from '@claritynexus/xtable';
import { ExportPlugin } from '@claritynexus/plugin-export';
import App from './App.vue';

const i18n = createI18n({ legacy: false, locale: 'zh-cn' });

const app = createApp(App);

app.use(uiAdapter);
app.use(i18n);
registerTablePlugins(app, [ExportPlugin]);
app.mount('#app');
```

## 在页面里调用

站点已注册导出插件时，可以直接导出当前表。

```:::demo vue
<script setup>
import { ref } from 'vue';
import { useUI } from '@claritynexus/shared';
import { XTable } from '@claritynexus/xtable';

const { Button } = useUI();

const tableRef = ref(null);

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
  { prop: 'owner', label: '负责人', width: 96 },
  { prop: 'qty', label: '数量', width: 80 },
  { prop: 'amount', label: '金额', width: 110 },
  { prop: 'status', label: '状态', width: 96 },
];

/**
 * 导出当前表为 XLSX
 * @returns {Promise<void>} 导出结束
 */
async function handleDownload() {
  await tableRef.value.downloadXlsx({
    fileName: 'sales-orders',
    sheetName: '本周订单',
  });
}
</script>

<template>
  <p>
    <Button @click="handleDownload">导出 XLSX</Button>
  </p>
  <XTable
    ref="tableRef"
    :data="rows"
    :columns="columns"
    :pager="false"
    row-key="id"
  />
</template>
```

## 使用说明

- 实例未传 `plugins` 时使用应用默认插件列表。显式 `plugins: []` 会关掉默认插件。
- 插件列表在 setup 时确定。需要更换插件时，给表格换一个 `key` 以重建实例。
- 插件专属方法只在启用对应插件后出现，例如导出的 `downloadXlsx`。
- 各插件的属性、事件和样式入口见侧栏「专业插件」文档。
