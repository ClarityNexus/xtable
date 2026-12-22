import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { compile } from 'sass';

const packages = new URL('../../packages/', import.meta.url);

/**
 * 列举带 package.json 的包根，包含 packages/ui 下的适配包
 * @returns {Array<{ name: string, root: URL }>} 包目录
 */
function listPackageRoots() {
  const roots = [];

  for (const folder of readdirSync(packages, { withFileTypes: true })) {
    if (!folder.isDirectory()) continue;

    const root = new URL(`${folder.name}/`, packages);

    if (existsSync(new URL('package.json', root))) {
      roots.push({ name: folder.name, root });
      continue;
    }

    for (const child of readdirSync(root, { withFileTypes: true })) {
      if (!child.isDirectory()) continue;

      const childRoot = new URL(`${child.name}/`, root);

      if (existsSync(new URL('package.json', childRoot)))
        roots.push({ name: `${folder.name}/${child.name}`, root: childRoot });
    }
  }

  return roots;
}

for (const folder of listPackageRoots()) {
  const root = folder.root;
  const require = createRequire(new URL('package.json', root));
  const metadata = require('./package.json');

  if (!metadata.style) continue;

  const [packed] = JSON.parse(
    execFileSync('npm', ['pack', '--dry-run', '--ignore-scripts', '--json'], {
      cwd: root,
      encoding: 'utf8',
    }),
  );

  assert.equal(metadata.style, './theme/index.css');
  assert.equal(metadata.exports['./theme/*'], './theme/*');

  if (['shared', 'xtable'].includes(folder.name)) {
    for (const name of ['var', 'spreadsheet']) {
      const path = require.resolve(
        `${metadata.name}/theme/src/styles/${name}.scss`,
      );
      assert.equal(
        compile(path).css,
        '',
        `${metadata.name}: ${name} module must not emit CSS without a mixin call`,
      );
    }
  }

  if (folder.name === 'shared') {
    assert.throws(
      () => require.resolve(`${metadata.name}/styles/density.scss`),
      {
        code: 'ERR_PACKAGE_PATH_NOT_EXPORTED',
      },
    );
    const spreadsheet = require.resolve(
      `${metadata.name}/theme/src/styles/spreadsheet.scss`,
    );
    assert.equal(
      compile(spreadsheet).css,
      '',
      'Importing shared density mixins must not emit theme CSS',
    );
  }

  for (const path of ['theme/index.css', 'theme/src/index.scss']) {
    assert.ok(
      packed.files.some((file) => file.path === path),
      `${metadata.name}: missing ${path}`,
    );
    assert.equal(
      require.resolve(`${metadata.name}/${path}`),
      fileURLToPath(new URL(path, root)),
    );
  }

  assert.ok(
    !packed.files.some(
      (file) => file.path.endsWith('.css') && !file.path.startsWith('theme/'),
    ),
    `${metadata.name}: CSS outside theme/`,
  );
  assert.ok(!packed.files.some((file) => file.path.startsWith('src/')));

  for (const file of packed.files.filter((file) =>
    file.path.endsWith('.scss'),
  )) {
    assert.equal(
      readFileSync(new URL(file.path, root), 'utf8'),
      readFileSync(new URL(file.path.replace(/^theme\//, ''), root), 'utf8'),
      `${metadata.name}: SCSS source changed during packaging`,
    );
  }

  const result = compile(fileURLToPath(new URL('theme/src/index.scss', root)), {
    importers: [
      {
        findFileUrl(url) {
          return url.startsWith('@claritynexus/')
            ? pathToFileURL(require.resolve(url))
            : null;
        },
      },
    ],
  });

  assert.ok(result.css.length, `${metadata.name}: empty compiled theme`);
  assert.ok(
    result.loadedUrls.every(
      (url) =>
        !fileURLToPath(url).includes('/src/') ||
        fileURLToPath(url).includes('/theme/src/'),
    ),
    `${metadata.name}: published SCSS depends on unpublished source`,
  );
  console.log(
    `[verify-theme] ${metadata.name}: CSS, SCSS, exports and pack passed`,
  );
}
