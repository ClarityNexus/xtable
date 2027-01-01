/**
 * 签发已签名的插件 License Key（需本地私钥；私钥禁止入库）。
 *
 * 用法：
 *   CLARITYNEXUS_LICENSE_PRIVATE_KEY_PATH=devkit/verify/secrets/license-private.pem \
 *     node devkit/verify/license-key-issue.mjs \
 *       --org=acme-inc --skus=spreadsheet --seats=5 --days=365
 *
 *   # 仅 org + SKU + 天数（不限席位 / 应用）
 *   ... --org=internal-bu --skus=analytics --days=365
 *
 *   ... --jti=custom-id --exp=1893456000 --apps=inventory-app
 */
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import {
  DEFAULT_SECRETS_DIR,
  issueToken,
  loadPrivateKey,
  verifyToken,
  loadPublicKey,
} from './license-key-lib.mjs';

/**
 * @param {string} name
 * @param {string[]} argv
 */
function readOption(name, argv) {
  const prefix = `--${name}=`;
  const hit = argv.find((value) => value.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : undefined;
}

const argv = process.argv.slice(2).filter((value) => value !== '--');
const org = readOption('org', argv);
const track = readOption('track', argv) || 'commercial';
const skusRaw = readOption('skus', argv);
const seatsRaw = readOption('seats', argv);
const appsRaw = readOption('apps', argv);
const daysRaw = readOption('days', argv);
const expRaw = readOption('exp', argv);
const jti = readOption('jti', argv) || randomUUID();
const iss = readOption('iss', argv) || 'claritynexus';

const privatePath =
  process.env.CLARITYNEXUS_LICENSE_PRIVATE_KEY_PATH ||
  join(DEFAULT_SECRETS_DIR, 'license-private.pem');

if (!org || !skusRaw) {
  console.error(
    '[license-issue] 必填: --org= --skus=analytics[,plugin-export]；可选 --track=commercial（默认）',
  );
  console.error(
    '[license-issue] 可选: --seats=N --apps=应用1,应用2 --days=365 --exp=unix --jti=id（seats/apps 均可省略）',
  );
  process.exit(1);
}

if (track !== 'commercial') {
  console.error('[license-issue] track 仅支持 commercial');
  process.exit(1);
}

const now = Math.floor(Date.now() / 1000);
/** @type {Record<string, unknown>} */
const payload = {
  iss,
  org,
  track,
  skus: skusRaw
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean),
  iat: now,
  jti,
};

if (seatsRaw) {
  payload.seats = Number(seatsRaw);
}
if (appsRaw) {
  payload.apps = appsRaw
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
}
if (expRaw) {
  payload.exp = Number(expRaw);
} else if (daysRaw) {
  payload.exp = now + Number(daysRaw) * 24 * 60 * 60;
}

const privateKey = loadPrivateKey(privatePath);
const token = issueToken(payload, privateKey);

const publicKey = loadPublicKey();
if (publicKey) {
  verifyToken(token, publicKey);
} else {
  console.warn('[license-issue] 警告: 仓库公钥缺失，已跳过自校验');
}

process.stdout.write(`${token}\n`);
console.error(
  `[license-issue] 完成: org=${org} track=${track} skus=${payload.skus.join(',')}` +
    (payload.seats != null ? ` seats=${payload.seats}` : ' seats=无') +
    ` jti=${jti}` +
    (payload.exp != null ? ` exp=${payload.exp}` : ' exp=无'),
);
