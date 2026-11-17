import assert from 'node:assert/strict';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  rmSync,
} from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * 将编译后的 CSS 和可独立消费的 SCSS 源码集中输出到主题目录
 * @param {string | URL} url - 包构建脚本的模块地址
 */
export function buildTheme(url) {
  const root = new URL('.', url);
  const theme = new URL('theme/', root);
  const css = readdirSync(new URL('es/', root)).filter((name) =>
    name.endsWith('.css'),
  );

  assert.equal(css.length, 1, `${fileURLToPath(root)}: expected one CSS entry`);
  rmSync(theme, { recursive: true, force: true });
  mkdirSync(new URL('src/', theme), { recursive: true });
  renameSync(new URL(`es/${css[0]}`, root), new URL('index.css', theme));
  cpSync(new URL('src/index.scss', root), new URL('src/index.scss', theme));
  cpSync(new URL('src/styles/', root), new URL('src/styles/', theme), {
    recursive: true,
  });

  for (const format of ['cjs', 'umd']) {
    const directory = new URL(`${format}/`, root);
    if (!existsSync(directory)) continue;
    for (const name of readdirSync(directory)) {
      if (name.endsWith('.css')) rmSync(new URL(name, directory));
    }
  }
}
