import { createTableActionRuntime } from '../../src/utils/table-action-plan';

const initial = () => ({ filters: {}, sorts: {}, rules: [] });
const plan = (
  actions = [{ type: 'setFilters', filters: { status: ['open'] } }],
) => ({
  id: 'p1',
  source: 'template',
  intent: 'filter',
  confidence: 1,
  actions,
});

function fixture(options) {
  let state = initial();
  const host = {
    getState: () => state,
    setState: vi.fn((value) => {
      state = value;
    }),
    audit: vi.fn(),
  };
  return { host, runtime: createTableActionRuntime(host, options) };
}

describe('table action runtime', () => {
  it('restores configuration if context changes during an asynchronous write', async () => {
    const { host, runtime } = fixture();
    const context = {
      actorId: 'user-1',
      resourceId: 'source-1',
      dataVersion: 'v1',
    };
    host.getContext = () => context;
    const original = host.setState.getMockImplementation();
    host.setState.mockImplementationOnce(async (value) => {
      original(value);
      context.dataVersion = 'v2';
    });
    await expect(runtime.apply(runtime.preview(plan()))).rejects.toThrow(
      'context is stale',
    );
    expect(host.getState()).toEqual(initial());
    expect(host.audit).not.toHaveBeenCalled();
  });
  it.each(['actorId', 'resourceId', 'dataVersion'])(
    'rejects changed host %s before configuration writes',
    async (field) => {
      const { host, runtime } = fixture();
      const context = {
        actorId: 'user-1',
        resourceId: 'source-1',
        dataVersion: 'v1',
      };
      host.getContext = () => context;
      const token = runtime.preview(plan());
      token.context[field] = 'forged';
      context[field] = 'new';
      await expect(runtime.apply(token)).rejects.toThrow('context is stale');
      expect(host.setState).not.toHaveBeenCalled();
      expect(host.audit).not.toHaveBeenCalled();
    },
  );

  it('audits host context and prevents rollback across source versions', async () => {
    const { host, runtime } = fixture();
    let context = {
      actorId: 'user-1',
      resourceId: 'source-1',
      dataVersion: 'v1',
    };
    host.getContext = () => context;
    const token = runtime.preview(plan());
    token.context.actorId = 'forged';
    const receipt = await runtime.apply(token);
    expect(host.audit.mock.calls[0][0].context).toEqual(context);
    context = { dataVersion: 'v2', resourceId: 'source-1', actorId: 'user-1' };
    await expect(runtime.rollback(receipt)).rejects.toThrow('context is stale');
    expect(host.getState().filters).toEqual({ status: ['open'] });
    context.dataVersion = 'v1';
    await runtime.rollback(receipt);
    expect(host.getState()).toEqual(initial());
  });

  it('rechecks context after asynchronous authorization and does not write stale data', async () => {
    const { host, runtime } = fixture();
    const context = {
      actorId: 'user-1',
      resourceId: 'source-1',
      dataVersion: 'v1',
    };
    host.getContext = () => context;
    host.authorize = async () => {
      context.dataVersion = 'v2';
      return true;
    };
    await expect(runtime.apply(runtime.preview(plan()))).rejects.toThrow(
      'stale',
    );
    expect(host.setState).not.toHaveBeenCalled();
  });

  it.each([
    null,
    {},
    { actorId: '', resourceId: 'source', dataVersion: 'v1' },
    { actorId: 'user', resourceId: 'source', dataVersion: 1 },
    { actorId: 'user', resourceId: 'source', dataVersion: 'v1', extra: true },
  ])('rejects malformed host context %j', (context) => {
    const { host, runtime } = fixture();
    host.getContext = () => context;
    expect(() => runtime.preview(plan())).toThrow('context');
  });

  it('previews, applies and rolls back optional pivot configuration', async () => {
    const { host, runtime } = fixture();
    host.getState().pivot = null;
    const config = {
      rows: ['warehouse'],
      columns: [],
      values: [{ field: 'quantity', aggregate: 'sum' }],
    };
    const token = runtime.preview(plan([{ type: 'setPivot', pivot: config }]));
    expect(token.diff).toEqual([
      { field: 'pivot', before: null, after: config },
    ]);
    expect(host.getState().pivot).toBeNull();
    const receipt = await runtime.apply(token);
    expect(host.getState().pivot).toEqual(config);
    await runtime.rollback(receipt);
    expect(host.getState().pivot).toBeNull();
    expect(() =>
      runtime.preview(plan([{ type: 'setPivot', pivot: [] }])),
    ).toThrow('Pivot');
    expect(() =>
      runtime.preview(plan([{ type: 'setPivot', pivot: { query: () => [] } }])),
    ).toThrow();
  });

  it('requires an initialized pivot field when previewing pivot actions', () => {
    const { runtime } = fixture();
    expect(() =>
      runtime.preview(plan([{ type: 'setPivot', pivot: null }])),
    ).toThrow();
  });

  it('previews without mutation, applies every supported action and rolls back', async () => {
    const { host, runtime } = fixture();
    const token = runtime.preview(
      plan([
        { type: 'setFilters', filters: { status: ['open'] } },
        { type: 'setSorts', sorts: { qty: 'descending' } },
        {
          type: 'setFormatRules',
          rules: [{ field: 'qty', op: 'gt', value: 0 }],
        },
      ]),
    );
    expect(host.getState()).toEqual(initial());
    expect(token.diff).toHaveLength(3);
    expect(token.rollback.map((action) => action.type)).toEqual([
      'setFormatRules',
      'setSorts',
      'setFilters',
    ]);
    const receipt = await runtime.apply(token);
    expect(host.getState()).toEqual(token.after);
    expect(host.audit).toHaveBeenCalledWith(
      expect.objectContaining({
        planId: 'p1',
        operation: 'apply',
        before: initial(),
      }),
    );
    await runtime.rollback(receipt);
    expect(host.getState()).toEqual(initial());
    expect(host.audit).toHaveBeenLastCalledWith(
      expect.objectContaining({ operation: 'rollback' }),
    );
    await expect(runtime.rollback(receipt)).rejects.toThrow(
      'already rolled back',
    );
    await expect(runtime.apply(token)).rejects.toThrow('already applied');
  });

  it('requires low confidence confirmation and rechecks authorization', async () => {
    const { host, runtime } = fixture();
    const token = runtime.preview({ ...plan(), confidence: 0.2 });
    await expect(runtime.apply(token)).rejects.toThrow('confirmation');
    host.authorize = vi.fn(() => false);
    await expect(runtime.apply(token, { confirmed: true })).rejects.toThrow(
      'not authorized',
    );
    expect(host.setState).not.toHaveBeenCalled();
    host.authorize.mockReturnValue(true);
    await runtime.apply(token, { confirmed: true });
  });

  it('rejects stale previews and rollback after subsequent configuration changes', async () => {
    const { host, runtime } = fixture();
    const token = runtime.preview(plan());
    host.getState().sorts = { qty: 'ascending' };
    await expect(runtime.apply(token)).rejects.toThrow('stale');
    const receipt = await runtime.apply(runtime.preview(plan()));
    host.getState().rules.push({ field: 'qty' });
    await expect(runtime.rollback(receipt)).rejects.toThrow('stale');
  });

  it('does not trust modified tokens or externally supplied rollback', async () => {
    const { host, runtime } = fixture();
    const token = runtime.preview(plan());
    token.after.filters = { malicious: ['value'] };
    token.plan.actions = [];
    const receipt = await runtime.apply(token);
    expect(host.getState().filters).toEqual({ status: ['open'] });
    receipt.before.filters = { malicious: ['rollback'] };
    await runtime.rollback(receipt);
    expect(host.getState()).toEqual(initial());
    expect(() => runtime.validate({ ...plan(), rollback: [] })).toThrow(
      'Unknown plan',
    );
  });

  it('restores state when writing or auditing fails and reports restoration failure', async () => {
    const { host, runtime } = fixture();
    host.audit.mockRejectedValueOnce(new Error('audit unavailable'));
    await expect(runtime.apply(runtime.preview(plan()))).rejects.toThrow(
      'audit unavailable',
    );
    expect(host.getState()).toEqual(initial());
    host.setState.mockImplementationOnce(() => {
      throw new Error('write failed');
    });
    await expect(runtime.apply(runtime.preview(plan()))).rejects.toThrow(
      'write failed',
    );
    expect(host.getState()).toEqual(initial());
    host.setState.mockRejectedValue(new Error('offline'));
    await expect(runtime.apply(runtime.preview(plan()))).rejects.toBeInstanceOf(
      AggregateError,
    );
  });

  it('serializes concurrent writes and allows recovery after completion', async () => {
    const { host, runtime } = fixture();
    let resolve;
    host.authorize = () =>
      new Promise((done) => {
        resolve = done;
      });
    const first = runtime.apply(runtime.preview(plan()));
    await expect(runtime.apply(runtime.preview(plan()))).rejects.toThrow(
      'in progress',
    );
    resolve(true);
    await first;
    host.authorize = () => true;
    await runtime.apply(runtime.preview(plan()));
  });

  it.each([
    [{ type: 'patchCells', patches: [], requireConfirm: true }],
    [{ type: 'constructor', rules: [] }],
    [{ type: 'setFilters', filters: { status: 'open' } }],
    [{ type: 'setSorts', sorts: { qty: 'desc' } }],
    [{ type: 'setFormatRules', rules: [null] }],
    [{ type: 'setFilters', filters: {}, extra: true }],
    [{ type: 'setFormatRules', rules: [{ value: NaN }] }],
    [{ type: 'setFormatRules', rules: [{ value: undefined }] }],
    [{ type: 'setFormatRules', rules: [{ value: () => true }] }],
    [{ type: 'setFormatRules', rules: [{ value: new Date() }] }],
    [{ type: 'setFilters', filters: JSON.parse('{"__proto__":[]}') }],
  ])('rejects unsupported or non-serializable actions: %j', (action) => {
    const { runtime } = fixture();
    expect(() => runtime.validate(plan([action]))).toThrow();
  });

  it('enforces action bounds, cyclic data and JSON round-trip', () => {
    const { runtime } = fixture({ maxActions: 1 });
    expect(runtime.validate(JSON.parse(JSON.stringify(plan())))).toEqual(
      plan(),
    );
    expect(() => runtime.validate(plan([]))).toThrow();
    expect(() =>
      runtime.validate(plan([...plan().actions, ...plan().actions])),
    ).toThrow();
    const cyclic = plan();
    cyclic.self = cyclic;
    expect(() => runtime.validate(cyclic)).toThrow();
  });

  it('rejects sparse arrays and getters without executing them', () => {
    const { runtime } = fixture();
    expect(() =>
      runtime.validate(
        plan([{ type: 'setFilters', filters: { status: new Array(2) } }]),
      ),
    ).toThrow('sparse');
    const getter = vi.fn(() => []);
    const filters = {};
    Object.defineProperty(filters, 'status', { enumerable: true, get: getter });
    expect(() =>
      runtime.validate(plan([{ type: 'setFilters', filters }])),
    ).toThrow('accessors');
    expect(getter).not.toHaveBeenCalled();
  });
});
