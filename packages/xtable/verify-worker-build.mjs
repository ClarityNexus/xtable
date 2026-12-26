import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const outputs = ['es/index.mjs', 'cjs/index.js', 'umd/index.umd.js'];

for (const output of outputs) {
  const entryUrl = new URL(output, import.meta.url);

  const entry = readFileSync(entryUrl, 'utf8');

  for (const name of ['filter-sort']) {
    const pattern = new RegExp(
      "new URL\\([\"'`]((?:\\.\\./)?assets/" +
        name +
        "\\.worker-[^\"'`]+\\.js)[\"'`],",
    );

    const asset = entry.match(pattern)?.[1];

    assert.ok(asset, `${output}: missing relative ${name} Worker URL`);

    const script = readFileSync(new URL(asset, entryUrl), 'utf8');

    const replies = [];

    const self = { postMessage: (reply) => replies.push(reply) };

    // 直接执行发布产物，未打包的相对 import 会在此失败
    runInNewContext(script, { self, console }, { timeout: 5000 });
    assert.equal(typeof self.onmessage, 'function');

    self.onmessage({
      data: {
        id: 7,
        length: 4,
        columns: { region: ['A', 'B', 'A', 'A'], amount: [2, 99, 5, 5] },
        controlledEntries: [['region', ['A']]],
        sorts: [{ prop: 'amount', order: 'descending' }],
      },
    });
    assert.deepEqual(JSON.parse(JSON.stringify(replies)), [
      { id: 7, result: [2, 3, 0] },
    ]);

    console.log(`[verify-worker-build] ${output}: ${asset} passed`);
  }
}
