import { flush } from './helpers/async';
import {
  makeRows,
  baseColumns,
  mountTable,
  autoCleanupDom,
} from './helpers/mount-table';

describe('编辑–虚滚 epoch 协议', () => {
  autoCleanupDom();

  it('等长 updateRow 后行内容与当前行身份保持一致', async () => {
    const wrapper = mountTable({
      data: makeRows(20),
      columns: baseColumns,
      height: 240,
      virtualized: true,
      highlightCurrentRow: true,
    });

    await flush();

    const before = wrapper.vm.dataSource.data[0];

    wrapper.vm.setCurrentRow(before);
    await flush();
    wrapper.vm.updateRow(before, { name: 'patched' });
    await flush();

    const after = wrapper.vm.dataSource.data[0];

    expect(after).not.toBe(before);
    expect(after.name).toBe('patched');
    expect(wrapper.find('.clarity-xtable--row-current').exists()).toBe(true);

    const emittedBefore = wrapper.emitted('current-change')?.length ?? 0;

    wrapper.vm.setCurrentRow(after);
    await flush();
    expect(wrapper.emitted('current-change')?.length ?? 0).toBe(emittedBefore);

    wrapper.unmount();
  });
});
