import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  writeFileSync,
  readFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';

/**
 * 发布包校验使用的消费端路径及依赖上下文
 * @typedef {object} PackageVerificationContext
 * @property {string} root 工作区根目录的绝对路径
 * @property {string} consumer 安装全部待验证发布包的临时目录
 * @property {string | undefined} pluginConsumer 不安装核心表格包的插件消费端目录，体积模式下未创建
 * @property {string | undefined} sharedConsumer 仅安装共享包的消费端目录，体积模式下未创建
 * @property {{directory: string, domain: string, exportName: string}[]} isolatedPlugins 每次仅安装一个插件的消费端
 * @property {string[]} domains 六个可选插件的目录后缀，顺序与 pluginNames 对应
 * @property {string[]} pluginNames 六个可选插件的导出名前缀
 * @property {string[]} localePackages 提供语言包子路径的包目录名称
 * @property {string} imports 六个可选插件的导入语句
 * @property {string} pluginImports 包含主从插件在内的七个插件导入语句
 * @property {string} pluginValues 七个插件导出标识符组成的逗号分隔片段
 * @property {Record<string, string>} dependencies 消费端依赖版本或本地发布压缩包地址
 */

/**
 * 完整模式的校验上下文，独立消费端均已安装完成
 * @typedef {PackageVerificationContext & {pluginConsumer: string, sharedConsumer: string}} InstalledVerificationContext
 */

/**
 * 校验发布压缩包内容并安装隔离消费端，完整模式额外复制 UI 适配器夹具
 * @param {{root: string, mode: 'size' | 'full'}} options - 工作区根目录及校验模式
 * @returns {PackageVerificationContext} 临时消费端路径、插件导入片段及依赖信息
 */
export function prepare({ root, mode }) {
  const sharedVersion = JSON.parse(
    readFileSync(resolve(root, 'packages/shared/package.json'), 'utf8'),
  ).version;
  const consumer = mkdtempSync(resolve(tmpdir(), 'clarity-consumer-'));
  const isolatedPlugins = [];
  const domains = ['pivot', 'range', 'find', 'format', 'sparkline', 'export'];
  const pluginNames = [
    'Pivot',
    'Range',
    'Find',
    'ConditionalFormat',
    'Sparkline',
    'Export',
  ];
  const localePackages = [
    'shared',
    'xtable',
    'plugin-pivot',
    'plugin-range',
    'plugin-find',
    'plugin-format',
    'plugin-export',
  ];
  const imports = domains
    .map(
      (domain, index) =>
        `import { ${pluginNames[index]}Plugin } from '@claritynexus/plugin-${domain}';`,
    )
    .join('\n');
  const pluginImports = `${imports}\nimport {MasterDetailPlugin} from '@claritynexus/plugin-master-detail';`;
  const pluginValues = `${pluginNames.map((name) => `${name}Plugin`).join(',')},MasterDetailPlugin`;
  const dependencies = {
    vue: JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'))
      .dependencies.vue,
    'vue-i18n': '11.4.13',
  };

  console.log(`[consumer] Isolated project: ${consumer}`);
  for (const folder of [
    'shared',
    'xtable',
    ...domains.map((domain) => `plugin-${domain}`),
    'plugin-master-detail',
  ]) {
    const output = execFileSync(
      'npm',
      ['pack', '--ignore-scripts', '--json', '--pack-destination', consumer],
      {
        cwd: resolve(root, 'packages', folder),
        encoding: 'utf8',
      },
    );
    const [packed] = JSON.parse(output);
    const metadata = JSON.parse(
      readFileSync(resolve(root, 'packages', folder, 'package.json'), 'utf8'),
    );
    if (folder !== 'shared') {
      assert.equal(
        metadata.peerDependencies['@claritynexus/shared'],
        sharedVersion,
        `${folder} must declare the tested shared release version`,
      );
    }

    assert.ok(
      packed.files.some(
        (file) => file.path === metadata.module.replace(/^\.\//, ''),
      ),
    );
    assert.ok(
      packed.files.some(
        (file) => file.path === metadata.main.replace(/^\.\//, ''),
      ),
    );
    assert.ok(packed.files.some((file) => file.path === 'LICENSE'));
    assert.ok(packed.files.some((file) => file.path === 'NOTICE.md'));
    assert.ok(!packed.files.some((file) => file.path.startsWith('src/')));
    if (metadata.style) {
      assert.equal(metadata.style, './theme/index.css');
      assert.equal(metadata.exports['./theme/*'], './theme/*');
      for (const path of ['theme/index.css', 'theme/src/index.scss']) {
        assert.ok(
          packed.files.some((file) => file.path === path),
          `${folder} missing ${path}`,
        );
      }
      assert.ok(
        !packed.files.some(
          (file) =>
            file.path.endsWith('.css') && !file.path.startsWith('theme/'),
        ),
        `${folder} CSS must only be published in theme/`,
      );
    }
    if (['shared', 'xtable', 'plugin-pivot'].includes(folder)) {
      // 多入口构建可能把依赖移入共享 chunk，验证完整发布图而不是单个入口
      const esmModules = packed.files.filter((file) =>
        /^es\/.*\.mjs$/.test(file.path),
      );
      const cjsModules = packed.files.filter((file) =>
        /^cjs\/.*\.js$/.test(file.path),
      );
      assert.ok(esmModules.length > 0, `${folder} has no packed ESM modules`);
      assert.ok(cjsModules.length > 0, `${folder} has no packed CJS modules`);
      let externalLodash = false;
      for (const file of esmModules) {
        const source = readFileSync(
          resolve(root, 'packages', folder, file.path),
          'utf8',
        );
        externalLodash ||= /(?:from\s+|import\s*)["']lodash-es["']/.test(
          source,
        );
        // Rolldown 不为纯再导出门面 chunk 生成 sourcemap；存在时仍校验未内联 lodash-es
        const mapPath = resolve(root, 'packages', folder, `${file.path}.map`);
        if (existsSync(mapPath)) {
          const sourcemap = JSON.parse(readFileSync(mapPath, 'utf8'));
          assert.ok(
            !sourcemap.sources.some((source) =>
              /node_modules[\\/]lodash-es[\\/]/.test(source),
            ),
            `${folder}/${file.path}.map ESM embeds lodash-es`,
          );
        }
      }
      assert.ok(
        externalLodash,
        `${folder} ESM graph does not externalize lodash-es`,
      );
      assert.ok(
        !packed.files.some((entry) => entry.path.endsWith('.map')),
        `${folder} must not publish sourcemaps`,
      );
      for (const file of cjsModules) {
        const source = readFileSync(
          resolve(root, 'packages', folder, file.path),
          'utf8',
        );
        assert.ok(
          !/require\(\s*["'](?:lodash-es|@vueuse\/[^"']+)["']\s*\)/.test(
            source,
          ),
          `${folder}/${file.path} CJS requires an ESM-only dependency`,
        );
      }
    }
    if (localePackages.includes(folder)) {
      for (const locale of ['zh-cn', 'en-us', 'it-it']) {
        for (const path of [
          `es/locales/${locale}.mjs`,
          `cjs/locales/${locale}.js`,
        ]) {
          assert.ok(
            packed.files.some((file) => file.path === path),
            `${folder} missing ${path}`,
          );
          const source = readFileSync(
            resolve(root, 'packages', folder, path),
            'utf8',
          );
          assert.ok(
            !/(?:from\s*|import\s*|require\s*\()['"]@claritynexus\//.test(
              source,
            ),
            `${folder} locale imports another package`,
          );
        }
      }
    }
    if (folder === 'shared') {
      assert.equal(metadata.peerDependencies['vue-i18n'], '11.4.13');
      assert.equal(metadata.dependencies['vue-i18n'], undefined);
      assert.ok(packed.files.some((file) => file.path === 'umd/index.js'));
      assert.equal(metadata.exports['./styles/density.scss'], undefined);
      assert.equal(metadata.exports['./utils/*'].import, './es/utils/*.mjs');
      assert.equal(metadata.exports['./utils/*'].require, './cjs/utils/*.js');
      for (const util of [
        'browser',
        'clipboard',
        'column-key',
        'dom',
        'fenwick-tree',
        'get',
        'measure',
        'motion',
        'number-format',
        'raf',
        'style',
        'with-install',
      ]) {
        for (const path of [`es/utils/${util}.mjs`, `cjs/utils/${util}.js`]) {
          assert.ok(
            packed.files.some((file) => file.path === path),
            `shared missing ${path}`,
          );
        }
      }
    }
    if (folder === 'xtable') {
      const css = readFileSync(
        resolve(root, 'packages/xtable/theme/index.css'),
        'utf8',
      );
      for (const selector of [
        '.clarity-typography',
        '.clarity-xtable--context-menu',
        '.clarity-xtable--selection-frame',
        '.clarity-xtable--scrollbar-v-track',
      ])
        assert.ok(
          !css.includes(`${selector}{`),
          `Core duplicated shared style ${selector}`,
        );
      assert.ok(
        !readFileSync(
          resolve(root, 'packages/xtable/theme/src/index.scss'),
          'utf8',
        ).includes('shared/src'),
      );
    }
    dependencies[metadata.name] = `file:${resolve(consumer, packed.filename)}`;
  }
  writeFileSync(resolve(consumer, '.npmrc'), 'auto-install-peers=false\n');
  writeFileSync(
    resolve(consumer, 'package.json'),
    JSON.stringify(
      {
        name: 'clarity-isolated-consumer',
        private: true,
        type: 'module',
        dependencies,
        devDependencies: {
          vite: '5.4.19',
          jsdom: '25.0.1',
        },
      },
      null,
      2,
    ),
  );
  execFileSync('pnpm', ['install', '--prefer-offline', '--ignore-scripts'], {
    cwd: consumer,
    stdio: 'inherit',
  });

  let pluginConsumer;
  let sharedConsumer;
  if (mode !== 'size') {
    pluginConsumer = mkdtempSync(resolve(tmpdir(), 'clarity-plugin-consumer-'));
    writeFileSync(
      resolve(pluginConsumer, '.npmrc'),
      'auto-install-peers=false\n',
    );
    writeFileSync(
      resolve(pluginConsumer, 'package.json'),
      JSON.stringify({
        name: 'clarity-isolated-plugin-consumer',
        private: true,
        type: 'module',
        dependencies: Object.fromEntries(
          Object.entries(dependencies).filter(
            ([name]) => name !== '@claritynexus/xtable',
          ),
        ),
        devDependencies: {
          vite: '5.4.19',
          jsdom: '25.0.1',
        },
      }),
    );
    execFileSync('pnpm', ['install', '--prefer-offline', '--ignore-scripts'], {
      cwd: pluginConsumer,
      stdio: 'inherit',
    });
    assert.ok(
      !existsSync(resolve(pluginConsumer, 'node_modules/@claritynexus/xtable')),
    );
    execFileSync(
      'node',
      [
        '--input-type=module',
        '-e',
        `import assert from 'node:assert/strict'; assert.throws(() => import.meta.resolve('@claritynexus/xtable'), {code:'ERR_MODULE_NOT_FOUND'});`,
      ],
      { cwd: pluginConsumer, stdio: 'inherit' },
    );
    sharedConsumer = mkdtempSync(resolve(tmpdir(), 'clarity-shared-consumer-'));
    writeFileSync(
      resolve(sharedConsumer, '.npmrc'),
      'auto-install-peers=false\n',
    );
    writeFileSync(
      resolve(sharedConsumer, 'package.json'),
      JSON.stringify({
        name: 'clarity-isolated-shared-consumer',
        private: true,
        type: 'module',
        dependencies: {
          vue: dependencies.vue,
          'vue-i18n': dependencies['vue-i18n'],
          '@claritynexus/shared': dependencies['@claritynexus/shared'],
        },
        devDependencies: {
          vite: '5.4.19',
          jsdom: '25.0.1',
        },
      }),
    );
    execFileSync('pnpm', ['install', '--prefer-offline', '--ignore-scripts'], {
      cwd: sharedConsumer,
      stdio: 'inherit',
    });
    assert.ok(
      !existsSync(resolve(sharedConsumer, 'node_modules/@claritynexus/xtable')),
    );
    for (const [domain, exportName] of [
      ...domains.map((domain, index) => [
        domain,
        `${pluginNames[index]}Plugin`,
      ]),
      ['master-detail', 'MasterDetailPlugin'],
    ]) {
      const directory = mkdtempSync(
        resolve(tmpdir(), `clarity-${domain}-consumer-`),
      );
      const name = `@claritynexus/plugin-${domain}`;
      writeFileSync(resolve(directory, '.npmrc'), 'auto-install-peers=false\n');
      writeFileSync(
        resolve(directory, 'package.json'),
        JSON.stringify({
          name: `clarity-isolated-${domain}-consumer`,
          private: true,
          type: 'module',
          dependencies: {
            vue: dependencies.vue,
            'vue-i18n': dependencies['vue-i18n'],
            '@claritynexus/shared': dependencies['@claritynexus/shared'],
            [name]: dependencies[name],
          },
          devDependencies: {
            vite: '5.4.19',
            jsdom: '25.0.1',
          },
        }),
      );
      execFileSync(
        'pnpm',
        ['install', '--prefer-offline', '--ignore-scripts'],
        {
          cwd: directory,
          stdio: 'inherit',
        },
      );
      const installed = readdirSync(resolve(directory, 'node_modules/.pnpm'));
      for (const other of [
        'xtable',
        ...domains.map((item) => `plugin-${item}`),
        'plugin-master-detail',
      ]) {
        if (other === `plugin-${domain}`) continue;
        assert.ok(
          !existsSync(resolve(directory, 'node_modules/@claritynexus', other)),
          `${domain}: installed ${other}`,
        );
        assert.ok(
          !installed.some((entry) =>
            entry.startsWith(`@claritynexus+${other}@`),
          ),
          `${domain}: hidden installation of ${other}`,
        );
      }
      isolatedPlugins.push({ directory, domain, exportName });
    }
  }
  if (mode === 'full') {
    writeFileSync(
      resolve(consumer, 'ui-adapter.mjs'),
      readFileSync(resolve(root, 'devkit/helpers/unit/ui-adapter.js'), 'utf8'),
    );
  }
  return {
    root,
    consumer,
    pluginConsumer,
    sharedConsumer,
    isolatedPlugins,
    domains,
    pluginNames,
    localePackages,
    imports,
    pluginImports,
    pluginValues,
    dependencies,
  };
}
