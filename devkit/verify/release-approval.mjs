/**
 * Clarity 包试发布 / 正式发布门禁。
 *
 * 插件商业授权（CXCPL、价目、License Key）见：
 *   docs/plugin-commercial-licensing.md
 *   docs/licenses/COMMERCIAL-PLUGIN-LICENSE.md
 * 可选 CI 校验（无运行时 DRM）：`pnpm verify:license`
 *
 * 注意：落地价目或 CXCPL 正文不等于已填写 approvals.commercialLicense，
 * 也不会把 policy.status 改为 approved。
 * MIT 核心（shared / xtable）可 trial → midea | npm；
 * 商业插件（MIDEA_PLUGIN_FOLDERS）仅可 trial → midea，禁止公共 npm。
 * 正式 --release / beta|alpha|rc 仍要求 policy 全量审批（当前 pending 会挡）。
 */
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('../../packages/', import.meta.url);

/** 规范 registry URL；由包脚本通过 --registry=midea|npm 选择 */
const REGISTRIES = {
  midea: 'https://npm.midea.com/repository/infra',
  npm: 'https://registry.npmjs.org/',
};

const policy = {
  version: 1,
  status: 'pending',
  approvals: {
    ownership: null,
    historicalLicenses: null,
    communityLicense: null,
    /** CXCPL / 价目落地 ≠ 本项已批；正式插件渠道（beta/rc 等）发布前须补 reviewer/date/evidence */
    commercialLicense: null,
    dependencyLicenses: null,
    brandAndScope: null,
    registryPermissions: null,
  },
};

const approvals = [
  'ownership',
  'historicalLicenses',
  'communityLicense',
  'commercialLicense',
  'dependencyLicenses',
  'brandAndScope',
  'registryPermissions',
];

/** 当前允许 trial 发布的 MIT 核心包（midea | npm） */
const PUBLISHABLE_FOLDERS = ['shared', 'xtable'];

/** 允许仅向 midea 做 trial 发布的商业插件（禁止公共 npm） */
const MIDEA_PLUGIN_FOLDERS = [
  'plugin-pivot',
  'plugin-range',
  'plugin-find',
  'plugin-export',
  'plugin-format',
  'plugin-sparkline',
  'plugin-master-detail',
];

const folders = [...PUBLISHABLE_FOLDERS, ...MIDEA_PLUGIN_FOLDERS];
const REGISTRY_KEYS = /** @type {const} */ (['midea', 'npm']);
const VERIFY = 'node ../../devkit/verify/release-approval.mjs';
/** 发布压缩包不得包含 sourcemap */
const NO_SOURCEMAP = '!**/*.map';

/**
 * @param {{ required?: boolean }} [options] - required 时缺省或非法 registry 直接断言失败
 * @returns {'midea' | 'npm' | null}
 */
function resolveRegistryKey({ required = true } = {}) {
  const arg = process.argv.find((value) => value.startsWith('--registry='));
  const key = arg?.slice('--registry='.length);

  if (!key || !Object.hasOwn(REGISTRIES, key)) {
    assert.ok(
      !required,
      `缺少或未知 --registry；期望 --registry=midea|npm`,
    );
    return null;
  }

  return /** @type {'midea' | 'npm'} */ (key);
}

/**
 * @param {string} folder
 */
function expectedPackageName(folder) {
  return `@claritynexus/${folder}`;
}

if (process.argv.includes('--print-registry')) {
  process.stdout.write(`${REGISTRIES[resolveRegistryKey()]}\n`);
  process.exit(0);
}

assert.equal(policy.version, 1);
assert.ok(['pending', 'approved'].includes(policy.status));

for (const key of approvals) assert.ok(Object.hasOwn(policy.approvals, key));

const corePublishableNames = new Set();
const mideaPluginNames = new Set();

function assertPublishScript(script, mode, registryKey, tag) {
  assert.ok(typeof script === 'string' && script.length > 0);
  assert.ok(
    script.startsWith(`${VERIFY} ${mode} --registry=${registryKey} && `),
  );
  assert.ok(
    script.includes(
      `--registry $(node ../../devkit/verify/release-approval.mjs --print-registry --registry=${registryKey})`,
    ),
  );
  assert.ok(
    script.includes('pnpm publish --no-git-checks'),
    'release scripts must use pnpm publish --no-git-checks to rewrite workspace:*',
  );
  assert.ok(
    !/(?<![p])npm publish/.test(script),
    'release scripts must not use bare npm publish',
  );
  if (tag) assert.ok(script.includes(`--tag ${tag}`));
}

/**
 * @param {string[]} files
 */
function assertNoSourcemapFiles(files) {
  assert.ok(
    files.includes(NO_SOURCEMAP),
    `package files must exclude sourcemaps via ${NO_SOURCEMAP}`,
  );
}

/**
 * @param {Record<string, string>} scripts
 * @param {'midea' | 'npm'} registryKey
 * @param {{ trialMode?: '--trial' | '--release' }} [options]
 */
function assertRegistryReleaseScripts(scripts, registryKey, options = {}) {
  const trialMode = options.trialMode ?? '--trial';
  assert.equal(
    scripts[`prerelease:${registryKey}`],
    `${VERIFY} ${trialMode} --registry=${registryKey}`,
  );
  assertPublishScript(
    scripts[`release:${registryKey}`],
    trialMode,
    registryKey,
    'trial',
  );

  for (const channel of ['beta', 'alpha', 'rc']) {
    assert.equal(
      scripts[`prerelease:${channel}:${registryKey}`],
      `${VERIFY} --release --registry=${registryKey}`,
    );
    assertPublishScript(
      scripts[`release:${channel}:${registryKey}`],
      '--release',
      registryKey,
      channel,
    );
  }

  assert.equal(
    scripts[`prerelease:dry-run:${registryKey}`],
    `${VERIFY} --release --registry=${registryKey}`,
  );
  assert.equal(
    scripts[`release:dry-run:${registryKey}`],
    `${VERIFY} --release --registry=${registryKey} && bumpp --dry-run`,
  );
}

/**
 * @param {Record<string, string>} scripts
 */
function assertNoNpmReleaseScripts(scripts) {
  for (const name of Object.keys(scripts)) {
    assert.ok(
      !/(^|:)npm$/.test(name) &&
        !name.includes(':npm:') &&
        !name.endsWith(':npm'),
      `plugin must not define public-npm release script: ${name}`,
    );
  }
  assert.equal(scripts['release:npm'], undefined);
  assert.equal(scripts['prerelease:npm'], undefined);
}

for (const folder of PUBLISHABLE_FOLDERS) {
  const metadata = JSON.parse(
    readFileSync(new URL(`${folder}/package.json`, root), 'utf8'),
  );
  const expectedName = expectedPackageName(folder);

  assert.equal(metadata.name, expectedName);
  corePublishableNames.add(metadata.name);
  assert.equal(metadata.private, undefined);
  assert.equal(metadata.license, 'MIT');
  assert.deepEqual(metadata.publishConfig, { access: 'public' });
  assert.ok(metadata.files.includes('LICENSE'));
  assert.ok(metadata.files.includes('NOTICE.md'));
  assertNoSourcemapFiles(metadata.files);

  for (const file of ['LICENSE', 'NOTICE.md']) {
    assert.ok(readFileSync(new URL(`${folder}/${file}`, root), 'utf8').trim());
  }

  assert.equal(metadata.scripts.prepublishOnly, `${VERIFY} --trial`);

  for (const registryKey of REGISTRY_KEYS) {
    assertRegistryReleaseScripts(metadata.scripts, registryKey);
  }
}

for (const folder of MIDEA_PLUGIN_FOLDERS) {
  const metadata = JSON.parse(
    readFileSync(new URL(`${folder}/package.json`, root), 'utf8'),
  );
  const expectedName = expectedPackageName(folder);

  assert.equal(metadata.name, expectedName);
  mideaPluginNames.add(metadata.name);
  assert.equal(
    metadata.private,
    undefined,
    `${folder} must not set private (midea trial publish)`,
  );
  assert.equal(metadata.license, 'SEE LICENSE IN LICENSE');
  assert.deepEqual(metadata.publishConfig, { access: 'public' });
  assert.ok(metadata.files.includes('LICENSE'));
  assert.ok(metadata.files.includes('NOTICE.md'));
  assertNoSourcemapFiles(metadata.files);

  for (const file of ['LICENSE', 'NOTICE.md']) {
    const text = readFileSync(new URL(`${folder}/${file}`, root), 'utf8').trim();
    assert.ok(text);
  }
  const shortLicense = readFileSync(new URL(`${folder}/LICENSE`, root), 'utf8');
  assert.ok(
    shortLicense.includes('Clarity XTable 商业插件许可（CXCPL）') ||
      shortLicense.includes('CXCPL'),
    `${folder} LICENSE must reference CXCPL`,
  );

  assert.equal(
    metadata.scripts.prepublishOnly,
    `${VERIFY} --trial --registry=midea`,
    `${folder} prepublishOnly must require midea registry`,
  );
  assertNoNpmReleaseScripts(metadata.scripts);
  assertRegistryReleaseScripts(metadata.scripts, 'midea');
}

assert.deepEqual(
  folders,
  [...PUBLISHABLE_FOLDERS, ...MIDEA_PLUGIN_FOLDERS],
  'folder inventory drifted',
);

const isTrial =
  process.argv.includes('--trial') || process.argv.includes('--infra');
const isRelease = process.argv.includes('--release');

assert.ok(!(isTrial && isRelease), 'Use either --trial or --release, not both');

if (isTrial || isRelease) {
  const registryKey = resolveRegistryKey({
    required:
      isRelease || process.argv.some((a) => a.startsWith('--registry=')),
  });
  const registryUrl = registryKey ? REGISTRIES[registryKey] : null;

  if (isTrial) {
    const cwdPackagePath = join(process.cwd(), 'package.json');

    if (existsSync(cwdPackagePath)) {
      const cwdPackage = JSON.parse(readFileSync(cwdPackagePath, 'utf8'));
      const name = String(cwdPackage.name || '');

      if (name.startsWith('@claritynexus/')) {
        const isCore = corePublishableNames.has(name);
        const isPlugin = mideaPluginNames.has(name);

        assert.ok(
          isCore || isPlugin,
          `Trial publish is limited to core [${[...corePublishableNames].join(', ')}] or midea plugins [${[...mideaPluginNames].join(', ')}]`,
        );
        assert.equal(cwdPackage.private, undefined);
        assert.deepEqual(cwdPackage.publishConfig, { access: 'public' });
        assertNoSourcemapFiles(cwdPackage.files || []);

        if (isPlugin) {
          assert.equal(
            registryKey,
            'midea',
            `Commercial plugin ${name} may only trial-publish to midea (got ${registryKey ?? 'none'})`,
          );
          assert.equal(cwdPackage.license, 'SEE LICENSE IN LICENSE');
        }
      }
    }

    console.log(
      registryUrl
        ? `[release-approval] Trial publish allowed → ${registryKey} (${registryUrl}); formal approval still pending (${policy.status}); policy: ${fileURLToPath(import.meta.url)}`
        : `[release-approval] Trial publish allowed (core prepublishOnly); formal approval still pending (${policy.status}); policy: ${fileURLToPath(import.meta.url)}`,
    );
  } else {
    assert.equal(
      policy.status,
      'approved',
      'Release blocked: legal and distribution approvals are pending',
    );
    for (const key of approvals) {
      const approval = policy.approvals[key];

      assert.ok(
        approval?.reviewer?.trim() &&
          approval?.date?.trim() &&
          approval?.evidence?.trim(),
        `Missing approval evidence: ${key}`,
      );
    }
    throw new Error(
      'Release blocked: initialized policy is audit-only; an approved publication workflow is required',
    );
  }
} else {
  console.log(
    `[release-approval] 初始化校验通过；核心 trial: ${[...corePublishableNames].join(', ')}（midea|npm）；插件 trial: ${[...mideaPluginNames].join(', ')}（仅 midea）；审批状态: ${policy.status}；策略: ${fileURLToPath(import.meta.url)}`,
  );
}
