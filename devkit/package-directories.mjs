import { createRequire } from 'node:module';

const packageDirectories = createRequire(import.meta.url)(
  './package-directories.json',
);

/**
 * 将包名后缀解析为 packages/ 下的目录路径
 * @param {string} name - 如 `xtable`、`ui-element-plus`
 * @returns {string} 相对 packages/ 的目录
 */
export function packageDirectory(name) {
  return packageDirectories[name] ?? name;
}

/**
 * 按包目录深度生成指向仓库根的相对前缀
 * @param {string} name - 包名后缀
 * @returns {string} 如 `../../` 或 `../../../`
 */
export function packageRootPrefix(name) {
  return '../'.repeat(packageDirectory(name).split('/').length + 1);
}

export { packageDirectories };
