import { readFile } from 'node:fs/promises';
import { SourceMap } from 'node:module';
import { basename, dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const assets = fileURLToPath(
  new URL('../../../playground/dist/performance/assets/', import.meta.url),
);
const root = fileURLToPath(new URL('../../../', import.meta.url));

/**
 * 将 CDP 主线程采样映射回当前生产产物对应的源码，汇总独占与包含子调用的耗时
 * @param {string} path - cpuprofile 文件路径
 * @returns {Promise<object>} 采样摘要，不代表精确函数计时或 Worker CPU
 */
async function summarize(path) {
  const profile = JSON.parse(await readFile(path, 'utf8'));
  const maps = new Map();
  const frames = new Map();
  const parents = new Map();
  const self = new Map();
  const inclusive = new Map();

  for (const node of profile.nodes) {
    const { callFrame } = node;
    const asset = basename(callFrame.url);

    if (asset.endsWith('.js') && !maps.has(asset)) {
      const map = await readFile(resolve(assets, `${asset}.map`), 'utf8')
        .then((text) => new SourceMap(JSON.parse(text)))
        .catch(() => null);

      maps.set(asset, map);
    }
    let original = maps
      .get(asset)
      ?.findEntry(callFrame.lineNumber, callFrame.columnNumber);
    let mappedFile = resolve(assets, original?.originalSource || asset);

    while (original?.originalSource?.includes('/packages/')) {
      if (!maps.has(mappedFile)) {
        const map = await readFile(`${mappedFile}.map`, 'utf8')
          .then((text) => new SourceMap(JSON.parse(text)))
          .catch(() => null);

        maps.set(mappedFile, map);
      }
      const next = maps
        .get(mappedFile)
        ?.findEntry(original.originalLine, original.originalColumn);

      if (!next?.originalSource) break;
      mappedFile = resolve(dirname(mappedFile), next.originalSource);
      original = next;
    }
    const name = callFrame.functionName || '(anonymous)';
    const location = original?.originalSource
      ? `${relative(root, mappedFile)}:${original.originalLine + 1}`
      : `${callFrame.url || '(native)'}:${callFrame.lineNumber + 1}`;

    frames.set(node.id, `${name} ${location}`);
    for (const child of node.children || []) parents.set(child, node.id);
  }

  let totalUs = 0;

  for (const [index, id] of profile.samples.entries()) {
    const duration = profile.timeDeltas[index];
    const frame = frames.get(id);

    if (!Number.isFinite(duration) || !frame)
      throw new TypeError('Invalid CPU profile sample');
    totalUs += duration;
    self.set(frame, (self.get(frame) || 0) + duration);
    // 同一源码帧在栈内重复时只记一次，避免递归重复累计。
    const stack = new Set();
    let cursor = id;

    while (cursor !== undefined) {
      stack.add(frames.get(cursor));
      cursor = parents.get(cursor);
    }
    for (const ancestor of stack)
      inclusive.set(ancestor, (inclusive.get(ancestor) || 0) + duration);
  }

  const rank = (values) =>
    [...values]
      .sort((left, right) => right[1] - left[1])
      .slice(0, 30)
      .map(([frame, duration]) => ({
        frame,
        sampledMs: Number((duration / 1000).toFixed(3)),
      }));

  return {
    file: path,
    sampleCount: profile.samples.length,
    sampledWindowMs: totalUs / 1000,
    exclusive: rank(self),
    inclusive: rank(inclusive),
  };
}

const profiles = process.argv.slice(2);

if (!profiles.length)
  throw new TypeError('Pass one or more main-thread .cpuprofile paths');

const reports = [];

for (const path of profiles) reports.push(await summarize(path));

console.log(
  JSON.stringify(
    {
      caveat:
        'Sampled main-thread stacks only, including idle/native/unmapped frames. Inclusive times overlap and must not be added. Map against the exact production assets used to capture these profiles, before rebuilding. Instrumentation and sampling overhead prevent comparison with unprofiled wall timings; not exact per-function CPU, LongTask attribution or Worker CPU.',
      reports,
    },
    null,
    2,
  ),
);
