import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { clarityTableProps } from '../../src/interface';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

/**
 * 从 shared TablePropsOptions 抽出可选属性名
 * @returns {string[]} 类型面属性名
 */
function readTablePropsOptionKeys() {
  const src = readFileSync(
    resolve(ROOT, '../shared/src/types.ts'),
    'utf8',
  );

  const start = src.indexOf('type TablePropsOptions');

  expect(start).toBeGreaterThanOrEqual(0);

  const brace = src.indexOf('{', start);

  let depth = 0;

  let end = -1;

  for (let i = brace; i < src.length; i += 1) {
    const ch = src[i];

    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;

      if (depth === 0) {
        end = i;
        break;
      }
    }
  }

  expect(end).toBeGreaterThan(brace);

  const body = src.slice(brace + 1, end);

  return [...body.matchAll(/^\s{2}([A-Za-z_]\w*)\??:/gm)].map(
    (match) => match[1],
  );
}

/** 仅出现在 TS 面的监听器形态字段（非 runtime props） */
const TYPE_ONLY_LISTENERS = new Set(['onEditHistoryChange']);

describe('clarityTableProps ↔ shared TablePropsOptions', () => {
  it('运行时 props 键与 TablePropsOptions 对齐（允许 TS 监听器字段）', () => {
    const typeKeys = readTablePropsOptionKeys();

    const runtimeKeys = Object.keys(clarityTableProps);

    const typeSet = new Set(typeKeys);

    const runtimeSet = new Set(runtimeKeys);

    const onlyRuntime = runtimeKeys.filter((key) => !typeSet.has(key));

    const onlyType = typeKeys.filter(
      (key) => !runtimeSet.has(key) && !TYPE_ONLY_LISTENERS.has(key),
    );

    expect(onlyRuntime).toEqual([]);
    expect(onlyType).toEqual([]);
  });
});
