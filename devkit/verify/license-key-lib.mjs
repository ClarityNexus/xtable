/**
 * 插件 License Key（CNLK）共用逻辑。
 * 见 docs/plugin-license-ops.md、docs/plugin-commercial-licensing.md。
 */
import assert from 'node:assert/strict';
import { createPrivateKey, createPublicKey, sign, verify } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

export const AUD = 'claritynexus-plugins';
/** 仅商业轨；payload.track 固定为 commercial */
export const TRACKS = new Set(['commercial']);
export const DEFAULT_PUBLIC_KEY_PATH = join(
  here,
  'license-public-key.spki.b64',
);
export const DEFAULT_REVOCATIONS_PATH = join(here, 'license-revocations.json');
export const DEFAULT_SECRETS_DIR = join(here, 'secrets');

/**
 * @param {string | Buffer} value
 */
export function base64Url(value) {
  return Buffer.from(value)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

/**
 * @param {string} value
 */
export function base64UrlToBuffer(value) {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/');
  const pad =
    padded.length % 4 === 0 ? '' : '='.repeat(4 - (padded.length % 4));
  return Buffer.from(padded + pad, 'base64');
}

/**
 * @param {string} token
 */
export function splitToken(token) {
  const parts = String(token || '')
    .trim()
    .split('.');
  assert.equal(parts.length, 3, 'License Key 须为三段 base64url');
  return { headerB64: parts[0], payloadB64: parts[1], signatureB64: parts[2] };
}

/**
 * @param {string} token
 */
export function decodeToken(token) {
  const { headerB64, payloadB64, signatureB64 } = splitToken(token);
  const header = JSON.parse(base64UrlToBuffer(headerB64).toString('utf8'));
  const payload = JSON.parse(base64UrlToBuffer(payloadB64).toString('utf8'));
  return { header, payload, headerB64, payloadB64, signatureB64 };
}

/**
 * @param {unknown} payload
 */
export function assertPayloadShape(payload) {
  assert.ok(payload && typeof payload === 'object', 'payload 须为对象');
  const body = /** @type {Record<string, unknown>} */ (payload);
  assert.ok(typeof body.iss === 'string' && body.iss.trim(), '须提供 iss');
  assert.equal(body.aud, AUD, `aud 须为 ${AUD}`);
  assert.ok(typeof body.org === 'string' && body.org.trim(), '须提供 org');
  assert.ok(
    TRACKS.has(/** @type {string} */ (body.track)),
    'track 须为 commercial',
  );
  assert.ok(
    Array.isArray(body.skus) && body.skus.length > 0,
    'skus 须为非空数组',
  );
  for (const sku of body.skus) {
    assert.ok(typeof sku === 'string' && sku.trim(), '每个 sku 须为非空字符串');
  }
  assert.ok(typeof body.jti === 'string' && body.jti.trim(), '须提供 jti');
  assert.ok(Number.isFinite(body.iat), '须提供 iat');
  if (body.exp != null) {
    assert.ok(Number.isFinite(body.exp), '若有 exp 须为数字');
  }
  if (body.seats != null) {
    assert.ok(
      Number.isInteger(body.seats) && body.seats > 0,
      'seats 须为正整数',
    );
  }
  if (body.apps != null) {
    assert.ok(Array.isArray(body.apps), '若有 apps 须为数组');
  }
}

/**
 * @param {string} [keyPath]
 */
export function loadPublicKey(
  keyPath = process.env.CLARITYNEXUS_LICENSE_PUBLIC_KEY_PATH ||
    DEFAULT_PUBLIC_KEY_PATH,
) {
  if (!existsSync(keyPath)) {
    return null;
  }
  const raw = readFileSync(keyPath, 'utf8').trim();
  if (!raw || raw.startsWith('REPLACE')) {
    return null;
  }
  if (raw.includes('BEGIN PUBLIC KEY')) {
    return createPublicKey(raw);
  }
  return createPublicKey({
    key: Buffer.from(raw, 'base64'),
    format: 'der',
    type: 'spki',
  });
}

/**
 * @param {string} keyPath
 */
export function loadPrivateKey(keyPath) {
  assert.ok(keyPath && existsSync(keyPath), `未找到私钥: ${keyPath}`);
  const raw = readFileSync(keyPath, 'utf8').trim();
  assert.ok(raw.includes('BEGIN PRIVATE KEY'), '期望 PKCS8 PEM 私钥');
  return createPrivateKey(raw);
}

/**
 * @param {string} [path]
 */
export function loadRevocations(
  path = process.env.CLARITYNEXUS_LICENSE_REVOCATIONS_PATH ||
    DEFAULT_REVOCATIONS_PATH,
) {
  if (!existsSync(path)) {
    return { revokedJtis: [], entries: [] };
  }
  const data = JSON.parse(readFileSync(path, 'utf8'));
  const revokedJtis = Array.isArray(data.revokedJtis)
    ? data.revokedJtis.map(String)
    : [];
  return {
    revokedJtis,
    entries: Array.isArray(data.entries) ? data.entries : [],
  };
}

/**
 * @param {string} token
 * @param {import('node:crypto').KeyObject} publicKey
 * @param {{ now?: number, revocationsPath?: string }} [options]
 */
export function verifyToken(token, publicKey, options = {}) {
  const { header, payload, headerB64, payloadB64, signatureB64 } =
    decodeToken(token);
  assert.equal(header.alg, 'EdDSA', 'alg 须为 EdDSA');
  assert.equal(header.typ, 'CNLK', 'typ 须为 CNLK');
  assertPayloadShape(payload);

  const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'utf8');
  const signature = base64UrlToBuffer(signatureB64);
  const ok = verify(null, signingInput, publicKey, signature);
  assert.ok(ok, 'License Key 签名无效');

  const now = options.now ?? Math.floor(Date.now() / 1000);
  if (payload.exp != null) {
    assert.ok(payload.exp >= now, `License Key 已过期: ${payload.exp}`);
  }

  const { revokedJtis } = loadRevocations(options.revocationsPath);
  assert.ok(
    !revokedJtis.includes(payload.jti),
    `License Key 已吊销: jti=${payload.jti}`,
  );

  return payload;
}

/**
 * @param {Record<string, unknown>} payload
 * @param {import('node:crypto').KeyObject} privateKey
 */
export function issueToken(payload, privateKey) {
  const body = {
    iss: 'claritynexus',
    aud: AUD,
    ...payload,
  };
  assertPayloadShape(body);
  const headerB64 = base64Url(JSON.stringify({ alg: 'EdDSA', typ: 'CNLK' }));
  const payloadB64 = base64Url(JSON.stringify(body));
  const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'utf8');
  const signatureB64 = base64Url(sign(null, signingInput, privateKey));
  return `${headerB64}.${payloadB64}.${signatureB64}`;
}
