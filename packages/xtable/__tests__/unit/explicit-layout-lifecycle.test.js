import { nextTick } from 'vue';
import { mountTable, autoCleanupDom } from './helpers/mount-table';
import { flush } from './helpers/async';

const layout = vi.hoisted(() => ({ update: null, sync: null }));

vi.mock('@claritynexus/shared', async (importOriginal) => {
  const shared = await importOriginal();
  return {
    ...shared,
    useVirtualScroll(options) {
      const api = shared.useVirtualScroll(options);
      layout.update = vi.fn(api.updateItemsSize);
      layout.sync = vi.fn(api.syncScrollPositionFromDom);
      return {
        ...api,
        updateItemsSize: layout.update,
        syncScrollPositionFromDom: layout.sync,
      };
    },
  };
});

describe('explicit table layout scheduling', () => {
  autoCleanupDom();

  it('coalesces same-tick API requests and accepts later requests', async () => {
    const wrapper = mountTable({
      data: [{ id: 'r1' }],
      columns: [{ prop: 'id', width: 100 }],
    });
    try {
      await flush();
      layout.update.mockClear();
      layout.sync.mockClear();
      wrapper.vm.doLayout();
      wrapper.vm.doLayout();
      wrapper.vm.doLayout();
      expect(layout.update).not.toHaveBeenCalled();
      await nextTick();
      expect(layout.update).toHaveBeenCalledTimes(1);
      expect(layout.sync).toHaveBeenCalledTimes(1);
      wrapper.vm.doLayout();
      await nextTick();
      expect(layout.update).toHaveBeenCalledTimes(2);
      expect(layout.sync).toHaveBeenCalledTimes(2);
    } finally {
      wrapper.unmount();
    }
  });

  it('ignores queued and retained API requests after unmount', async () => {
    const wrapper = mountTable({
      data: [{ id: 'r1' }],
      columns: [{ prop: 'id', width: 100 }],
    });
    await flush();
    const doLayout = wrapper.vm.doLayout;
    doLayout();
    wrapper.unmount();
    layout.update.mockClear();
    layout.sync.mockClear();
    doLayout();
    await nextTick();
    expect(layout.update).not.toHaveBeenCalled();
    expect(layout.sync).not.toHaveBeenCalled();
  });
});
