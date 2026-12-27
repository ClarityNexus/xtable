import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

describe('package build external configuration', () => {
  it.each(['es', 'cjs'])(
    'keeps local entries internal in %s builds',
    (format) => {
      const script = `
        import { resolve } from 'node:path';
        import { createBuildConfig } from ${JSON.stringify(pathToFileURL(resolve(__dirname, '../../build/build.mjs')).href)};
        const { external } = createBuildConfig(import.meta.url, {}, process.argv[1]).build.rolldownOptions;
        console.log(JSON.stringify([
          external(resolve('src/index.js')),
          external('./src/index.js'),
          external('\\0virtual-module'),
          external('vue'),
          external('lodash-es'),
          external('@vueuse/core'),
        ]));
      `;
      const result = JSON.parse(
        execFileSync(
          process.execPath,
          ['--input-type=module', '-e', script, format],
          {
            encoding: 'utf8',
          },
        ),
      );

      expect(result).toEqual([
        false,
        false,
        false,
        true,
        format === 'es',
        format === 'es',
      ]);
    },
  );
});
