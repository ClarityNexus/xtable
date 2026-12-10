# Clarity XTable

Vue 3 高性能表格组件库，提供社区核心、共享基础设施与七个可选能力包。

## 包结构

| 包 | 说明 | 许可 |
| --- | --- | --- |
| `@clarity/shared` | 共享基础设施（虚拟滚动、DOM 工具、国际化、类型协议） | MIT |
| `@clarity/xtable` | 社区核心表格（双向虚拟滚动、树形、分组、编辑、排序筛选、列管理、键盘导航） | MIT |
| `@clarity/plugin-pivot` | 透视分析（十四聚合、派生分析、图表、下钻、远程协议） | UNLICENSED |
| `@clarity/plugin-export` | CSV 下载、XLSX 导入导出、打印 | UNLICENSED |
| `@clarity/plugin-range` | 区域框选（复制粘贴、填充、统计、图表） | UNLICENSED |
| `@clarity/plugin-find` | 查找替换 | UNLICENSED |
| `@clarity/plugin-format` | 条件格式（规则、数据条、色阶、图标集） | UNLICENSED |
| `@clarity/plugin-sparkline` | 单元格迷你图 | UNLICENSED |
| `@clarity/plugin-master-detail` | 主从表格（懒加载子表、实例内缓存） | MIT |

仓库另含私有工作区包，不发布到 npm：

| 路径 | 说明 |
| --- | --- |
| [`devkit/`](devkit/README.md)（`@clarity/devkit`） | 构建、测试、类型与交付校验工具，与 `packages/` 同级 |
| [`playground/`](playground/README.md) | 本地示例与浏览器验证宿主 |

## 安装

以下为消费端依赖配置；九个库包均配置 `publishConfig.access: 'public'`，但能否安装仍取决于所用包源与实际发行状态，不代表已在公共 npm 发布。试发布与正式审批的区别见下文。安装示例中的版本号与当前仓库锁定一致，精确 peer 范围以各包 `package.json` 为准。

```bash
pnpm add @clarity/xtable @clarity/shared vue@3.5.14 vue-i18n@11.4.13
# 按需安装插件
pnpm add @clarity/plugin-pivot @clarity/plugin-export
```

## 快速开始

本地启动 `pnpm dev` 后，可通过顶栏「文档」或 `https://localhost:3100/#/docs/overview` 浏览接入指南、包 API 与插件文档，支持搜索、代码复制和示例跳转。文档内容直接复用各包 README，维护方式见 [Playground 文档站](playground/README.md#文档站)。

先按[核心快速开始](packages/xtable/README.md#快速开始)配置 UI 适配器、`loading` 指令与样式。即使关闭分页也需要 UI 适配器。以下注册片段接续该入口，在 `app.mount` 前执行：

```js
import { registerTablePlugins } from '@clarity/xtable';
import { PivotPlugin } from '@clarity/plugin-pivot';
import { ExportPlugin } from '@clarity/plugin-export';
import '@clarity/shared/theme/index.css';
import '@clarity/xtable/theme/index.css';
import '@clarity/plugin-pivot/theme/index.css';

registerTablePlugins(app, [PivotPlugin, ExportPlugin]);
```

```vue
<script setup>
import { XTable } from '@clarity/xtable';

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
import sharedEn from '@clarity/shared/locales/en-us';
import tableEn from '@clarity/xtable/locales/en-us';
import pivotEn from '@clarity/plugin-pivot/locales/en-us';
import exportEn from '@clarity/plugin-export/locales/en-us';

const i18n = createI18n({
  legacy: false,
  locale: 'en-us',
  messages: { 'en-us': {} },
});
for (const msg of [sharedEn, tableEn, pivotEn, exportEn]) {
  i18n.global.mergeLocaleMessage('en-us', msg);
}
app.use(i18n);
```

export、find、range、format 有独立语言资源，需按需导入；sparkline、master-detail 无自有语言资源。详见各包 README。

## 开发

主仓只跟踪 `@clarity/shared` 与 `@clarity/xtable`。可选插件与制造场景为独立私有仓，按需 clone 到 `packages/`（目录名与仓库名一致）：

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

类型契约维护在各包的 `src/types.ts` 和源码 JSDoc 中，跨包类型引用使用 `@clarity/shared/types` 等包路径。当前构建不生成类型声明，发布包尚未提供 TypeScript 类型入口。

`pnpm verify:consumer` 验证实际打包内容、插件独立安装、ESM/CJS 加载、样式及 Worker 执行，不包含 TypeScript 类型检查。

工作区工具集中在私有包 `@clarity/devkit`（目录 [`devkit/`](devkit/README.md)）：产品包通过 `@clarity/devkit/build`、`@clarity/devkit/config`、`@clarity/devkit/vitest/config` 等子路径接入；根脚本以 `node devkit/...` 调用校验工具。本地示例见 [`playground/`](playground/README.md)。

`verify:delivery` 包含包构建、单元测试、打包消费者、示例构建、浏览器测试和交付审计；工程验证通过不等于发布审批完成。

## 发行状态

九个库包已移除 `private`，仓库根包仍为私有 monorepo。`release:midea` / `release:npm` 配置为 `trial` 标签试发布，目标分别为 `https://npm.midea.com/repository/infra` 和 `https://registry.npmjs.org/`；脚本配置不证明已经发布或具备 registry 权限。

正式审批状态仍为 `pending`，beta、alpha、rc 和 release dry-run 脚本走正式审批校验，当前会被阻止。试发布不授予商业使用许可；不要绕过 [`devkit/verify/release-approval.mjs`](devkit/verify/release-approval.mjs)，也不要把裸 `pnpm publish` / `npm publish` 当作已验证的发布流程。发行脚本使用 `pnpm publish` 以改写 `workspace:*`，并涉及版本、提交、标签和推送，执行前需另行确认授权。

## 许可

- `@clarity/shared` — MIT，见 [packages/shared/LICENSE](packages/shared/LICENSE)
- `@clarity/xtable` — MIT，见 [packages/xtable/LICENSE](packages/xtable/LICENSE)
- `@clarity/plugin-master-detail` — MIT，见 [packages/plugin-master-detail/LICENSE](packages/plugin-master-detail/LICENSE)
- 其余六个插件为 UNLICENSED，公开访问的发布配置不改变许可；许可与权属说明见各包的 `LICENSE` 和 `NOTICE.md`，例如 [export LICENSE](packages/plugin-export/LICENSE) 与 [NOTICE.md](packages/plugin-export/NOTICE.md)。
