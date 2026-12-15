import { readFile } from 'node:fs/promises';
import { SourceMapConsumer } from 'source-map-js';

const output = new URL(
  '../../../site/dist/performance/',
  import.meta.url,
);

/**
 * 映射生产采样栈的位置，保留生成代码坐标供原始 profile 交叉核对。
 * @param {Array<object>} frames - CDP/性能采样调用帧列表
 * @param {(url: URL | string, encoding?: string) => Promise<string | Buffer>} [loadFile] - 读取 sourcemap 的文件加载器；缺省为 `fs/promises.readFile`
 * @returns {Promise<Array<object>>} 附带 `original` / `source` 映射信息的调用帧
 */
export async function mapProductionFrames(frames, loadFile = readFile) {
  const maps = new Map();
  const result = [];
  for (const frame of frames) {
    if (!frame.url || frame.lineNumber < 0) {
      result.push(frame);
      continue;
    }
    const pathname = new URL(frame.url).pathname;
    if (!pathname.startsWith('/__performance-production/assets/')) {
      result.push(frame);
      continue;
    }
    const asset = new URL(
      pathname.slice('/__performance-production/'.length),
      output,
    );
    if (!maps.has(pathname)) {
      maps.set(
        pathname,
        new SourceMapConsumer(
          JSON.parse(await loadFile(new URL(`${asset.href}.map`), 'utf8')),
        ),
      );
    }
    const original = maps.get(pathname).originalPositionFor({
      line: frame.lineNumber + 1,
      column: frame.columnNumber,
    });
    // 消费者 sourcemap 指向包的 ESM 产物，再沿包 sourcemap 回到源码。
    const packageAsset = original.source
      ? new URL(original.source, asset)
      : null;
    if (
      original.line != null &&
      packageAsset &&
      /\/packages\//.test(packageAsset.pathname) &&
      /\/es\/.+\.m?js$/.test(packageAsset.pathname)
    ) {
      if (!maps.has(packageAsset.href)) {
        maps.set(
          packageAsset.href,
          new SourceMapConsumer(
            JSON.parse(
              await loadFile(new URL(`${packageAsset.href}.map`), 'utf8'),
            ),
          ),
        );
      }
      const source = maps.get(packageAsset.href).originalPositionFor({
        line: original.line,
        column: original.column,
      });
      result.push({ ...frame, original, source });
    } else {
      result.push({ ...frame, original });
    }
  }
  return result;
}

/**
 * 汇总各调用树节点的自身及包含子调用的采样时间，包含时间不可相加。
 * @param {{ nodes: Array<object>, samples?: number[], timeDeltas?: number[] }} profile - CPU profile
 * @returns {Array<object>} 按 `selfUs` 降序的节点摘要（含 callFrame 与耗时）
 */
export function summarizeProfile(profile) {
  const nodes = new Map(profile.nodes.map((node) => [node.id, node]));
  const parents = new Map();
  const totals = new Map();
  for (const node of profile.nodes) {
    for (const child of node.children ?? []) parents.set(child, node.id);
    totals.set(node.id, { selfUs: 0, inclusiveUs: 0 });
  }
  for (let i = 0; i < (profile.samples?.length ?? 0); i += 1) {
    const id = profile.samples[i];
    const duration = profile.timeDeltas[i] ?? 0;
    totals.get(id).selfUs += duration;
    for (let current = id; current != null; current = parents.get(current)) {
      totals.get(current).inclusiveUs += duration;
    }
  }
  return [...nodes.values()]
    .map(({ id, callFrame }) => ({
      nodeId: id,
      ...callFrame,
      ...totals.get(id),
    }))
    .filter(({ inclusiveUs }) => inclusiveUs > 0)
    .sort((a, b) => b.selfUs - a.selfUs);
}
