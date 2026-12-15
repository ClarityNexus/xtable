# License signing secrets (local only)

This directory is **gitignored** except this README.

- `license-private.pem` — Ed25519 PKCS8 private key (mode 600). Never commit.
- `license-public.spki.b64` — local copy of the public key after ceremony.

Generate with:

```bash
pnpm license:ceremony -- --write-public
```

Store the private PEM in the team secrets manager after backup; delete local copies when done if policy requires.
