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

```vue
<script setup>
import { ref } from 'vue';
import { XTable } from '@claritynexus/xtable';

const tableRef = ref(null);
const rows = [
  { id: 1, product: '键盘', amount: 120 },
  { id: 2, product: '鼠标', amount: 80 },
];
const columns = [
  { prop: 'product', label: '产品' },
  { prop: 'amount', label: '金额' },
];

async function handleDownload() {
  await tableRef.value.downloadXlsx({ fileName: 'sales', sheetName: 'Sales' });
}
</script>

<template>
  <button type="button" @click="handleDownload">导出 XLSX</button>
  <XTable
    ref="tableRef"
    :data="rows"
    :columns="columns"
    :height="360"
    :pager="false"
    row-key="id"
  />
</template>
```

## 要点

- 实例未传 `plugins` 时使用应用默认插件列表。显式 `plugins: []` 会关掉默认插件。
- 插件列表在 setup 时确定。需要更换插件时，给表格换一个 `key` 以重建实例。
- 插件专属方法只在启用对应插件后出现，例如导出的 `downloadXlsx`。
- 各插件的属性、事件和样式入口见侧栏「专业插件」文档。
