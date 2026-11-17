import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';
import vueJsx from '@vitejs/plugin-vue-jsx';

const require = createRequire(import.meta.url);

/**
 * 编译并加载真实包源码供 Node 基准使用，不启动服务或发布额外入口
 * @param {URL} sourceUrl - 源码入口
 * @returns {Promise<object>} 编译后模块的导出
 */
export async function loadBenchmarkSource(sourceUrl) {
  const result = await build({
    configFile: false,
    root: fileURLToPath(new URL('../..', import.meta.url)),
    logLevel: 'error',
    plugins: [vueJsx()],
    build: {
      write: false,
      ssr: fileURLToPath(sourceUrl),
      rollupOptions: {
        external: ['vue'],
        output: {
          format: 'es',
          inlineDynamicImports: true,
          paths: (id) => pathToFileURL(require.resolve(id)).href,
        },
      },
    },
  });
  const output = result.output.find(
    (entry) => entry.type === 'chunk' && entry.isEntry,
  );
  const directory = await mkdtemp(join(tmpdir(), 'clarity-benchmark-'));
  const filename = join(directory, 'source.mjs');
  try {
    await writeFile(filename, output.code);
    return await import(pathToFileURL(filename).href);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
