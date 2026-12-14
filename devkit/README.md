# @claritynexus/devkit

私有 workspace 工具包，与 `packages/`、`site/` 同级。汇总构建、测试与交付校验脚本，**不发布到 npm**。

## 目录

| 路径                | 职责                                  |
| ------------------- | ------------------------------------- |
| `vitest/`           | 聚合与单包 Vitest 配置、setup         |
| `playwright/`       | 浏览器测试配置                        |
| `build/`            | 包构建、`createAliases`、基准源码加载 |
| `verify/`           | 边界、打包消费者、交付与发布审批校验  |
| `helpers/`          | 单元 / 浏览器测试公共 helpers         |
| `vitest/workspace/` | 跨包工作区单测                        |

## 接入

产品包与 site 通过子路径导入（需 `devDependencies`：`@claritynexus/devkit: workspace:*`）：

```js
import { build } from '@claritynexus/devkit/build';
import { createAliases } from '@claritynexus/devkit/config';
import { createVitestConfig } from '@claritynexus/devkit/vitest/config';
import { loadBenchmarkSource } from '@claritynexus/devkit/benchmark-source';
```

单包 Vitest（`createVitestConfig` 在 `@claritynexus/devkit/vitest/config`，按包裁剪别名）：

```js
import { createVitestConfig } from '@claritynexus/devkit/vitest/config';

export default createVitestConfig('plugin-find');
```

根目录脚本示例：

```bash
pnpm test                 # vitest --config devkit/vitest/config.mjs
pnpm verify:boundaries    # node devkit/verify/source-boundaries.mjs
pnpm verify:browser       # playwright --config devkit/playwright/config.mjs
```

公开 exports 见本包 `package.json`。完整命令与发行约束见[根 README](../README.md#开发)。
