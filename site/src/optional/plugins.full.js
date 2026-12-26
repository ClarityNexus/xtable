import { ExportPlugin } from '@claritynexus/plugin-export';
import { PivotPlugin } from '@claritynexus/plugin-pivot';
import { RangePlugin } from '@claritynexus/plugin-range';
import { FindPlugin } from '@claritynexus/plugin-find';
import { ConditionalFormatPlugin } from '@claritynexus/plugin-format';
import { SparklinePlugin } from '@claritynexus/plugin-sparkline';
import { MasterDetailPlugin } from '@claritynexus/plugin-master-detail';
import '@claritynexus/plugin-pivot/theme/index.css';
import '@claritynexus/plugin-range/theme/index.css';
import '@claritynexus/plugin-find/theme/index.css';
import '@claritynexus/plugin-format/theme/index.css';
import '@claritynexus/plugin-sparkline/theme/index.css';
import '@claritynexus/plugin-master-detail/theme/index.css';
import exportZhCN from '@claritynexus/plugin-export/locales/zh-cn';
import exportEnUS from '@claritynexus/plugin-export/locales/en-us';
import pivotZhCN from '@claritynexus/plugin-pivot/locales/zh-cn';
import pivotEnUS from '@claritynexus/plugin-pivot/locales/en-us';
import rangeZhCN from '@claritynexus/plugin-range/locales/zh-cn';
import rangeEnUS from '@claritynexus/plugin-range/locales/en-us';
import findZhCN from '@claritynexus/plugin-find/locales/zh-cn';
import findEnUS from '@claritynexus/plugin-find/locales/en-us';
import formatZhCN from '@claritynexus/plugin-format/locales/zh-cn';
import formatEnUS from '@claritynexus/plugin-format/locales/en-us';

/** 当前工作区已检出私有插件 */
export const pluginsAvailable = true;

/** 站点入口注册的表格插件 */
export const tablePlugins = [
  ExportPlugin,
  PivotPlugin,
  RangePlugin,
  FindPlugin,
  ConditionalFormatPlugin,
  SparklinePlugin,
  MasterDetailPlugin,
];

/** 插件文案，按语言并入站点 i18n */
export const pluginLocaleMessages = {
  'zh-cn': [exportZhCN, pivotZhCN, rangeZhCN, findZhCN, formatZhCN],
  'en-us': [exportEnUS, pivotEnUS, rangeEnUS, findEnUS, formatEnUS],
};
