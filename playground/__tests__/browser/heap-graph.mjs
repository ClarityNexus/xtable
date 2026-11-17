export const HEAP_TARGET_PROPERTY = '__clarityHeapTarget';

/**
 * 分析快照中的强引用路径、支配关系和保留大小，不把快照结论等同于无泄漏证明。
 * @param {object} data - Chrome HeapProfiler 快照
 * @param {Set<number>} [baselineIds] - 基线快照节点标识，用于定位新增保留对象
 * @returns {object} 可序列化的图分析报告
 */
export function analyzeHeapSnapshot(data, baselineIds) {
  const { nodes, edges, strings } = data;
  const meta = data.snapshot.meta;
  const nf = meta.node_fields;
  const ef = meta.edge_fields;
  const nw = nf.length;
  const ew = ef.length;
  const ni = Object.fromEntries(nf.map((name, index) => [name, index]));
  const ei = Object.fromEntries(ef.map((name, index) => [name, index]));
  for (const field of ['type', 'name', 'id', 'self_size', 'edge_count']) {
    if (ni[field] === undefined)
      throw new Error(`Missing node field: ${field}`);
  }
  for (const field of ['type', 'name_or_index', 'to_node']) {
    if (ei[field] === undefined)
      throw new Error(`Missing edge field: ${field}`);
  }
  const count = nodes.length / nw;
  const edgeCount = edges.length / ew;
  if (!Number.isInteger(count) || !Number.isInteger(edgeCount) || !count)
    throw new Error('Invalid heap graph dimensions');
  const nodeTypes = meta.node_types[ni.type];
  const edgeTypes = meta.edge_types[ei.type];
  const starts = new Uint32Array(count + 1);
  const incoming = new Int32Array(count).fill(-1);
  const next = new Int32Array(edgeCount).fill(-1);
  const sources = new Uint32Array(edgeCount);
  const destinations = new Uint32Array(edgeCount);
  const weak = new Uint8Array(edgeCount);
  const targets = new Map();
  let weakEdges = 0;
  let cursor = 0;
  for (let node = 0; node < count; node += 1) {
    starts[node] = cursor;
    const end = cursor + nodes[node * nw + ni.edge_count];
    if (end > edgeCount) throw new Error('Invalid edge count');
    for (; cursor < end; cursor += 1) {
      const offset = cursor * ew;
      const destination = edges[offset + ei.to_node] / nw;
      if (
        !Number.isInteger(destination) ||
        destination < 0 ||
        destination >= count
      )
        throw new Error('Invalid edge destination');
      sources[cursor] = node;
      destinations[cursor] = destination;
      const type = edgeTypes[edges[offset + ei.type]];
      if (type === 'weak') {
        weak[cursor] = 1;
        weakEdges += 1;
      } else {
        next[cursor] = incoming[destination];
        incoming[destination] = cursor;
      }
      if (
        type === 'property' &&
        strings[edges[offset + ei.name_or_index]] === HEAP_TARGET_PROPERTY
      ) {
        targets.set(node, destination);
      }
    }
  }
  starts[count] = cursor;
  if (cursor !== edgeCount) throw new Error('Invalid total edge count');

  function stringValue(node) {
    const offset = node * nw;
    const type = nodeTypes[nodes[offset + ni.type]];
    const name = strings[nodes[offset + ni.name]];
    if (type !== 'concatenated string' && type !== 'sliced string') return name;
    const parts = {};
    for (let edge = starts[node]; edge < starts[node + 1]; edge += 1) {
      const edgeOffset = edge * ew;
      const key = strings[edges[edgeOffset + ei.name_or_index]];
      if (key === 'first' || key === 'second' || key === 'parent')
        parts[key] = destinations[edge];
    }
    if (
      type === 'concatenated string' &&
      parts.first !== undefined &&
      parts.second !== undefined
    )
      return stringValue(parts.first) + stringValue(parts.second);
    // 切片偏移不在快照边中公开，不能把父串冒充目标标识。
    return name;
  }

  // 广度优先记录最短根路径；弱引用不参与可达性和支配关系。
  const pathEdge = new Int32Array(count).fill(-1);
  const reachable = new Uint8Array(count);
  const queue = new Uint32Array(count);
  reachable[0] = 1;
  let reached = 1;
  for (let position = 0; position < reached; position += 1) {
    const node = queue[position];
    for (let edge = starts[node]; edge < starts[node + 1]; edge += 1) {
      const target = destinations[edge];
      if (weak[edge] || reachable[target]) continue;
      reachable[target] = 1;
      pathEdge[target] = edge;
      queue[reached++] = target;
    }
  }

  // Lengauer-Tarjan 使用迭代 DFS 和路径压缩，避免大型快照递归栈溢出。
  const order = new Uint32Array(count);
  const vertex = new Uint32Array(reached + 1);
  const parent = new Uint32Array(reached + 1);
  const dfsNodes = [0];
  const dfsEdges = [starts[0]];
  let visited = 1;
  order[0] = 1;
  while (dfsNodes.length) {
    const position = dfsNodes.length - 1;
    const node = dfsNodes[position];
    const edge = dfsEdges[position]++;
    if (edge >= starts[node + 1]) {
      dfsNodes.pop();
      dfsEdges.pop();
      continue;
    }
    const target = destinations[edge];
    if (weak[edge] || order[target]) continue;
    visited += 1;
    order[target] = visited;
    vertex[visited] = target;
    parent[visited] = order[node];
    dfsNodes.push(target);
    dfsEdges.push(starts[target]);
  }
  const semi = new Uint32Array(reached + 1);
  const label = new Uint32Array(reached + 1);
  const ancestor = new Uint32Array(reached + 1);
  const idom = new Uint32Array(reached + 1);
  const bucket = new Uint32Array(reached + 1);
  const bucketNext = new Uint32Array(reached + 1);
  for (let index = 1; index <= reached; index += 1) {
    semi[index] = index;
    label[index] = index;
  }
  function evaluate(index) {
    if (!ancestor[index]) return label[index];
    const chain = [];
    let current = index;
    while (ancestor[ancestor[current]]) {
      chain.push(current);
      current = ancestor[current];
    }
    for (let position = chain.length - 1; position >= 0; position -= 1) {
      const child = chain[position];
      const owner = ancestor[child];
      if (semi[label[owner]] < semi[label[child]]) label[child] = label[owner];
      ancestor[child] = ancestor[owner];
    }
    return label[index];
  }
  for (let index = reached; index > 1; index -= 1) {
    const node = vertex[index];
    for (let edge = incoming[node]; edge !== -1; edge = next[edge]) {
      const predecessor = order[sources[edge]];
      if (!predecessor) continue;
      semi[index] = Math.min(semi[index], semi[evaluate(predecessor)]);
    }
    bucketNext[index] = bucket[semi[index]];
    bucket[semi[index]] = index;
    ancestor[index] = parent[index];
    let child = bucket[parent[index]];
    bucket[parent[index]] = 0;
    while (child) {
      const candidate = evaluate(child);
      idom[child] = semi[candidate] < semi[child] ? candidate : parent[index];
      child = bucketNext[child];
    }
  }
  for (let index = 2; index <= reached; index += 1) {
    if (idom[index] !== semi[index]) idom[index] = idom[idom[index]];
  }
  const retained = new Float64Array(reached + 1);
  const nativeRetained = new Float64Array(reached + 1);
  const totals = new Map();
  let unreachableBytes = 0;
  for (let node = 0; node < count; node += 1) {
    const offset = node * nw;
    const type = nodeTypes[nodes[offset + ni.type]];
    const name = strings[nodes[offset + ni.name]];
    const bytes = nodes[offset + ni.self_size];
    const index = order[node];
    const key = `${type}:${name}`;
    const total = totals.get(key) ?? {
      name: key,
      count: 0,
      bytes: 0,
      reachableBytes: 0,
    };
    total.count += 1;
    total.bytes += bytes;
    if (index) {
      total.reachableBytes += bytes;
      retained[index] = bytes;
      if (
        type === 'native' ||
        /system \/ (JSArrayBufferData|External)/.test(name)
      )
        nativeRetained[index] = bytes;
    } else unreachableBytes += bytes;
    totals.set(key, total);
  }
  for (let index = reached; index > 1; index -= 1) {
    retained[idom[index]] += retained[index];
    nativeRetained[idom[index]] += nativeRetained[index];
  }
  function describe(node) {
    const offset = node * nw;
    const index = order[node];
    return {
      id: nodes[offset + ni.id],
      type: nodeTypes[nodes[offset + ni.type]],
      name: strings[nodes[offset + ni.name]].slice(0, 200),
      selfBytes: nodes[offset + ni.self_size],
      reachable: Boolean(index),
      retainedBytes: index ? retained[index] : null,
      nativeOrExternalRetainedBytes: index ? nativeRetained[index] : null,
    };
  }
  function details(node) {
    const path = [];
    let current = node;
    while (current && pathEdge[current] !== -1) {
      const edge = pathEdge[current];
      const offset = edge * ew;
      const type = edgeTypes[edges[offset + ei.type]];
      const name = edges[offset + ei.name_or_index];
      path.push({
        from: describe(sources[edge]),
        edge: {
          type,
          name: type === 'element' || type === 'hidden' ? name : strings[name],
        },
        to: describe(current),
      });
      current = sources[edge];
    }
    return {
      ...describe(node),
      immediateDominator:
        order[node] > 1 ? describe(vertex[idom[order[node]]]) : null,
      retainingPath: path.reverse(),
    };
  }
  const largest = Array.from(queue.subarray(1, reached))
    .sort((a, b) => retained[order[b]] - retained[order[a]])
    .slice(0, 20)
    .map(details);
  const newDominators = baselineIds
    ? Array.from(queue.subarray(1, reached))
        .filter((node) => !baselineIds.has(nodes[node * nw + ni.id]))
        .sort((a, b) => retained[order[b]] - retained[order[a]])
        .slice(0, 20)
        .map(details)
    : [];
  return {
    model:
      'Root node 0; all edges except weak are treated as strong; retained size is dominated snapshot self_size, not process memory.',
    limitations: [
      'Internal/shortcut and ephemeron edges are conservatively included; this is not Chrome DevTools ownership filtering.',
      'Native/external classification is heuristic; native retained bytes alone do not prove retained Vue components.',
      'Unreachable nodes have no strong root path or retained-size claim; one snapshot or bounded growth does not prove absence of leaks.',
    ],
    nodeCount: count,
    reachableNodes: reached,
    unreachableNodes: count - reached,
    weakEdges,
    reachableSelfBytes: retained[1],
    nativeOrExternalSelfBytes: nativeRetained[1],
    unreachableSelfBytes: unreachableBytes,
    targets: [...targets].map(([node, value]) => ({
      kind: stringValue(value),
      ...details(node),
    })),
    largestDominators: largest,
    newDominators,
    totals: [...totals.values()],
  };
}
