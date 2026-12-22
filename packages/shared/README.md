# @claritynexus/shared

Clarity XTable 的共享基础设施，提供基础组件、虚拟滚动、DOM 工具、国际化与表格类型协议，不依赖核心表格或插件实现。本包不提供表格渲染入口。

## 功能

- 空状态、排版、浮层、提示、右键菜单与自定义滚动条。
- 双向虚拟滚动、触底加载、尺寸与可见性观察；`VirtualList` 支持 `rowEpoch` / `itemKey`，大数据请用 `shallowRef` 持有列表并在字段原地更新时 bump `rowEpoch`（等长换引用默认不重建全量行高索引）。
- 列键、数字格式、文本测量、滚动、剪贴板及动画工具。
- UI 适配器注入，以及核心和插件共用的类型协议。
- `zh-cn`、`en-us`、`it-it` 语言资源。

## 安装

```bash
pnpm add @claritynexus/shared@trial vue@^3.5.42 vue-i18n@^11.4.22
```

以上为消费端依赖配置；示例版本与当前仓库锁定一致，精确 peer 范围以本包 `package.json` 为准。本包已配置公开访问，是否可从所用 registry 安装仍取决于实际发行状态，见[快速开始 · 发行说明](../../README.md#-快速开始)。仓库内使用 `workspace:*` 引用共享包。核心、插件和应用应使用同一共享包实例，保证注入键和类型扩展一致。

## 快速开始

基础组件可独立使用，不必安装核心表格。以下示例使用无需 UI 适配器的空状态组件：

```vue
<script setup>
import { Empty } from '@claritynexus/shared';
import '@claritynexus/shared/theme/index.css';
</script>

<template>
  <Empty text="暂无记录" />
</template>
```

```js
import { getColumnKey } from '@claritynexus/shared';

const column = { prop: 'name', label: '名称' };
const key = getColumnKey(column);
```

`@claritynexus/shared/theme/index.css` 提供编译后的 CSS 和 `--clarity-xtable-*` 主题变量默认值。核心样式不包含共享组件样式，应用使用表格时须分别导入共享包和核心包的 `/theme/index.css`。Sass 源码入口为 `@claritynexus/shared/theme/src/index.scss`。主题模块 `var.scss` 和 `spreadsheet.scss` 仅提供 mixin，不自动输出 CSS，由各包 `index.scss` 显式调用 `var.theme`、`spreadsheet.theme` 并控制样式输出顺序。公共密度配置和 `tokens`、`scope` mixin 集中在共享 `var.scss`，也可通过 `@claritynexus/shared/theme/src/styles/spreadsheet.scss` 导入。浮层挂载到 `body` 时不自动继承表格局部祖先的主题变量。

Worker 与无 DOM 宿主通过 `@claritynexus/shared/services/row-feature-meta` 导入 `getRowFeatureMeta` / `setRowFeatureMeta`。此入口不加载组件或样式，与主入口使用同一份行身份注册表；不能通过主入口为 Worker 间接加载样式。

## 主要 API

### UI 适配器

需要宿主 UI 控件的功能通过 `useUI()` 读取适配器。未注入时会抛错，不会自动选择 UI 库。

| API | 说明 |
| --- | --- |
| `UI_ADAPTER_KEY` | 应用使用 `app.provide(UI_ADAPTER_KEY, adapter)` 注入，必须使用包导出的键 |
| `provideUiAdapter(adapter)` | 组件 `setup` 内使用的 Vue `provide` 封装，提供给后代组件 |
| `useUI()` | 在组件上下文读取适配器 |

适配器按实际功能提供 `Button`、`Input`、`InputNumber`、`Select`、`Checkbox`、`CheckboxGroup`、`Radio`、`Icon`、`Popover`、`FixedSizeList`、`Slider`、`Segmented`、`DatePicker`、`TimePicker`、`Loading` 和 `MessageBox.confirm`。运行时仅检查是否注入；按需接入时须保证所用功能的控件可用。组件需透传 attrs、事件和插槽；双向绑定使用 `modelValue` / `update:modelValue`，并按调用方需要提供 `change` 等事件。`Select` 还需支持 `options` 数据。`Loading` 接收 `loading` 并包装默认插槽；未提供时使用内置遮罩。

官方适配包见 `@claritynexus/ui-element-plus`、`@claritynexus/ui-antdv-next`、`@claritynexus/ui-naive-ui` 与 `@claritynexus/ui-mdesign3`。可运行的表格接入示例见 [核心快速开始](../xtable/README.md#快速开始)。

### 组件库接入

表格的分页、筛选、编辑和确认框由 UI 适配器提供。按项目已使用的组件库安装**一个**官方适配包，在 `app.mount` 之前注册，并导入共享包、核心包与适配包的主题样式。关闭分页也需要适配器。

| 组件库 | 适配包 | 额外样式 |
| --- | --- | --- |
| Antdv Next | `@claritynexus/ui-antdv-next` | 组件自行注入 |
| Element Plus | `@claritynexus/ui-element-plus` | `element-plus/dist/index.css` |
| Naive UI | `@claritynexus/ui-naive-ui` | 组件自行注入 |
| Mdesign3 | `@claritynexus/ui-mdesign3` | `mdesign3/dist/index.css` |

`uiAdapter` 会创建默认适配器，并通过 `UI_ADAPTER_KEY` 注入应用。需要改个别控件时，先 `createAdapter()`，再把结果作为 `app.use` 的第二个参数传入：

```js
import { createApp } from 'vue';
import { createAdapter, uiAdapter } from '@claritynexus/ui-antdv-next';
import App from './App.vue';

const adapter = createAdapter();
adapter.Button = MyButton;

const app = createApp(App);
app.use(uiAdapter, adapter);
app.mount('#app');
```

自行实现适配器时，按上一节协议提供控件，再使用 `app.provide(UI_ADAPTER_KEY, adapter)` 注入。

#### Antdv Next

```bash
pnpm add @claritynexus/xtable@trial @claritynexus/shared@trial @claritynexus/ui-antdv-next@trial vue@^3.5.42 vue-i18n@^11.4.22 antdv-next@^1.8.5
```

```js
import { createApp } from 'vue';
import { uiAdapter } from '@claritynexus/ui-antdv-next';
import '@claritynexus/shared/theme/index.css';
import '@claritynexus/xtable/theme/index.css';
import '@claritynexus/ui-antdv-next/theme/index.css';
import App from './App.vue';

const app = createApp(App);
app.use(uiAdapter);
app.mount('#app');
```

加载遮罩使用 Antdv `Spin`，确认框使用 `Modal.confirm`。[查看基础示例](/demos/data)，在「组件库」中选择 Antdv Next。

#### Element Plus

```bash
pnpm add @claritynexus/xtable@trial @claritynexus/shared@trial @claritynexus/ui-element-plus@trial vue@^3.5.42 vue-i18n@^11.4.22 element-plus@^2.14.7
```

```js
import { createApp } from 'vue';
import { uiAdapter } from '@claritynexus/ui-element-plus';
import 'element-plus/dist/index.css';
import '@claritynexus/shared/theme/index.css';
import '@claritynexus/xtable/theme/index.css';
import '@claritynexus/ui-element-plus/theme/index.css';
import App from './App.vue';

const app = createApp(App);
app.use(uiAdapter);
app.mount('#app');
```

需要导入 Element Plus 样式。加载遮罩使用 Element Plus 的 loading 指令。[查看基础示例](/demos/data)，在「组件库」中选择 Element Plus。

#### Naive UI

```bash
pnpm add @claritynexus/xtable@trial @claritynexus/shared@trial @claritynexus/ui-naive-ui@trial vue@^3.5.42 vue-i18n@^11.4.22 naive-ui@^2.45.3
```

```js
import { createApp } from 'vue';
import { uiAdapter } from '@claritynexus/ui-naive-ui';
import '@claritynexus/shared/theme/index.css';
import '@claritynexus/xtable/theme/index.css';
import '@claritynexus/ui-naive-ui/theme/index.css';
import App from './App.vue';

const app = createApp(App);
app.use(uiAdapter);
app.mount('#app');
```

加载遮罩使用 Naive `NSpin`。[查看基础示例](/demos/data)，在「组件库」中选择 Naive UI。

#### Mdesign3

```bash
pnpm add @claritynexus/xtable@trial @claritynexus/shared@trial @claritynexus/ui-mdesign3@trial vue@^3.5.42 vue-i18n@^11.4.22 mdesign3@^2.3.3
```

```js
import { createApp } from 'vue';
import { uiAdapter } from '@claritynexus/ui-mdesign3';
import 'mdesign3/dist/index.css';
import '@claritynexus/shared/theme/index.css';
import '@claritynexus/xtable/theme/index.css';
import '@claritynexus/ui-mdesign3/theme/index.css';
import App from './App.vue';

const app = createApp(App);
app.use(uiAdapter);
app.mount('#app');
```

需要导入 Mdesign3 样式。加载遮罩使用 Mdesign3 的 loading 指令。本站暂不提供 Mdesign3 在线示例。

### 组件

| 导出 | 说明 |
| --- | --- |
| `Empty` | 空状态，`text` 未指定时使用翻译文案 |
| `Typography`、`TypographyTitle`、`TypographyParagraph`、`TypographyLink`、`TypographyText` | 排版与文本展示 |
| `Popper`、`Tooltip` | 浮层定位、触发和 tooltip 语义封装 |
| `ContextMenu` | 右键菜单，支持子菜单 |
| `Scrollbar` | 双轴滚动条，与滚动容器并列放在相对定位的父容器中 |
| `A11yTag`、`SelectionFrame` | 无障碍辅助与选区边框 |

`Scrollbar.containerRef` 接收 DOM 引用对象；`contentSelectors` 指定需要观察尺寸变化的内容节点，`reverseHorizontalScrollbar` 将横向轨道置顶。

### 组合式函数

| 导出 | 说明 |
| --- | --- |
| `useVirtualScroll(options)` | 双向虚拟滚动，返回可见 `list`、行列窗口、滚动及测量方法 |
| `useInfiniteScroll(options)` | 返回 `isLoadingMore` 和 `handleInfiniteScroll`，管理触底加载锁 |
| `useSharedResizeObserver`、`useResizeObserver` | 尺寸观察 |
| `useIntersectionObserver` | 可见性观察 |
| `usePopper` | 浮层定位 |
| `onAppStateChange` | 应用状态监听 |
| `useLocale(messages?)` | 返回 `{ t }`，优先读取应用翻译，再使用本地和共享中文兜底 |

`useVirtualScroll` 的主要输入为 `wrapperRef`、响应式 `data`、可选 `rowEpoch` / `structureEpoch` / `getRowKey`、`isVirtualScrollY` / `isVirtualScrollX`、`itemHeight`、纵向像素 `buffer` 和横向列数 `columnBuffer`。必须指定 `scrollContainer`、`actualContainer`、`translateContainer` 选择器；纵向偏移写在内容容器的 `position: relative; top`（不用 `transform` 以免破坏 sticky，也不用 `margin` 以免撑高滚动区域）。可选 `pinnedPrefixCount` 表示表内始终渲染的顶部钉住行，`list` / `listStartY` 与偏移会跳过其高度。仅 `rowEpoch` 变化时刷新可见窗且不重建全量行高；等长换引用默认同内容路径，`structureEpoch` 变化才全量 `initRowFT`。宿主负责渲染 `list`，向 `onVirtualScroll` 传入滚动尺寸快照，并为行节点设置原始索引 `data-v-index`，在挂载和卸载时调用 `observeRowElement` / `unobserveRowElement`。它不是可直接放入模板的列表组件。

独立使用 `useInfiniteScroll` 时，宿主需在加载完成后管理 `isLoadingMore`；`infiniteDisabled` 变为 `true` 会清除加载锁。DOM 测量、滚动和观察能力需在浏览器环境中使用。

### 工具与类型

| 分类 | 主要导出 |
| --- | --- |
| 列键与标题 | `getColumnKey`、`getHeaderText`、`flattenLeafColumns`、`resolveLabelText` |
| 数字与属性 | `formatNumber`、`numberFormat`、`getPropValue` |
| 文本测量 | `createTextMeasurer`、`measureTextByDom`、`measureTextByCanvas`、`getCanvasContext`、`getMeasureDom`、`disposeMeasureDom` |
| DOM 与样式 | `getStyle`、`setStyle`、`removeStyle`、`getCssVariable`、`getPadding`、`stopPropagation` |
| 滚动 | `getScrollerContainer`、`getScrollTop`、`getOffsetTopDistance`、`getStickyElementHeightBeforeTarget`、`animateScrollTo` |
| 浮层 | `createPopper`、`maxWidth`、`createMaxWidthModifier`、`normalizeOffset`、`resolvePopperOptions` |
| 剪贴板 | `noteClipboard`、`readClipboard`、`writeClipboard` |
| 动画 | `rAF`、`cAF`、`easeInOutCubic`、`animateAll`、`playElementEnter`、`playElementExit`、`playElementsFlash`、`waitFrames`、`shouldSkipMotion`、`settleAnimation` |
| 数据结构与安装 | `FenwickTree`、`withInstall` |
| 常量与注入键 | `COLUMN_INDEX`、`COLUMN_KEY`、特殊列键、`SPECIAL_TYPE_KEYS`、`TABLE_COMPONENT_KEY`、`ELLIPSIS_STR`、动画时长常量 |
| 源码类型协议 | `TableColumn`、`TableProps`、`TableInstance`、`TablePlugin`、`TablePluginHooks`、`RowData`、`RowKey` |

`FenwickTree` 用于非负尺寸的前缀和与定位；更新和查询索引从 1 开始，`find` 返回零基索引，容量变化使用 `rebuild`。`utils/*` 为实际工具文件对应的独立 ESM/CJS 入口；组件和 hooks 从主入口导入，不提供任意源码深层导入。类型协议定义见 `src/types.ts`。

## 国际化

语言资源只包含共享组件文案，不包含核心或插件文案。以下为完整的应用注册示例：

```js
import { createApp } from 'vue';
import { createI18n } from 'vue-i18n';
import sharedEn from '@claritynexus/shared/locales/en-us';
import App from './App.vue';

const i18n = createI18n({
  legacy: false,
  locale: 'en-us',
  messages: { 'en-us': sharedEn },
});

const app = createApp(App);
app.use(i18n);
app.mount('#app');
```

`zh-cn`、`it-it` 使用相同的公开路径。语言入口为纯数据，不加载包运行时。使用其他包时，通过 `i18n.global.mergeLocaleMessage` 深合并各包消息，不使用顶层对象展开；应用覆盖文案最后合并。注册目标语言后，设置 `i18n.global.locale.value` 切换。

`vue-i18n` 是必需的 peer dependency（版本见 `package.json`），即使使用中文兜底也需安装模块。未安装 i18n 应用实例或找不到消息时，`useLocale` 使用本地及共享中文兜底，均缺失时返回消息键；不会自动合并或修改应用语言资源。

## 开发

在仓库根目录执行：

```bash
pnpm install
pnpm --filter @claritynexus/shared build
pnpm --filter @claritynexus/shared test
```

构建、类型支持状态与集成验证见[根 README](../../README.md#开发)。

## 许可

MIT，见 [LICENSE](./LICENSE) 和 [NOTICE.md](./NOTICE.md)。
