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
            const declaration = 'let n, r, i = !1, a, o, s, c;';
            if (!code.includes(declaration)) {
              throw new Error(
                'Eager selection benchmark needs updated build anchors',
              );
            }
            return code.replace(
              declaration,
              'let n, r, i = !1, a = /* @__PURE__ */ new Set(), o, s, c;\n' +
                'for (let e = 0; e < t.length; e += 1) a.add(t[e]);',
            );
          },
        },
      ]
    : [],
  build: {
    target: 'esnext',
    outDir: fileURLToPath(
      new URL(
        eagerSelection
          ? '../../site/dist/performance-eager'
          : '../../site/dist/performance',
        import.meta.url,
      ),
    ),
    emptyOutDir: true,
    // 对照变换不生成映射，仅用于非 profile 计时。
    sourcemap: !eagerSelection,
  },
});
