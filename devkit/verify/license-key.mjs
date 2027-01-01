/**
 * 插件 License Key 校验（交付门禁骨架）。
 *
 * 插件运行时不读取 CLARITYNEXUS_LICENSE_KEY。本脚本仅供 CI / 采购校验。
 * 见 docs/plugin-license-ops.md。
 *
 * 用法：
 *   node devkit/verify/license-key.mjs              # 有环境变量则校验，否则跳过
 *   node devkit/verify/license-key.mjs --decode      # 仅解码 payload，不验签
 *   node devkit/verify/license-key.mjs --require     # 缺失或无效则失败
 */
import {
  assertPayloadShape,
  decodeToken,
  loadPublicKey,
  verifyToken,
} from './license-key-lib.mjs';

const args = new Set(process.argv.slice(2).filter((value) => value !== '--'));
const wantDecode = args.has('--decode');
const wantRequire = args.has('--require');

function printSkip(reason) {
  console.log(
    `[license-key] 跳过: ${reason}。设置 CLARITYNEXUS_LICENSE_KEY 以校验。见 docs/plugin-license-ops.md`,
  );
}

const token = process.env.CLARITYNEXUS_LICENSE_KEY?.trim() || '';

if (wantDecode) {
  if (!token) {
    if (wantRequire) {
      console.error(
        '[license-key] --decode --require 需要 CLARITYNEXUS_LICENSE_KEY',
      );
      process.exit(1);
    }
    printSkip('未设置 CLARITYNEXUS_LICENSE_KEY');
    process.exit(0);
  }
  const { header, payload } = decodeToken(token);
  assertPayloadShape(payload);
  console.log(JSON.stringify({ header, payload }, null, 2));
  process.exit(0);
}

if (!token) {
  if (wantRequire) {
    console.error('[license-key] 缺少 CLARITYNEXUS_LICENSE_KEY');
    process.exit(1);
  }
  printSkip('未设置 CLARITYNEXUS_LICENSE_KEY');
  process.exit(0);
}

const publicKey = loadPublicKey();
if (!publicKey) {
  if (wantRequire) {
    console.error(
      '[license-key] 公钥缺失；请将 SPKI base64 放入 license-public-key.spki.b64',
    );
    process.exit(1);
  }
  printSkip('公钥不可用');
  process.exit(0);
}

try {
  const payload = verifyToken(token, publicKey);
  console.log(
    `[license-key] 通过: org=${payload.org} track=${payload.track} skus=${payload.skus.join(',')} jti=${payload.jti}`,
  );
} catch (error) {
  console.error(
    `[license-key] 无效: ${error instanceof Error ? error.message : error}`,
  );
  process.exit(1);
}
