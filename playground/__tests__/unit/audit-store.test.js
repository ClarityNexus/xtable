import { accessSceneAudit } from '../../src/scenes/audit-store';

describe('local demo audit transactions', () => {
  afterEach(() => vi.unstubAllGlobals());

  function fixture() {
    const request = {};
    const operation = { result: [{ planId: 'persisted' }] };
    const store = {
      add: vi.fn(() => operation),
      getAll: vi.fn(() => operation),
    };
    const transaction = { objectStore: () => store };
    const database = { transaction: vi.fn(() => transaction), close: vi.fn() };
    vi.stubGlobal('indexedDB', { open: () => request });
    request.result = database;
    return { request, transaction, database, store };
  }

  it('waits for transaction completion before accepting an audit write', async () => {
    const { request, transaction, database, store } = fixture();
    const event = { planId: 'new', context: { actorId: 'demo' } };
    let settled = false;
    const pending = accessSceneAudit(event).then(() => {
      settled = true;
    });
    request.onsuccess();
    await Promise.resolve();
    expect(store.add).toHaveBeenCalledWith(event);
    expect(settled).toBe(false);
    transaction.oncomplete();
    await pending;
    expect(database.close).toHaveBeenCalledOnce();
  });

  it('rejects aborted audit transactions rather than acknowledging persistence', async () => {
    const { request, transaction, database } = fixture();
    const pending = accessSceneAudit({ planId: 'new' });
    request.onsuccess();
    await Promise.resolve();
    transaction.error = new Error('quota unavailable');
    transaction.onabort();
    await expect(pending).rejects.toThrow('quota unavailable');
    expect(database.close).toHaveBeenCalledOnce();
  });

  it('reads previous records and reports database open failure', async () => {
    const { request, transaction } = fixture();
    const pending = accessSceneAudit();
    request.onsuccess();
    await Promise.resolve();
    transaction.oncomplete();
    await expect(pending).resolves.toEqual([{ planId: 'persisted' }]);
    const failed = accessSceneAudit();
    request.error = new Error('database unavailable');
    request.onerror();
    await expect(failed).rejects.toThrow('database unavailable');
  });
});
