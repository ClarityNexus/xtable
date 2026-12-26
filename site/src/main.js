import { createApp, h } from 'vue';
import { createI18n } from 'vue-i18n';
import { MotionPlugin } from '@vueuse/motion';
import { UI_ADAPTER_KEY } from '@claritynexus/shared';
import { registerTablePlugins } from '@claritynexus/xtable';
import '@claritynexus/shared/theme/index.css';
import { ConfigProvider } from 'antdv-next';
import antZhCN from 'antdv-next/locale/zh_CN';
import { ElConfigProvider } from 'element-plus';
import elementZhCN from 'element-plus/es/locale/lang/zh-cn';
import { NConfigProvider, zhCN as naiveZhCN } from 'naive-ui';

import sharedZhCN from '@claritynexus/shared/locales/zh-cn';
import sharedEnUS from '@claritynexus/shared/locales/en-us';
import tableZhCN from '@claritynexus/xtable/locales/zh-cn';
import tableEnUS from '@claritynexus/xtable/locales/en-us';
import {
  pluginLocaleMessages,
  tablePlugins,
} from '@clarity-site/optional-plugins';
import { bootstrapSceneHost } from '@clarity-site/optional-scenes';

import {
  createSiteUiComponent,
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

/** 为示例组件库提供中文本地化 */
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
                default: () =>
                  h(
                    NConfigProvider,
                    { locale: naiveZhCN },
                    { default: () => h(App) },
                  ),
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
  ['zh-cn', [sharedZhCN, tableZhCN, ...pluginLocaleMessages['zh-cn']]],
  ['en-us', [sharedEnUS, tableEnUS, ...pluginLocaleMessages['en-us']]],
]) {
  for (const message of messages)
    i18n.global.mergeLocaleMessage(locale, message);
}

const app = createApp(RootProviders);

const { adapter, componentNames } = useUiIntegration();

registerTablePlugins(app, tablePlugins);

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
  app.component(`Ui${name}`, createSiteUiComponent(name));
}

app.provide(UI_ADAPTER_KEY, adapter);

// 保持配置工厂分包，避免能力检查将全部合成素材打入入口主包
bootstrapSceneHost(sceneHost)
  .then(() => app.mount('#app'))
  .catch((error) => {
    document.getElementById('app').textContent =
      '场景能力检查失败，应用未启动。';
    console.error(error);
  });
