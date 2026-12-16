/** StackBlitz 项目文件：公共 npm 最小可运行示例（不依赖 monorepo） */
export const stackblitzProject = {
  title: 'Clarity XTable Quick Start',
  description:
    'MIT Vue 3 editable grid — install from public npm, no monorepo required.',
  template: 'node',
  files: {
    'package.json': `{
  "name": "clarity-xtable-quick-start",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "@claritynexus/shared": "0.1.0",
    "@claritynexus/xtable": "0.1.0",
    "element-plus": "2.14.7",
    "vue": "3.5.34",
    "vue-i18n": "11.4.13"
  },
  "devDependencies": {
    "@vitejs/plugin-vue": "5.2.4",
    "vite": "5.4.21"
  }
}
`,
    'index.html': `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Clarity XTable Quick Start</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.js"></script>
  </body>
</html>
`,
    'vite.config.js': `import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue()],
});
`,
    'src/main.js': `import { createApp } from 'vue';
import { ElInput, ElLoadingDirective } from 'element-plus';
import { createI18n } from 'vue-i18n';
import { UI_ADAPTER_KEY } from '@claritynexus/shared';
import sharedEn from '@claritynexus/shared/locales/en-us';
import tableEn from '@claritynexus/xtable/locales/en-us';
import 'element-plus/dist/index.css';
import '@claritynexus/shared/theme/index.css';
import '@claritynexus/xtable/theme/index.css';
import App from './App.vue';

const i18n = createI18n({ legacy: false, locale: 'en-us' });
i18n.global.mergeLocaleMessage('en-us', sharedEn);
i18n.global.mergeLocaleMessage('en-us', tableEn);

const app = createApp(App);
app.provide(UI_ADAPTER_KEY, { Input: ElInput });
app.directive('loading', ElLoadingDirective);
app.use(i18n);
app.mount('#app');
`,
    'src/App.vue': `<script setup>
import { XTable } from '@claritynexus/xtable';

const rows = Array.from({ length: 200 }, (_, i) => ({
  id: i + 1,
  name: \`Assembly \${i + 1}\`,
  quantity: 80 + ((i * 17) % 220),
  status: i % 3 === 0 ? 'Hold' : 'Ready',
}));

const columns = [
  { prop: 'id', label: '#', width: 72 },
  { prop: 'name', label: 'Assembly', flex: 1, minWidth: 160 },
  { prop: 'quantity', label: 'Quantity', width: 120, sortable: true },
  { prop: 'status', label: 'Status', width: 100 },
];
</script>

<template>
  <main class="page">
    <header class="hero">
      <h1>Clarity XTable</h1>
      <p>
        MIT Vue 3 grid with row virtualization. Edit
        <code>src/App.vue</code> and see changes instantly.
      </p>
      <p class="links">
        <a href="https://claritynexus.github.io/xtable/" target="_blank" rel="noreferrer"
          >Live demos</a
        >
        ·
        <a href="https://github.com/ClarityNexus/xtable" target="_blank" rel="noreferrer"
          >GitHub</a
        >
      </p>
    </header>
    <XTable
      :data="rows"
      :columns="columns"
      row-key="id"
      :height="420"
      :pager="false"
      virtualized
      bordered
    />
  </main>
</template>

<style>
:root {
  color-scheme: light;
  font-family:
    'Segoe UI',
    system-ui,
    -apple-system,
    sans-serif;
  line-height: 1.5;
  color: #1f2937;
  background: #f3f4f6;
}
body { margin: 0; }
.page {
  max-width: 960px;
  margin: 0 auto;
  padding: 24px 16px 40px;
}
.hero { margin-bottom: 16px; }
.hero h1 { margin: 0 0 8px; font-size: 1.5rem; }
.hero p { margin: 0 0 8px; color: #4b5563; }
.links a { color: #2563eb; }
</style>
`,
  },
};
