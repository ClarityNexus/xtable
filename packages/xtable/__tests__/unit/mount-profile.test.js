import {
  mapProductionFrames,
  summarizeProfile,
} from '../../../../devkit/helpers/browser/mount-profile.mjs';

describe('mount CPU profile summary', () => {
  it('keeps repeated functions in separate call-tree nodes and accumulates ancestors', () => {
    const callFrame = { functionName: 'work', url: '', lineNumber: 0 };
    const frames = summarizeProfile({
      nodes: [
        { id: 1, callFrame: { functionName: '(root)' }, children: [2, 3] },
        { id: 2, callFrame, children: [4] },
        { id: 3, callFrame },
        { id: 4, callFrame: { functionName: 'child' } },
      ],
      samples: [2, 4, 3, 4],
      timeDeltas: [100, 200, 300, 400],
    });
    const byId = new Map(frames.map((frame) => [frame.nodeId, frame]));

    expect(byId.get(1)).toMatchObject({ selfUs: 0, inclusiveUs: 1000 });
    expect(byId.get(2)).toMatchObject({ selfUs: 100, inclusiveUs: 700 });
    expect(byId.get(3)).toMatchObject({ selfUs: 300, inclusiveUs: 300 });
    expect(byId.get(4)).toMatchObject({ selfUs: 600, inclusiveUs: 600 });
    expect(frames.map((frame) => frame.nodeId)).toEqual([4, 3, 2, 1]);
  });

  it('handles profiles without samples', () => {
    expect(summarizeProfile({ nodes: [] })).toEqual([]);
  });

  it('leaves native, source and non-fixture frames unmapped', async () => {
    const frames = [
      { functionName: '(idle)', url: '', lineNumber: -1 },
      { url: 'https://localhost:3100/@fs/source.js', lineNumber: 10 },
      { url: 'https://localhost:3100/script.js', lineNumber: 0 },
    ];

    expect(await mapProductionFrames(frames)).toEqual(frames);
  });

  it('maps consumer and package coordinates separately and reuses each map', async () => {
    const consumer = {
      version: 3,
      sources: ['../../../../packages/xtable/es/index.mjs'],
      names: [],
      mappings: 'AAAA',
    };
    const packageMap = {
      version: 3,
      sources: ['../src/hooks/use-row-index.js'],
      names: ['resolveRowIndex'],
      mappings: 'AAAAA',
    };
    const loadFile = vi
      .fn()
      .mockResolvedValueOnce(JSON.stringify(consumer))
      .mockResolvedValueOnce(JSON.stringify(packageMap));
    const frame = {
      url: 'https://localhost:3100/__performance-production/assets/index.js',
      lineNumber: 0,
      columnNumber: 0,
      selfUs: 100,
    };
    const frames = await mapProductionFrames([frame, frame], loadFile);

    expect(loadFile).toHaveBeenCalledTimes(2);
    expect(frames[0]).toMatchObject({
      ...frame,
      original: { line: 1, column: 0 },
      source: {
        source: '../src/hooks/use-row-index.js',
        line: 1,
        column: 0,
        name: 'resolveRowIndex',
      },
    });
    expect(frames[1]).toEqual(frames[0]);
  });
});
