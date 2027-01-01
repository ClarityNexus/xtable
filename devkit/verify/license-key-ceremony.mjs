/**
 * 生成插件 License Key 用的 Ed25519 密钥对。
 *
 * 写出：
 *   - PKCS8 PEM 私钥 → secrets 目录（已 gitignore；禁止提交）
 *   - SPKI base64 公钥 → 本地路径；加 --write-public 可更新仓库公钥文件
 *
 * 用法：
 *   node devkit/verify/license-key-ceremony.mjs
 *   node devkit/verify/license-key-ceremony.mjs --write-public
 *   node devkit/verify/license-key-ceremony.mjs --out-dir=/安全路径
 */
import { generateKeyPairSync } from 'node:crypto';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  DEFAULT_PUBLIC_KEY_PATH,
  DEFAULT_SECRETS_DIR,
} from './license-key-lib.mjs';

const args = process.argv.slice(2).filter((value) => value !== '--');
const writePublic = args.includes('--write-public');
const outDirArg = args.find((value) => value.startsWith('--out-dir='));
const outDir =
  outDirArg?.slice('--out-dir='.length) ||
  process.env.CLARITYNEXUS_LICENSE_SECRETS_DIR ||
  DEFAULT_SECRETS_DIR;

mkdirSync(outDir, { recursive: true });

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const privatePath = join(outDir, `license-private-${stamp}.pem`);
const publicPemPath = join(outDir, `license-public-${stamp}.pem`);
const publicSpkiPath = join(outDir, `license-public-${stamp}.spki.b64`);
const latestPrivate = join(outDir, 'license-private.pem');
const latestPublicSpki = join(outDir, 'license-public.spki.b64');

if (existsSync(latestPrivate) && !args.includes('--force')) {
  console.error(
    `[license-ceremony] 拒绝覆盖 ${latestPrivate}；请加 --force 或换用 --out-dir=`,
  );
  process.exit(1);
}

const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const privatePem = privateKey.export({ type: 'pkcs8', format: 'pem' });
const publicPem = publicKey.export({ type: 'spki', format: 'pem' });
const publicSpkiB64 = publicKey
  .export({ type: 'spki', format: 'der' })
  .toString('base64');

writeFileSync(privatePath, privatePem, { mode: 0o600 });
writeFileSync(latestPrivate, privatePem, { mode: 0o600 });
writeFileSync(publicPemPath, publicPem);
writeFileSync(publicSpkiPath, `${publicSpkiB64}\n`);
writeFileSync(latestPublicSpki, `${publicSpkiB64}\n`);

if (writePublic) {
  writeFileSync(DEFAULT_PUBLIC_KEY_PATH, `${publicSpkiB64}\n`);
}

console.log(`[license-ceremony] 私钥 PEM: ${latestPrivate}`);
console.log(`[license-ceremony] 私钥快照: ${privatePath}`);
console.log(`[license-ceremony] 公钥 SPKI（本地）: ${latestPublicSpki}`);
if (writePublic) {
  console.log(`[license-ceremony] 已写入仓库公钥: ${DEFAULT_PUBLIC_KEY_PATH}`);
} else {
  console.log(
    '[license-ceremony] 仓库公钥未改；备份私钥后请加 --write-public 再跑一次',
  );
}
console.log(
  '[license-ceremony] 切勿提交私钥。PEM 放密钥库；轮换用 ceremony + 吊销旧 jti。',
);
