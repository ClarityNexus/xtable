/**
 * 按 jti 吊销 License Key（向 license-revocations.json 追加 denylist）。
 *
 * 用法：
 *   node devkit/verify/license-key-revoke.mjs --jti=uuid --reason="合同到期"
 *   node devkit/verify/license-key-revoke.mjs --list
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import {
  DEFAULT_REVOCATIONS_PATH,
  loadRevocations,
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
const path =
  process.env.CLARITYNEXUS_LICENSE_REVOCATIONS_PATH || DEFAULT_REVOCATIONS_PATH;

if (argv.includes('--list')) {
  const data = loadRevocations(path);
  console.log(JSON.stringify(data, null, 2));
  process.exit(0);
}

const jti = readOption('jti', argv);
const reason = readOption('reason', argv) || '';
const org = readOption('org', argv) || '';

if (!jti) {
  console.error('[license-revoke] 必填: --jti=...；可选 --reason= --org=');
  process.exit(1);
}

/** @type {{ version: number, revokedJtis: string[], entries: Array<Record<string, string>> }} */
let doc = { version: 1, revokedJtis: [], entries: [] };
if (existsSync(path)) {
  doc = JSON.parse(readFileSync(path, 'utf8'));
  if (!Array.isArray(doc.revokedJtis)) doc.revokedJtis = [];
  if (!Array.isArray(doc.entries)) doc.entries = [];
}

if (doc.revokedJtis.includes(jti)) {
  console.error(`[license-revoke] 已吊销: ${jti}`);
  process.exit(0);
}

doc.revokedJtis.push(jti);
doc.entries.push({
  jti,
  org,
  reason,
  revokedAt: new Date().toISOString(),
});
writeFileSync(path, `${JSON.stringify(doc, null, 2)}\n`);
console.log(`[license-revoke] 已追加 jti=${jti} → ${path}`);
console.log(
  '[license-revoke] 请提交本文件以便 CI denylist 生效；大规模泄露请改用 ceremony --write-public 轮换密钥。',
);
