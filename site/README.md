# @claritynexus/site

产品站点：文档、示例与浏览器验证宿主，**不发布到 npm**。开发时通过 `@claritynexus/devkit` 提供源码别名。公开核心包即可启动；检出私有插件与制造场景后，站点会装配完整专业示例。

## 启动

在仓库根目录：

```bash
pnpm install
pnpm dev                  # 等价于 pnpm --filter @claritynexus/site dev
```

默认使用 HTTPS（`vite-plugin-mkcert`）。也可：

```bash
pnpm --filter @claritynexus/site build
pnpm --filter @claritynexus/site preview
```

## 文档站

顶栏「文档」打开 `/docs/overview`，支持搜索、章节导航、代码复制和示例跳转。顶栏搜索入口或 Ctrl / ⌘ + K 打开命令面板，可检索文档标题、章节和 API，并用方向键跳到对应锚点。文档页左侧目录顶部可过滤章节，按 `/` 聚焦该输入框。

`/docs/overview` 提供安装、注册和第一张表的完整代码。入门教程位于 `src/docs/guide-*.md`。功能指南按列、行、单元格分组，并带页内可运行示例。`/docs/api` 提供配置项、列、方法、事件、插槽和插件 API。插件 README 仍挂在专业插件分组。站点仅公开许可说明与 CXCPL 全文（`/docs/licensing`、`/docs/cxcpl`）；价目、订单与 License Key 操作留在仓库 `docs/`，不挂站点。新增页面在 `src/docs/index.js` 登记来源与对应示例。

## GitHub Pages

1. 确认示例源码与前端依赖允许通过站点对外分发。「查看源码」会将示例文件及可解析的本地依赖交付给浏览器。
2. 在仓库 **Settings → Pages** 中，将发布源设为 **GitHub Actions**。
3. 工作流会检出独立插件与场景仓库，不检出 Mdesign3 适配包。若其中有私有仓库，在 Actions Secrets 中配置仅对这些仓库有 `Contents: Read` 权限的 `SITE_WORKSPACE_READ_TOKEN`。
4. 在 **Settings → Secrets and variables → Actions → Variables** 中设置 `SITE_PAGES_ENABLED=true`，然后在 **Actions → Deploy Site to GitHub Pages** 手动运行。之后推送到 `main` 会自动部署。

工作流按 Pages 的基础路径构建，复制 `index.html` 为 `404.html` 以支持 history 深链，只上传 `site/dist`。Pages 不提供 Vite 开发服务器的 `/web` 代理。

## UI 集成

本站通过 `@claritynexus/ui-antdv-next`（默认）、`@claritynexus/ui-element-plus` 和 `@claritynexus/ui-naive-ui` 提供三种可运行的集成。Mdesign3 使用官方适配包 `@claritynexus/ui-mdesign3`；本站不安装、不加载，也不提供 Mdesign3 演示。

## 测试

- 单元：仓库根 `pnpm test` 会包含 `site/__tests__/unit`
- 浏览器：根目录 `pnpm verify:browser`（Playwright 配置在 `devkit/`，会按需拉起本应用的 `dev` 服务）

更多工作区命令见[根 README](../README.md#开发) 与 [`devkit/README.md`](../devkit/README.md)。
