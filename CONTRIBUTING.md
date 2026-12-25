# Contributing

<p>
  <a href="#english">English</a>
  ·
  <a href="#简体中文">简体中文</a>
</p>

## English

Thanks for contributing to Clarity XTable. This repository tracks the MIT packages: `@claritynexus/shared`, `@claritynexus/xtable`, and the Element Plus / Antdv Next / Naive UI adapters.

Optional capability packs (`@claritynexus/plugin-*`) and manufacturing scenes live in private repositories under CXCPL. Do not copy that code into this public repo.

### Report a bug or request a feature

Open an issue at [github.com/ClarityNexus/xtable/issues](https://github.com/ClarityNexus/xtable/issues).

Include:

- package names and versions (`@claritynexus/xtable`, adapter, Vue)
- a minimal reproduction, preferably a [StackBlitz starter](https://claritynexus.github.io/xtable/stackblitz/) fork or a short snippet
- expected vs actual behavior
- browser and OS if the issue is visual or interactive

### Development setup

Requirements:

- Node.js `>=20.19.0` (repo pins **22** in [`.nvmrc`](.nvmrc); CI uses Node 22)
- pnpm 10

```bash
git clone https://github.com/ClarityNexus/xtable.git
cd xtable
pnpm install
pnpm dev               # docs + demos → https://localhost:3100/docs/overview
```

A public clone is enough for core, shared, public adapters, and the docs site. Private packages are optional and are not required to install or run the public workspace.

### Checks before a pull request

From the repository root:

```bash
pnpm test
pnpm lint:eslint
pnpm lint:stylelint
pnpm build
```

For changes that affect packaging, adapters, or the docs site, also run:

```bash
pnpm verify:delivery
```

Match the existing code style. Keep public package READMEs in sync when behavior or public API changes. Update both [README.md](README.md) and [README.en.md](README.en.md) when the root documentation changes.

### Pull requests

1. Fork the repository and create a branch from `main`.
2. Keep the change focused. One bug fix or one feature per pull request is easiest to review.
3. Describe the problem, the change, and how you verified it.
4. Link related issues.

By submitting a contribution to the MIT packages, you agree that it is licensed under the MIT license of those packages.

## 简体中文

欢迎为 Clarity XTable 贡献代码。本仓跟踪 MIT 包：`@claritynexus/shared`、`@claritynexus/xtable`，以及 Element Plus / Antdv Next / Naive UI 适配包。

可选能力包（`@claritynexus/plugin-*`）与制造场景在独立私有仓，适用 CXCPL。请勿把这些代码提交到本公开仓。

### 报告问题或提出需求

请到 [github.com/ClarityNexus/xtable/issues](https://github.com/ClarityNexus/xtable/issues) 提交 issue。

请尽量写明：

- 包名与版本（`@claritynexus/xtable`、适配包、Vue）
- 最小复现，优先使用 [StackBlitz 示例](https://claritynexus.github.io/xtable/stackblitz/) 或简短代码
- 期望行为与实际行为
- 若是界面或交互问题，补充浏览器与操作系统

### 开发环境

要求：

- Node.js `>=20.19.0`（仓库 [`.nvmrc`](.nvmrc) 固定为 **22**，CI 使用 Node 22）
- pnpm 10

```bash
git clone https://github.com/ClarityNexus/xtable.git
cd xtable
pnpm install
pnpm dev               # 文档 + 示例 → https://localhost:3100/docs/overview
```

公开 clone 即可开发核心、共享包、公开适配包与文档站。私有包可选，安装和运行公开 workspace 不依赖它们。

### 提交前检查

在仓库根目录执行：

```bash
pnpm test
pnpm lint:eslint
pnpm lint:stylelint
pnpm build
```

若改动涉及打包、适配包或文档站，再执行：

```bash
pnpm verify:delivery
```

请沿用现有代码风格。公开 API 或行为变化时，同步更新对应包 README。根文档有变化时，同时更新 [README.md](README.md) 与 [README.en.md](README.en.md)。

### Pull Request

1. Fork 本仓，并从 `main` 拉出分支。
2. 一次 PR 只处理一个缺陷或一项功能，便于评审。
3. 说明问题、改动内容和验证方式。
4. 关联相关 issue。

向 MIT 包提交贡献，即表示同意该贡献按这些包的 MIT 许可授权。
