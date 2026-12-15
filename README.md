# Clarity XTable

Vue 3 高性能表格组件库，提供社区核心、共享基础设施与七个可选能力包。

## 包结构

| 包 | 说明 | 许可 |
| --- | --- | --- |
| `@claritynexus/shared` | 共享基础设施（虚拟滚动、DOM 工具、国际化、类型协议） | MIT |
| `@claritynexus/xtable` | 社区核心表格（双向虚拟滚动、树形、分组、编辑、排序筛选、列管理、键盘导航） | MIT |
| `@claritynexus/plugin-pivot` | 透视分析（十四聚合、派生分析、图表、下钻、远程协议） | CXCPL |
| `@claritynexus/plugin-export` | CSV 下载、XLSX 导入导出、打印 | CXCPL |
| `@claritynexus/plugin-range` | 区域框选（复制粘贴、填充、统计、图表） | CXCPL |
| `@claritynexus/plugin-find` | 查找替换 | CXCPL |
| `@claritynexus/plugin-format` | 条件格式（规则、数据条、色阶、图标集） | CXCPL |
| `@claritynexus/plugin-sparkline` | 单元格迷你图 | CXCPL |
| `@claritynexus/plugin-master-detail` | 主从表格（懒加载子表、实例内缓存） | CXCPL |

仓库另含私有工作区包，不发布到 npm：

| 路径 | 说明 |
| --- | --- |
| [`devkit/`](devkit/README.md)（`@claritynexus/devkit`） | 构建、测试、类型与交付校验工具，与 `packages/` 同级 |
| [`site/`](site/README.md) | 产品站点（文档、示例与浏览器验证宿主） |

## 安装

当前公共 npm 试发布范围仅限 MIT 核心包 `@claritynexus/shared` 与 `@claritynexus/xtable`（`trial` 标签，发布压缩包不含 sourcemap）。七个插件适用 CXCPL，**不能**从公共 npm 安装；授权后按约定私有渠道获取。试发布与正式审批见下文「发行状态」；价目与授权见 [docs/plugin-commercial-licensing.md](docs/plugin-commercial-licensing.md)。安装示例中的版本号与当前仓库锁定一致，精确 peer 范围以各包 `package.json` 为准。

```bash
pnpm add @claritynexus/xtable@trial @claritynexus/shared@trial vue@^3.5.42 vue-i18n@^11.4.22
```

## 快速开始

本地启动 `pnpm dev` 后，可通过顶栏「文档」或 `https://localhost:3100/docs/overview` 浏览接入指南、包 API 与插件文档，支持搜索、代码复制和示例跳转。文档内容直接复用各包 README，维护方式见 [站点文档](site/README.md#文档站)。

先按[核心快速开始](packages/xtable/README.md#快速开始)配置 UI 适配器、`loading` 指令与样式。即使关闭分页也需要 UI 适配器。在 `app.mount` 前导入核心样式：

```js
import '@claritynexus/shared/theme/index.css';
import '@claritynexus/xtable/theme/index.css';
```

```vue
<script setup>
import { XTable } from '@claritynexus/xtable';

const rows = [{ id: 1, name: '设备 A', amount: 120 }];
const columns = [
  { prop: 'name', label: '名称' },
  { prop: 'amount', label: '金额' },
];
</script>

<template>
  <XTable
    :data="rows"
    :columns="columns"
    row-key="id"
    :height="360"
    :pager="false"
  />
</template>
```

## 国际化

支持 `zh-cn`、`en-us`、`it-it` 三种语言。各包语言资源按职责独立提供，应用按需深合并，在同一应用的 `app.mount` 前执行：

```js
import { createI18n } from 'vue-i18n';
import sharedEn from '@claritynexus/shared/locales/en-us';
import tableEn from '@claritynexus/xtable/locales/en-us';

const i18n = createI18n({
  legacy: false,
  locale: 'en-us',
  messages: { 'en-us': {} },
});
for (const msg of [sharedEn, tableEn]) {
  i18n.global.mergeLocaleMessage('en-us', msg);
}
app.use(i18n);
```

工作区内若接入私有插件，再按需合并对应语言资源；sparkline、master-detail 无自有语言资源。详见各包 README。

## 开发

主仓只跟踪 `@claritynexus/shared` 与 `@claritynexus/xtable`。可选插件与制造场景为独立私有仓，按需 clone 到 `packages/`（目录名与仓库名一致）：

```bash
cd packages
git clone https://github.com/ClarityNexus/plugin-export.git
git clone https://github.com/ClarityNexus/plugin-find.git
git clone https://github.com/ClarityNexus/plugin-format.git
git clone https://github.com/ClarityNexus/plugin-master-detail.git
git clone https://github.com/ClarityNexus/plugin-pivot.git
git clone https://github.com/ClarityNexus/plugin-range.git
git clone https://github.com/ClarityNexus/plugin-sparkline.git
git clone https://github.com/ClarityNexus/manufacturing-scenes.git
cd ..
```

```bash
pnpm install           # 安装依赖
pnpm build             # 构建所有包的运行时产物
pnpm test              # 聚合单元测试（配置见 devkit）
pnpm verify:delivery   # 运行完整集成验证（含单元测试）
pnpm benchmark:pivot   # 各包另有 benchmark / benchmark:save / benchmark:check
```

类型契约维护在各包的 `src/types.ts` 和源码 JSDoc 中，跨包类型引用使用 `@claritynexus/shared/types` 等包路径。当前构建不生成类型声明，发布包尚未提供 TypeScript 类型入口。

`pnpm verify:consumer` 验证实际打包内容、插件独立安装、ESM/CJS 加载、样式及 Worker 执行，不包含 TypeScript 类型检查。

工作区工具集中在私有包 `@claritynexus/devkit`（目录 [`devkit/`](devkit/README.md)）：产品包通过 `@claritynexus/devkit/build`、`@claritynexus/devkit/config`、`@claritynexus/devkit/vitest/config` 等子路径接入；根脚本以 `node devkit/...` 调用校验工具。本地示例见 [`site/`](site/README.md)。

`verify:delivery` 包含包构建、单元测试、打包消费者、示例构建、浏览器测试和交付审计；工程验证通过不等于发布审批完成。

## 发行状态

仓库根包仍为私有 monorepo。`@claritynexus/shared` 与 `@claritynexus/xtable` 可走 `release:midea` / `release:npm`（`trial`），目标分别为 midea 私有源与 `https://registry.npmjs.org/`。七个商业插件仅可 `pnpm release:plugins:midea`（或各包 `release:midea`）发往 midea 私有源的 `trial` 标签，**禁止**公共 npm；`manufacturing-scenes` 仍不发布。消费方安装命令与 registry URL 见 [docs/plugin-commercial-licensing.md](docs/plugin-commercial-licensing.md)。脚本配置不证明已经发布或具备 registry 权限。发布压缩包通过 `files` 排除 `**/*.map`。

正式审批状态仍为 `pending`，beta、alpha、rc 和 release dry-run 脚本走正式审批校验，当前会被阻止。试发布不授予商业使用许可；不要绕过 [`devkit/verify/release-approval.mjs`](devkit/verify/release-approval.mjs)，也不要把裸 `pnpm publish` / `npm publish` 当作已验证的发布流程。发行脚本使用 `pnpm publish` 以改写 `workspace:*`，并涉及版本、提交、标签和推送，执行前需另行确认授权。

## 许可

- `@claritynexus/shared` — MIT，见 [packages/shared/LICENSE](packages/shared/LICENSE)
- `@claritynexus/xtable` — MIT，见 [packages/xtable/LICENSE](packages/xtable/LICENSE)
- 七个插件与制造场景附加包适用 **CXCPL v1**；全文见 [docs/licenses/COMMERCIAL-PLUGIN-LICENSE.md](docs/licenses/COMMERCIAL-PLUGIN-LICENSE.md)，价目见 [docs/plugin-commercial-licensing.md](docs/plugin-commercial-licensing.md)，订单 / 部署加购见 [docs/sales/](docs/sales/README.md)，密钥操作见 [docs/plugin-license-ops.md](docs/plugin-license-ops.md)。各包短许可与权属见例如 [export LICENSE](packages/plugin-export/LICENSE) 与 [NOTICE.md](packages/plugin-export/NOTICE.md)。建议价为上市价，正式以订单或约定为准；不构成已批准的公共 npm 发布。
