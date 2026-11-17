import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const eagerSelection = process.env.CLARITY_PERFORMANCE_SELECTION === 'eager';

export default defineConfig({
  root: fileURLToPath(new URL('./performance', import.meta.url)),
  base: '/__performance-production/',
  plugins: eagerSelection
    ? [
        {
          name: 'benchmark-eager-root-selection',
          transform(code, id) {
            if (!id.endsWith('/packages/xtable/es/index.mjs')) return null;
            // 仅修改独立基准产物，不回写源码或包构建产物。
            const declaration = 'let i, a = 0, s, u, c;';
            const insertion = 'o[f] = v, n.set(v, h), r.set(v, f), a += 1;';
            if (!code.includes(declaration) || !code.includes(insertion)) {
              throw new Error(
                'Eager selection benchmark needs updated build anchors',
              );
            }
            return code
              .replace(declaration, 'let i = new Set(), a = 0, s, u, c;')
              .replace(insertion, `${insertion} i.add(v);`);
          },
        },
      ]
    : [],
  build: {
    target: 'esnext',
    outDir: fileURLToPath(
      new URL(
        eagerSelection
          ? '../../playground/dist/performance-eager'
          : '../../playground/dist/performance',
        import.meta.url,
      ),
    ),
    emptyOutDir: true,
    // 对照变换不生成映射，仅用于非 profile 计时。
    sourcemap: !eagerSelection,
  },
});
