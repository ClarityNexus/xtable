/** 与根 README 快速开始一致的核心安装命令 */
export const CORE_INSTALL_CMD =
  'pnpm add @claritynexus/xtable@trial @claritynexus/shared@trial @claritynexus/ui-element-plus@trial vue@^3.5.42 vue-i18n@^11.4.22 element-plus@^2.14.7';

/** 应用入口注册适配器、i18n 与样式 */
export const CORE_REGISTER_CODE = `import { createApp } from 'vue';
import { createI18n } from 'vue-i18n';
import { uiAdapter } from '@claritynexus/ui-element-plus';
import sharedZh from '@claritynexus/shared/locales/zh-cn';
import tableZh from '@claritynexus/xtable/locales/zh-cn';
import 'element-plus/dist/index.css';
import '@claritynexus/shared/theme/index.css';
import '@claritynexus/xtable/theme/index.css';
import '@claritynexus/ui-element-plus/theme/index.css';
import App from './App.vue';

const i18n = createI18n({ legacy: false, locale: 'zh-cn' });
i18n.global.mergeLocaleMessage('zh-cn', sharedZh);
i18n.global.mergeLocaleMessage('zh-cn', tableZh);

const app = createApp(App);
app.use(uiAdapter);
app.use(i18n);
app.mount('#app');`;

/** 第一张可运行表格 */
export const CORE_TABLE_CODE = `<script setup>
import { XTable } from '@claritynexus/xtable';

const rows = [
  { id: 'a1', name: '组件一', quantity: 120 },
  { id: 'a2', name: '组件二', quantity: 240 },
];
const columns = [
  { prop: 'name', label: '组件', width: 180 },
  { prop: 'quantity', label: '数量', width: 120 },
];
</script>

<template>
  <XTable
    :data="rows"
    :columns="columns"
    :height="360"
    :pager="false"
    row-key="id"
    virtualized
  />
</template>`;
