# 插件 License Key：密钥仪式、签发与吊销

配套：[商业授权与价目](./plugin-commercial-licensing.md) · [CXCPL v1](./licenses/COMMERCIAL-PLUGIN-LICENSE.md) · [销售 / 权益模板](./sales/README.md)

插件运行时**不**读取 Key。本手册用于签发、校验与吊销。

## 角色

| 角色     | 职责                                              |
| -------- | ------------------------------------------------- |
| 密钥保管 | 执行 ceremony，私钥进密钥库，公钥提交仓库         |
| 签发     | 按订单签发 token，交付客户                        |
| 吊销     | 将 `jti` 写入 denylist 并提交；私钥泄露则轮换密钥 |

## 1. 密钥仪式（一次性或轮换）

```bash
# 生成密钥对；私钥写入 gitignore 的 secrets/，并更新仓库公钥
pnpm license:ceremony -- --write-public
```

产物：

- 私钥：`devkit/verify/secrets/license-private.pem`（**禁止提交**）
- 仓库公钥：`devkit/verify/license-public-key.spki.b64`（可提交）

检查清单：

1. 备份私钥到密钥库，确认可恢复
2. `git status` 确认 `secrets/*.pem` 未被跟踪
3. 提交更新后的 `license-public-key.spki.b64`
4. 旧密钥轮换后：吊销仍有效的旧 `jti`，或要求客户换发新 Key

覆盖已有本地私钥需显式 `--force`：

```bash
pnpm license:ceremony -- --write-public --force
```

## 2. 签发示例

`track` 仅支持 `commercial`（可省略，默认即为商业轨）。`--seats` / `--apps` 均为可选：对外成交建议带席位；仅按组织 + SKU + 天数授权时可不传席位与应用。

对外（含席位）：

```bash
export CLARITYNEXUS_LICENSE_PRIVATE_KEY_PATH=devkit/verify/secrets/license-private.pem

pnpm license:issue -- \
  --org=acme-inc \
  --skus=spreadsheet \
  --seats=5 \
  --days=365
```

按组织限时授权（不限席位 / 应用）：

```bash
pnpm license:issue -- \
  --org=internal-bu \
  --skus=analytics \
  --days=365
```

stdout 为一整行 token；stderr 为摘要。将 token 交给使用方，配置：

```bash
export CLARITYNEXUS_LICENSE_KEY='<token>'
pnpm verify:license -- --require
```

建议在订单上记录：`org`、`track`、`skus`、`seats`（如有）、`apps`（如有）、`jti`、`exp`。

## 3. 吊销

按 `jti` 追加到 [`devkit/verify/license-revocations.json`](../devkit/verify/license-revocations.json)（需提交，CI 才能生效）：

```bash
pnpm license:revoke -- --jti=<uuid> --org=demo-bu --reason="合同到期"
pnpm license:revoke -- --list
```

`pnpm verify:license -- --require` 遇到 denylist 中的 `jti` 会失败。

| 场景 | 做法 |
| --- | --- |
| 单张 Key 作废 | revoke 该 `jti` |
| 私钥泄露 | 新 ceremony `--write-public`，吊销或作废旧钥期间签发的票据，通知换发 |
| 订阅/维护到期 | 通常靠 `exp`；也可提前 revoke |

## 4. CI 约定

- 默认 `pnpm verify:license`：无 `CLARITYNEXUS_LICENSE_KEY` 时跳过（退出 0）
- 试点 / 付费客户仓：设置 Key 并使用 `pnpm verify:license -- --require`
- 私钥**永不**进入 CI 变量；CI 只持公钥（仓库内）与客户 Key

## 5. 脚本索引

| 命令                    | 脚本                                     |
| ----------------------- | ---------------------------------------- |
| `pnpm license:ceremony` | `devkit/verify/license-key-ceremony.mjs` |
| `pnpm license:issue`    | `devkit/verify/license-key-issue.mjs`    |
| `pnpm license:revoke`   | `devkit/verify/license-key-revoke.mjs`   |
| `pnpm verify:license`   | `devkit/verify/license-key.mjs`          |
