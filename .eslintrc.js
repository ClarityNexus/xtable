const packageNames = [
  'shared',
  'xtable',
  'ui-element-plus',
  'ui-antdv-next',
  'ui-naive-ui',
  'ui-mdesign3',
  'plugin-export',
  'plugin-find',
  'plugin-format',
  'plugin-master-detail',
  'plugin-pivot',
  'plugin-range',
  'plugin-sparkline',
];

const packageDirectories = require('./devkit/package-directories.json');

const resolvePackage = (name, ...parts) =>
  require('path').resolve(
    __dirname,
    'packages',
    packageDirectories[name] || name,
    ...parts,
  );

const { existsSync } = require('fs');

const sitePluginsReady = [
  'plugin-export',
  'plugin-find',
  'plugin-format',
  'plugin-master-detail',
  'plugin-pivot',
  'plugin-range',
  'plugin-sparkline',
].every((name) => existsSync(resolvePackage(name, 'package.json')));

const siteScenesReady =
  sitePluginsReady &&
  existsSync(resolvePackage('manufacturing-scenes', 'package.json'));

const optionalSiteModule = (name, available) =>
  require('path').resolve(
    __dirname,
    'site/src/optional',
    `${name}.${available ? 'full' : 'stub'}.js`,
  );

const packageAliases = Object.fromEntries(
  packageNames.map((name) => [
    `@claritynexus/${name}`,
    resolvePackage(name, 'src'),
  ]),
);

module.exports = {
  ignorePatterns: [
    ...(sitePluginsReady
      ? []
      : [
          'site/src/optional/plugins.full.js',
          'site/src/optional/demos.full.js',
          'site/src/components/pivot.vue',
          'site/src/components/pivot-views.vue',
          'site/src/components/pivot-remote.vue',
          'site/src/components/pivot-grouping.vue',
          'site/src/components/master-detail.vue',
        ]),
    ...(siteScenesReady
      ? []
      : [
          'site/src/optional/docs.full.js',
          'site/src/optional/scenes.full.js',
          'site/src/scenes/exception-board.vue',
          'site/src/scenes/doc-line.vue',
          'site/src/scenes/master-tree.vue',
          'site/src/scenes/pivot-ask.vue',
          'site/src/scenes/exception-import.vue',
          'site/src/scenes/import-xlsx.js',
        ]),
  ],
  extends: [
    '@midea-infra/eslint-config/vue3',
    /** ==== @vue/eslint-config-prettier ==== */
    '@vue/eslint-config-prettier',
    // Turn on prettier rules
    /** ==== eslint-config-prettier ==== */
    'plugin:prettier/recommended',
  ],
  globals: {
    globalThis: 'readonly',
  },
  rules: {
    'guard-for-in': 'off',
    'no-await-in-loop': 'off',
    'no-bitwise': 'off',
    'no-param-reassign': 'off',
    'no-restricted-syntax': 'off',
    'security/detect-object-injection': 'off',
  },
  settings: {
    polyfills: [
      'DecompressionStream',
      'AbortController',
      'IntersectionObserver',
      'ResizeObserver',
      'navigator.clipboard',
      'queueMicrotask',
    ],
  },
  overrides: [
    {
      files: ['packages/**/*'],
      settings: {
        'import/resolver': {
          'eslint-import-resolver-custom-alias': {
            packages: ['packages/*', 'packages/ui/*'],
            extensions: ['.js', '.jsx'],
            alias: {
              '@': './src',
              '@claritynexus/shared/theme/index.css': resolvePackage(
                'shared',
                'src/index.scss',
              ),
              ...packageAliases,
            },
          },
        },
      },
    },
    {
      files: ['packages/**/__tests__/**'],
      settings: {
        'import/resolver': {
          'eslint-import-resolver-custom-alias': {
            packages: ['packages/*', 'packages/ui/*'],
            extensions: ['.js', '.jsx'],
            alias: {
              ...Object.fromEntries(
                packageNames.flatMap((name) => [
                  [
                    `@claritynexus/${name}/internal`,
                    resolvePackage(name, 'src'),
                  ],
                  [
                    `@claritynexus/${name}/theme/index.css`,
                    resolvePackage(name, 'src/index.scss'),
                  ],
                  [
                    `@claritynexus/${name}/utils`,
                    resolvePackage(name, 'src/public'),
                  ],
                ]),
              ),
              ...packageAliases,
            },
          },
        },
      },
    },
    {
      // 布局几何禁止读 getResizableWidth；提交宽仅用于 commit/API
      files: [
        'packages/xtable/src/hooks/use-column-viewport.js',
        'packages/xtable/src/hooks/use-column-render.js',
        'packages/xtable/src/hooks/use-column-cache.js',
        'packages/xtable/src/hooks/use-column-auto-widths.js',
        'packages/xtable/src/utils/column-fixed.js',
        'packages/xtable/src/utils/column-viewport-window.js',
        'packages/xtable/src/utils/column-measure.js',
        'packages/xtable/src/utils/header.js',
      ],
      rules: {
        'no-restricted-syntax': [
          'error',
          {
            selector: "Identifier[name='getResizableWidth']",
            message:
              '布局几何请用 getLayoutWidth / layoutWidths，不要读 getResizableWidth',
          },
        ],
      },
    },
    {
      files: ['site/**/*'],
      rules: {
        'max-lines': 'off',
        'import/no-extraneous-dependencies': [
          'error',
          { optionalDependencies: true },
        ],
      },
      settings: {
        'import/resolver': {
          'eslint-import-resolver-custom-alias': {
            packages: ['site'],
            extensions: ['.js', '.jsx'],
            alias: {
              '@': './src',
              '@clarity-site/optional-plugins': optionalSiteModule(
                'plugins',
                sitePluginsReady,
              ),
              '@clarity-site/optional-docs': optionalSiteModule(
                'docs',
                sitePluginsReady && siteScenesReady,
              ),
              '@clarity-site/optional-demos': optionalSiteModule(
                'demos',
                sitePluginsReady,
              ),
              '@clarity-site/optional-scenes': optionalSiteModule(
                'scenes',
                siteScenesReady,
              ),
              'antdv-next/locale/zh_CN': require('path').resolve(
                __dirname,
                'site/node_modules/antdv-next/dist/locale/zh_CN.js',
              ),
              ...Object.fromEntries([
                [
                  './overview.md?raw',
                  require('path').resolve(
                    __dirname,
                    'site/src/docs/overview.md',
                  ),
                ],
                ...[
                  'guide-start',
                  'guide-pager',
                  'guide-selection',
                  'guide-edit',
                  'guide-virtual',
                  'guide-tree',
                  'guide-remote',
                  'guide-plugins',
                  'column-headers',
                  'column-groups',
                  'column-hiding',
                  'column-adding',
                  'column-moving',
                  'column-freezing',
                  'column-widths',
                  'column-summary',
                  'column-virtualization',
                  'column-filter',
                  'row-headers',
                  'row-tree',
                  'row-selection',
                  'row-moving',
                  'row-freezing',
                  'row-height',
                  'row-virtualization',
                  'row-sorting',
                  'row-pagination',
                  'row-identity',
                  'row-grouping',
                  'row-expand',
                  'cell-merge',
                  'cell-align',
                  'cell-readonly',
                  'cell-format',
                  'cell-overflow',
                  'cell-renderer',
                  'cell-editor',
                  'cell-validator',
                  'server-remote',
                  'data-binding',
                  'data-events',
                  'data-undo',
                  'menu-context',
                  'menu-keyboard',
                  'install',
                  'instance',
                  'config-options',
                  'grid-size',
                  'layout-slots',
                  'theme',
                  'language',
                  'row-adding',
                  'data-saving',
                  'data-controlled',
                  'row-infinite',
                  'server-filter',
                  'cell-editors',
                  'plugin-custom',
                  'plugin-guide-export',
                  'plugin-guide-find',
                  'plugin-guide-format',
                  'plugin-guide-range',
                  'plugin-guide-sparkline',
                  'plugin-guide-master-detail',
                  'plugin-guide-pivot',
                  'changelog',
                ].map((name) => [
                  `./${name}.md?raw`,
                  require('path').resolve(
                    __dirname,
                    `site/src/docs/${name}.md`,
                  ),
                ]),
                [
                  './licensing.md?raw',
                  require('path').resolve(
                    __dirname,
                    'site/src/docs/licensing.md',
                  ),
                ],
                [
                  './cxcpl.md?raw',
                  require('path').resolve(__dirname, 'site/src/docs/cxcpl.md'),
                ],
                ...[...packageNames, 'manufacturing-scenes'].map((name) => [
                  `@claritynexus/${name}/README.md?raw`,
                  resolvePackage(name, 'README.md'),
                ]),
                [
                  '@claritynexus/shared/types.ts?raw',
                  resolvePackage('shared', 'src/types.ts'),
                ],
                [
                  '@claritynexus/xtable/types.ts?raw',
                  resolvePackage('xtable', 'src/types.ts'),
                ],
                [
                  '@claritynexus/xtable/interface?raw',
                  resolvePackage('xtable', 'src/interface.js'),
                ],
                [
                  '@claritynexus/xtable/emits?raw',
                  resolvePackage('xtable', 'src/emits.js'),
                ],
              ]),
              ...Object.fromEntries(
                ['xtable', 'plugin-pivot', 'plugin-export'].map((name) => [
                  `@claritynexus/${name}/utils`,
                  resolvePackage(name, 'src/public'),
                ]),
              ),
              ...Object.fromEntries(
                [
                  'shared',
                  'plugin-find',
                  'plugin-format',
                  'plugin-master-detail',
                  'plugin-pivot',
                  'plugin-range',
                  'plugin-sparkline',
                ].map((name) => [
                  `@claritynexus/${name}/theme/index.css`,
                  resolvePackage(name, 'src/index.scss'),
                ]),
              ),
              '@claritynexus/manufacturing-scenes': resolvePackage(
                'manufacturing-scenes',
                'src',
              ),
              ...packageAliases,
            },
          },
        },
      },
    },
  ],
};
