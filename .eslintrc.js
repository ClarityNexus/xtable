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

const packageAliases = Object.fromEntries(
  packageNames.map((name) => [
    `@claritynexus/${name}`,
    resolvePackage(name, 'src'),
  ]),
);

module.exports = {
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
      },
      settings: {
        'import/resolver': {
          'eslint-import-resolver-custom-alias': {
            packages: ['site'],
            extensions: ['.js', '.jsx'],
            alias: {
              '@': './src',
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
                  'plugin-pivot',
                  'plugin-range',
                  'plugin-sparkline',
                ].map((name) => [
                  `@claritynexus/${name}/theme/index.css`,
                  resolvePackage(name, 'src/index.scss'),
                ]),
              ),
              ...packageAliases,
            },
          },
        },
      },
    },
  ],
};
