# @clarity/playground

私有示例应用，用于本地演示与浏览器端验证，**不发布**。依赖工作区内全部 `@clarity/*` 产品包，开发时通过 `@clarity/devkit` 提供源码别名。

## 启动

在仓库根目录：

```bash
pnpm install
pnpm dev                  # 等价于 pnpm --filter @clarity/playground dev
```

默认使用 HTTPS（`vite-plugin-mkcert`）。也可：

```bash
pnpm --filter @clarity/playground build
pnpm --filter @clarity/playground preview
```

## 文档站

顶栏「文档」打开 `/#/docs/overview`，支持搜索、章节导航、代码复制和示例跳转。

指南与 API 直接读取各包 README，接入路线位于 `src/docs/overview.md`。新增页面在 `src/docs/index.js` 登记来源与对应示例。

## 测试

- 单元：仓库根 `pnpm test` 会包含 `playground/__tests__/unit`
- 浏览器：根目录 `pnpm verify:browser`（Playwright 配置在 `devkit/`，会按需拉起本应用的 `dev` 服务）

更多工作区命令见[根 README](../README.md#开发) 与 [`devkit/README.md`](../devkit/README.md)。
