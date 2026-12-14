import { createRequire } from 'node:module';
import { fileURLToPath, URL as FileURL } from 'node:url';
import { renderSync } from 'sass';
import postcss from 'postcss';

/**
 * 编译指定源码样式或主题 mixin，通过工作区源码解析公共 Sass 依赖。
 * @param {URL} url - 样式文件地址
 * @param {string} [mixin] - 可选主题 mixin 名称
 * @returns {import('postcss').Root} 编译后的 CSS 语法树
 */
export function stylesheet(url, mixin) {
  const file = fileURLToPath(url.href);

  return postcss.parse(
    renderSync({
      ...(mixin
        ? {
            data: `@use ${JSON.stringify(url.href)} as theme; @include theme.${mixin};`,
          }
        : { file }),
      importer(path) {
        const sharedTheme = '@claritynexus/shared/theme/src/';
        if (path.startsWith(sharedTheme)) {
          return {
            file: fileURLToPath(
              new FileURL(
                `../../../packages/shared/src/${path.slice(sharedTheme.length)}`,
                import.meta.url,
              ),
            ),
          };
        }
        if (!path.startsWith('@claritynexus/')) return null;

        return { file: createRequire(import.meta.url).resolve(path) };
      },
    }).css.toString(),
  );
}

/**
 * 校验组件在两种主题下的默认与显式尺寸密度边界。
 * @param {import('postcss').Root} css - 编译后的 CSS
 * @param {string[]} classes - 组件根类名
 */
export function expectDensityScopes(css, classes) {
  for (const base of classes) {
    for (const [theme, height] of [
      ['default', '28px'],
      ['spreadsheet', '24px'],
    ]) {
      const selector =
        theme === 'default'
          ? `:where(${base})`
          : `[data-clarity-theme=spreadsheet]${base}`;

      const tokens = {};

      css.walkRules(selector, (rule) => {
        rule.walkDecls((decl) => {
          tokens[decl.prop] = decl.value;
        });
      });
      expect(tokens['--clarity-xtable-control-height']).toBe(height);
      expect(tokens['--clarity-xtable-filter-padding']).toBe(
        theme === 'default' ? '12px' : '8px',
      );
      for (const [size, controlHeight] of [
        ['small', theme === 'default' ? '24px' : '20px'],
        ['large', theme === 'default' ? '32px' : '28px'],
      ]) {
        const modifier =
          theme === 'default'
            ? `:where(${base}--${size})`
            : `[data-clarity-theme=spreadsheet]${base}--${size}`;

        const overrides = {};

        css.walkRules(modifier, (rule) => {
          rule.walkDecls((decl) => {
            overrides[decl.prop] = decl.value;
          });
        });
        expect(overrides['--clarity-xtable-control-height']).toBe(
          controlHeight,
        );
      }
    }
  }
}

/**
 * 校验插件根节点的字体和状态栏密度，不依赖其他插件源码。
 * @param {import('postcss').Root} css - 编译后的 CSS
 * @param {string[]} classes - 插件根类名后缀
 */
export function expectPluginDensityScopes(css, classes) {
  for (const root of classes) {
    for (const [theme, fonts, heights] of [
      ['default', [14, 12, 16], [32, 28, 36]],
      ['spreadsheet', [13, 11, 14], [28, 24, 32]],
    ]) {
      for (const [index, size] of ['', '--small', '--large'].entries()) {
        const base = `.clarity-xtable--${root}${size}`;

        const selector =
          theme === 'default'
            ? `:where(${base})`
            : `[data-clarity-theme=spreadsheet]${base}`;

        const tokens = {};

        css.walkRules(selector, (rule) => {
          rule.walkDecls((decl) => {
            tokens[decl.prop] = decl.value;
          });
        });
        expect(tokens['--clarity-xtable-font-size']).toBe(`${fonts[index]}px`);
        expect(tokens['--clarity-xtable-plugin-status-height']).toBe(
          `${heights[index]}px`,
        );
      }
    }
  }
}
