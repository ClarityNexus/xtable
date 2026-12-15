# License 签发密钥（仅本地）

本目录除本 README 外均被 **gitignore**。

- `license-private.pem` — Ed25519 PKCS8 私钥（权限建议 600）。禁止提交。
- `license-public.spki.b64` — ceremony 后的本地公钥副本。

生成：

```bash
pnpm license:ceremony -- --write-public
```

私钥备份到团队密钥库后再视策略删除本地副本。
