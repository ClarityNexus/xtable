import { createApp, h } from 'vue';
import { createI18n } from 'vue-i18n';
import { MotionPlugin } from '@vueuse/motion';
import { UI_ADAPTER_KEY } from '@clarity/shared';
import { registerTablePlugins } from '@clarity/xtable';
import { ExportPlugin } from '@clarity/plugin-export';
import { PivotPlugin } from '@clarity/plugin-pivot';
import { RangePlugin } from '@clarity/plugin-range';
import { FindPlugin } from '@clarity/plugin-find';
import { ConditionalFormatPlugin } from '@clarity/plugin-format';
import { SparklinePlugin } from '@clarity/plugin-sparkline';
import { MasterDetailPlugin } from '@clarity/plugin-master-detail';
import '@clarity/shared/theme/index.css';
import '@clarity/plugin-pivot/theme/index.css';
import '@clarity/plugin-range/theme/index.css';
import '@clarity/plugin-find/theme/index.css';
import '@clarity/plugin-format/theme/index.css';
import '@clarity/plugin-sparkline/theme/index.css';
import '@clarity/plugin-master-detail/theme/index.css';
import * as mdesign3 from 'mdesign3';
import { ElConfigProvider } from 'element-plus';
import elementZhCN from 'element-plus/es/locale/lang/zh-cn';

import sharedZhCN from '@clarity/shared/locales/zh-cn';
import sharedEnUS from '@clarity/shared/locales/en-us';
import tableZhCN from '@clarity/xtable/locales/zh-cn';
import tableEnUS from '@clarity/xtable/locales/en-us';
import exportZhCN from '@clarity/plugin-export/locales/zh-cn';
import exportEnUS from '@clarity/plugin-export/locales/en-us';
import pivotZhCN from '@clarity/plugin-pivot/locales/zh-cn';
import pivotEnUS from '@clarity/plugin-pivot/locales/en-us';
import rangeZhCN from '@clarity/plugin-range/locales/zh-cn';
import rangeEnUS from '@clarity/plugin-range/locales/en-us';
import findZhCN from '@clarity/plugin-find/locales/zh-cn';
import findEnUS from '@clarity/plugin-find/locales/en-us';
import formatZhCN from '@clarity/plugin-format/locales/zh-cn';
import formatEnUS from '@clarity/plugin-format/locales/en-us';

import {
  createUiAdapterComponent,
  useUiIntegration,
} from './hooks/use-ui-integration';
import App from './App.vue';

import 'mdesign3/theme-chalk/src/index.scss';
import 'element-plus/dist/index.css';

import './styles/theme.css';

import './styles/global.css';
import './styles/motion.css';
import './styles/table.scss';
import './styles/site.css';
import './styles/docs.css';

document.documentElement.dataset.motion = '';

/** 嵌套 Mdesign3 / Element Plus 配置提供者并挂载应用根 */
const RootProviders = {
  name: 'RootProviders',
  setup() {
    return () =>
      h(
        mdesign3.MdConfigProvider,
        { namespace: 'md' },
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

const { adapter } = useUiIntegration();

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
    '@clarity/shared',
    '@clarity/xtable',
    '@clarity/plugin-format',
    '@clarity/plugin-pivot',
  ],
  plugins: ['@clarity/plugin-format', '@clarity/plugin-pivot'],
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

for (const key of Object.keys(mdesign3).filter(
  (name) => name.startsWith('Md') && adapter[name.slice(2)]?.setup,
)) {
  const name = key.slice(2);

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
import('@clarity/manufacturing-scenes')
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
