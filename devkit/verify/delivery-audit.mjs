import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { packageDirectory } from '../package-directories.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));

const folders = [
  'shared',
  'xtable',
  'ui-element-plus',
  'ui-antdv-next',
  'ui-naive-ui',
  'ui-mdesign3',
  'plugin-pivot',
  'plugin-range',
  'plugin-find',
  'plugin-export',
  'plugin-format',
  'plugin-sparkline',
  'plugin-master-detail',
];

const output = mkdtempSync(join(tmpdir(), 'clarity-delivery-audit-'));

const components = new Map();

const edges = [];

const unresolved = [];

/**
 * 计算许可文本或构建产物的 SHA-256 指纹
 * @param {string | Buffer} content - 待计算指纹的文本或二进制文件内容
 * @returns {string} 十六进制编码的 SHA-256 摘要
 */
function hash(content) {
  return createHash('sha256').update(content).digest('hex');
}

/**
 * 定位工作区或已安装依赖的清单，受导出限制时沿入口目录向上查找
 * @param {string} name - 依赖包名称
 * @param {string} parent - 用作模块解析起点的父包清单绝对路径
 * @returns {string} 依赖 package.json 的绝对路径，无法定位时抛出异常
 */
function locateDependency(name, parent) {
  if (name.startsWith('@claritynexus/')) {
    const folder = name === '@claritynexus/xtable' ? 'xtable' : name.slice(9);

    const local = join(
      root,
      'packages',
      packageDirectory(folder),
      'package.json',
    );

    if (existsSync(local)) return local;
  }

  const require = createRequire(parent);

  try {
    return require.resolve(`${name}/package.json`);
  } catch {
    let directory = dirname(require.resolve(name));

    while (directory !== dirname(directory)) {
      const candidate = join(directory, 'package.json');

      if (
        existsSync(candidate) &&
        JSON.parse(readFileSync(candidate, 'utf8')).name === name
      )
        return candidate;

      directory = dirname(directory);
    }
    throw new Error(`Cannot resolve metadata for ${name}`);
  }
}

/**
 * 递归收集包的许可证据及依赖关系，去重已访问清单并记录无法解析的依赖
 * @param {string} manifest - 待收集包的 package.json 路径
 * @returns {string} 包名与版本组成的组件标识，同时更新组件、关系和未解析记录
 */
function collect(manifest) {
  const path = realpathSync(manifest);

  const metadata = JSON.parse(readFileSync(path, 'utf8'));

  const id = `${metadata.name}@${metadata.version}`;

  if (components.has(path)) return components.get(path).id;

  const directory = dirname(path);

  const notices = readdirSync(directory)
    .filter((name) => /^(?:license|licence|copying|notice)(?:\.|$)/i.test(name))
    .filter((name) => statSync(join(directory, name)).isFile())
    .map((name) => {
      const text = readFileSync(join(directory, name), 'utf8');

      return { file: name, sha256: hash(text), text };
    });

  components.set(path, {
    id,
    name: metadata.name,
    version: metadata.version,
    declaredLicense: metadata.license || null,
    notices,
    reviewStatus: 'pending',
  });

  for (const [kind, dependencies] of Object.entries({
    runtime: metadata.dependencies || {},
    peer: metadata.peerDependencies || {},
    optional: metadata.optionalDependencies || {},
  })) {
    for (const [name, requested] of Object.entries(dependencies)) {
      try {
        const target = collect(locateDependency(name, path));

        edges.push({ from: id, to: target, kind, requested });
      } catch (error) {
        unresolved.push({
          from: id,
          name,
          kind,
          requested,
          error: error.message,
        });
      }
    }
  }

  return id;
}

/**
 * 递归列举构建输出目录中的文件，缺少目录时提示先执行构建
 * @param {string} directory - 待遍历的构建目录路径
 * @returns {string[]} 目录及子目录下所有文件的路径
 */
function artifactFiles(directory) {
  if (!existsSync(directory)) throw new Error(`Build required: ${directory}`);

  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);

    return statSync(path).isDirectory() ? artifactFiles(path) : [path];
  });
}

const packages = folders.flatMap((folder) => {
  const directory = join(root, 'packages', packageDirectory(folder));

  if (!existsSync(join(directory, 'package.json'))) return [];

  const id = collect(join(directory, 'package.json'));

  const outputs = ['xtable', 'shared'].includes(folder)
    ? ['es', 'cjs', 'umd']
    : ['es', 'cjs'];

  const artifacts = outputs.flatMap((format) =>
    artifactFiles(join(directory, format)).map((path) => {
      const content = readFileSync(path);

      return {
        file: path.slice(directory.length + 1),
        bytes: content.length,
        sha256: hash(content),
      };
    }),
  );

  return { id, artifacts };
});

const unique = [
  ...new Map([...components.values()].map((item) => [item.id, item])).values(),
];

const report = {
  schema: 'clarity-delivery-audit',
  version: 1,
  createdAt: new Date().toISOString(),
  approvalStatus: 'pending',
  scope:
    'Installed runtime, peer and optional dependency graph; build output fingerprints',
  limitations: [
    'Metadata and collected notice texts are evidence, not legal approval.',
    'Includes installed optional and peer dependencies, not every target-platform variant.',
    'Build fingerprints are not packed tarball fingerprints or registry attestations.',
    'Sourcemap boundary and real tarball checks run separately in verify:consumer.',
  ],
  packages,
  components: unique,
  dependencies: edges,
  unresolved,
  missingNotices: unique
    .filter((item) => item.notices.length === 0)
    .map((item) => item.id),
};

const path = resolve(output, 'audit.json');

writeFileSync(path, `${JSON.stringify(report, null, 2)}\n`);

console.log(
  `[delivery-audit] ${packages.length} packages, ${unique.length} dependency components, ${unresolved.length} unresolved, ${report.missingNotices.length} without root notices`,
);

console.log(
  `[delivery-audit] Pending review evidence: ${basename(output)}/audit.json (${path})`,
);

if (unresolved.some((item) => item.kind === 'runtime')) process.exitCode = 1;
