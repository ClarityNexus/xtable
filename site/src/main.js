import { createApp, h } from 'vue';
import { createI18n } from 'vue-i18n';
import { MotionPlugin } from '@vueuse/motion';
import { UI_ADAPTER_KEY } from '@claritynexus/shared';
import { registerTablePlugins } from '@claritynexus/xtable';
import { ExportPlugin } from '@claritynexus/plugin-export';
import { PivotPlugin } from '@claritynexus/plugin-pivot';
import { RangePlugin } from '@claritynexus/plugin-range';
import { FindPlugin } from '@claritynexus/plugin-find';
import { ConditionalFormatPlugin } from '@claritynexus/plugin-format';
import { SparklinePlugin } from '@claritynexus/plugin-sparkline';
import { MasterDetailPlugin } from '@claritynexus/plugin-master-detail';
import '@claritynexus/shared/theme/index.css';
import '@claritynexus/plugin-pivot/theme/index.css';
import '@claritynexus/plugin-range/theme/index.css';
import '@claritynexus/plugin-find/theme/index.css';
import '@claritynexus/plugin-format/theme/index.css';
import '@claritynexus/plugin-sparkline/theme/index.css';
import '@claritynexus/plugin-master-detail/theme/index.css';
import { ConfigProvider } from 'antdv-next';
import antZhCN from 'antdv-next/locale/zh_CN';
import { ElConfigProvider } from 'element-plus';
import elementZhCN from 'element-plus/es/locale/lang/zh-cn';

import sharedZhCN from '@claritynexus/shared/locales/zh-cn';
import sharedEnUS from '@claritynexus/shared/locales/en-us';
import tableZhCN from '@claritynexus/xtable/locales/zh-cn';
import tableEnUS from '@claritynexus/xtable/locales/en-us';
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

import {
  createUiAdapterComponent,
  useUiIntegration,
} from './hooks/use-ui-integration';
import App from './App.vue';

import 'element-plus/dist/index.css';

import './styles/theme.css';

import './styles/global.css';
import './styles/motion.css';
import './styles/table.scss';
import './styles/site.css';
import './styles/docs.css';
import './styles/plugins.css';

document.documentElement.dataset.motion = '';

/** 为两套示例组件提供中文本地化 */
const RootProviders = {
  name: 'RootProviders',
  setup() {
    return () =>
      h(
        ConfigProvider,
        { locale: antZhCN },
        {
          default: () =>
            h(
              ElConfigProvider,
              { locale: elementZhCN },
              {
                default: () => h(App),
              },
            ),
        },
      );
  },
};

const i18n = createI18n({
  legacy: false,
  locale: 'zh-cn',
  fallbackLocale: 'zh-cn',
  messages: {},
});

// 仅合并已启用包的消息；使用 i18n 深合并避免覆盖同一 table 命名空间
for (const [locale, messages] of [
  [
    'zh-cn',
    [
      sharedZhCN,
      tableZhCN,
      exportZhCN,
      pivotZhCN,
      rangeZhCN,
      findZhCN,
      formatZhCN,
    ],
  ],
  [
    'en-us',
    [
      sharedEnUS,
      tableEnUS,
      exportEnUS,
      pivotEnUS,
      rangeEnUS,
      findEnUS,
      formatEnUS,
    ],
  ],
]) {
  for (const message of messages)
    i18n.global.mergeLocaleMessage(locale, message);
}

const app = createApp(RootProviders);

const { adapter, componentNames } = useUiIntegration();

const loadingDirectives = new WeakMap();

app.directive('loading', {
  mounted(el, binding) {
    const directive = adapter.LoadingDirective;

    directive._context = app._context;
    loadingDirectives.set(el, directive);
    directive.mounted(el, binding);
  },
  updated(el, binding) {
    const previous = loadingDirectives.get(el);

    const directive = adapter.LoadingDirective;

    if (previous !== directive) {
      previous?.unmounted(el, binding);
      directive._context = app._context;
      loadingDirectives.set(el, directive);
      directive.mounted(el, binding);

      return;
    }

    directive.updated(el, binding);
  },
  unmounted(el, binding) {
    loadingDirectives.get(el)?.unmounted(el, binding);
    loadingDirectives.delete(el);
  },
});

registerTablePlugins(app, [
  ExportPlugin,
  PivotPlugin,
  RangePlugin,
  FindPlugin,
  ConditionalFormatPlugin,
  SparklinePlugin,
  MasterDetailPlugin,
]);

// 声明当前入口实际装配的能力；只检查装配，不代替各场景业务权限
const sceneHost = {
  packages: [
    '@claritynexus/shared',
    '@claritynexus/xtable',
    '@claritynexus/plugin-format',
    '@claritynexus/plugin-pivot',
  ],
  plugins: ['@claritynexus/plugin-format', '@claritynexus/plugin-pivot'],
  actions: ['setFilters', 'setSorts', 'setFormatRules', 'setPivot'],
  capabilities: [
    'controlled-config',
    'editing',
    'validation',
    'edit-history',
    'lazy-tree',
    'controlled-selection',
    'pivot-drilldown',
  ],
};

app.use(i18n);
app.use(MotionPlugin);

for (const name of componentNames) {
  app.component(
    `Ui${name}`,
    createUiAdapterComponent({
      name: `Ui${name}`,
      getComponent: () =>
        name === 'Select' ? adapter.StandardSelect : adapter[name],
    }),
  );
}

app.provide(UI_ADAPTER_KEY, adapter);

// 保持配置工厂分包，避免能力检查将全部合成素材打入入口主包
import('@claritynexus/manufacturing-scenes')
  .then(({ assertSceneHost }) => {
    for (const id of [
      'exception-board',
      'doc-line',
      'master-tree',
      'pivot-ask',
    ]) {
      assertSceneHost(id, sceneHost);
    }

    return app.mount('#app');
  })
  .catch((error) => {
    document.getElementById('app').textContent =
      '场景能力检查失败，应用未启动。';
    console.error(error);
  });
