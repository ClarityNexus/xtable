import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  OPTIONAL_SITE_PLUGINS,
  isWorkspacePackagePresent,
} from '../optional-packages.mjs';

const cwd = fileURLToPath(new URL('../..', import.meta.url));

/**
 * 按过滤器构建当前工作区中存在的包
 * @param {string} filter - pnpm --filter 表达式
 */
function buildFilter(filter) {
  const result = spawnSync('pnpm', ['--filter', filter, 'build'], {
    cwd,
    stdio: 'inherit',
  });

  if (result.error) throw result.error;

  if (result.status !== 0) process.exit(result.status || 1);
}

buildFilter('@claritynexus/shared');
buildFilter('@claritynexus/xtable');
buildFilter('@claritynexus/ui-*');

for (const name of OPTIONAL_SITE_PLUGINS) {
  if (isWorkspacePackagePresent(name)) buildFilter(`@claritynexus/${name}`);
}

if (isWorkspacePackagePresent('manufacturing-scenes')) {
  buildFilter('@claritynexus/manufacturing-scenes');
}
