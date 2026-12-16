import { describe, it, expect } from 'vitest';
import {
  analyzeHeapSnapshot,
  HEAP_TARGET_PROPERTY,
} from '../playwright/heap-graph.mjs';

function snapshot(graph) {
  const strings = [''];
  const intern = (value) => {
    if (!strings.includes(value)) strings.push(value);
    return strings.indexOf(value);
  };
  return {
    snapshot: {
      meta: {
        node_fields: ['type', 'name', 'id', 'self_size', 'edge_count'],
        node_types: [['synthetic', 'object', 'string']],
        edge_fields: ['type', 'name_or_index', 'to_node'],
        edge_types: [['property', 'weak']],
      },
    },
    strings,
    nodes: graph.flatMap((node, index) => [
      index === 0 ? 0 : 1,
      intern(node.name),
      index + 1,
      node.bytes ?? 10,
      node.edges.length,
    ]),
    edges: graph.flatMap((node) =>
      node.edges.flatMap(([target, weak = false, name = 'next']) => [
        weak ? 1 : 0,
        intern(name),
        target * 5,
      ]),
    ),
  };
}

describe('heap graph dominators', () => {
  it('excludes weak references and handles diamond ownership and cycles', () => {
    const report = analyzeHeapSnapshot(
      snapshot([
        { name: 'root', bytes: 0, edges: [[1], [2], [5, true]] },
        { name: 'left', edges: [[3]] },
        { name: 'right', edges: [[3]] },
        { name: 'shared', edges: [[4]] },
        { name: 'child', edges: [[3]] },
        { name: 'weakOnly', edges: [] },
      ]),
    );
    expect(report.reachableNodes).toBe(5);
    expect(report.unreachableSelfBytes).toBe(10);
    const shared = report.largestDominators.find(
      (node) => node.name === 'shared',
    );
    expect(shared.immediateDominator.name).toBe('root');
    expect(shared.retainedBytes).toBe(20);
    expect(shared.retainingPath.map(({ to }) => to.name)).toEqual([
      'left',
      'shared',
    ]);
    expect(
      report.largestDominators.find((node) => node.name === 'child')
        .immediateDominator.name,
    ).toBe('shared');
  });

  it('matches independently computed dominators over deterministic random graphs', () => {
    let seed = 42;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
    for (let run = 0; run < 100; run += 1) {
      const graph = Array.from({ length: 12 }, (_, index) => ({
        name: `n${index}`,
        bytes: index,
        edges: index < 11 ? [[index + 1]] : [],
      }));
      for (const node of graph)
        for (let target = 1; target < 12; target += 1)
          if (random() < 0.15) node.edges.push([target, random() < 0.2]);
      const dominators = graph.map(
        (_, index) => new Set(index ? graph.map((__, i) => i) : [0]),
      );
      let changed = true;
      while (changed) {
        changed = false;
        for (let index = 1; index < graph.length; index += 1) {
          const predecessors = graph.flatMap((node, from) =>
            node.edges.some(([to, weak]) => to === index && !weak)
              ? [from]
              : [],
          );
          const next = new Set(
            [...dominators[predecessors[0]]].filter((node) =>
              predecessors.every((from) => dominators[from].has(node)),
            ),
          );
          next.add(index);
          if (
            [...dominators[index]].some((node) => !next.has(node)) ||
            next.size !== dominators[index].size
          ) {
            dominators[index] = next;
            changed = true;
          }
        }
      }
      const report = analyzeHeapSnapshot(snapshot(graph));
      for (const node of report.largestDominators) {
        const index = Number(node.name.slice(1));
        const strict = [...dominators[index]].filter(
          (owner) => owner !== index,
        );
        const immediate = strict.find((owner) =>
          strict.every(
            (other) => other === owner || dominators[owner].has(other),
          ),
        );
        expect(node.immediateDominator.name).toBe(`n${immediate}`);
        expect(node.retainedBytes).toBe(
          graph.reduce(
            (total, item, i) =>
              total + (dominators[i].has(index) ? item.bytes : 0),
            0,
          ),
        );
      }
    }
  });

  it('reports marked targets and rejects corrupt graph offsets', () => {
    const input = snapshot([
      { name: 'root', edges: [[1]] },
      { name: 'instance', edges: [[2, false, HEAP_TARGET_PROPERTY]] },
      { name: 'audit-instance', edges: [] },
    ]);
    expect(analyzeHeapSnapshot(input).targets[0]).toMatchObject({
      kind: 'audit-instance',
      name: 'instance',
      reachable: true,
    });
    input.edges[2] = 7;
    expect(() => analyzeHeapSnapshot(input)).toThrow(
      'Invalid edge destination',
    );
  });

  it('decodes concatenated marker strings rather than their V8 node label', () => {
    const input = snapshot([
      { name: 'root', edges: [[1]] },
      { name: 'instance', edges: [[2, false, HEAP_TARGET_PROPERTY]] },
      {
        name: '(concatenated string)',
        edges: [
          [3, false, 'first'],
          [4, false, 'second'],
        ],
      },
      { name: 'live-home:', edges: [] },
      { name: 'instance', edges: [] },
    ]);
    input.snapshot.meta.node_types[0].push('concatenated string');
    input.nodes[2 * 5] = 3;
    expect(analyzeHeapSnapshot(input).targets[0].kind).toBe(
      'live-home:instance',
    );
  });
});
