import { h } from 'vue';
import { RangePlugin } from '@claritynexus/plugin-range';
import { noteClipboard } from '@claritynexus/shared';
import { mountTable, autoCleanupDom } from './helpers/mount-table';
import { flush } from './helpers/async';

describe('range option switches', () => {
  autoCleanupDom();

  const originalExecCommand = document.execCommand;

  afterEach(() => {
    document.execCommand = originalExecCommand;
    noteClipboard('');
  });

  it.each(['paste', 'clear'])(
    'applies context-menu %s to the selected range as one undo entry',
    async (operation) => {
      document.execCommand = vi.fn(() => true);
      noteClipboard('10\n20');
      const wrapper = mountTable({
        plugins: [RangePlugin],
        rangeSelection: true,
        data: [
          { id: 'a', x: 1 },
          { id: 'b', x: 2 },
          { id: 'c', x: 3 },
        ],
        columns: [{ prop: 'x' }],
      });
      try {
        await flush();
        expect(
          wrapper.vm.setSelectionBoxes([
            { rowStart: 0, rowEnd: 1, columnStart: 0, columnEnd: 0 },
          ]),
        ).toBe(true);
        await wrapper
          .find('td[data-v-col-key="x"]')
          .trigger('contextmenu', { clientX: 20, clientY: 20 });
        await flush();
        const label = operation === 'paste' ? '粘贴' : '清除内容';
        const button = [
          ...document.querySelectorAll('.clarity-xtable--context-menu button'),
        ].find((item) => item.textContent.trim() === label);
        expect(button, `missing context menu action: ${label}`).toBeInstanceOf(
          HTMLButtonElement,
        );
        button.click();
        await flush();
        expect(wrapper.vm.dataSource.data.map(({ x }) => x)).toEqual(
          operation === 'paste' ? ['10', '20', 3] : ['', '', 3],
        );
        expect(
          wrapper.findAll('td[data-v-col-key="x"]').map((cell) => cell.text()),
        ).toEqual(operation === 'paste' ? ['10', '20', '3'] : ['', '', '3']);
        expect(wrapper.emitted('range-change')).toHaveLength(1);
        expect(wrapper.emitted('range-change')[0][0]).toMatchObject({
          operation,
          changedCells: [
            { prop: 'x', $index: 0 },
            { prop: 'x', $index: 1 },
          ],
        });
        expect(wrapper.vm.undo()).toBe(true);
        expect(wrapper.vm.dataSource.data.map(({ x }) => x)).toEqual([1, 2, 3]);
        expect(wrapper.vm.undo()).toBe(false);
      } finally {
        wrapper.unmount();
      }
    },
  );

  it('toggles statistics and the fill handle without clearing the selection', async () => {
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      data: [
        { id: 'a', amount: 10 },
        { id: 'b', amount: 20 },
      ],
      columns: [{ prop: 'amount' }],
    });

    await flush();
    const cells = wrapper.findAll('tbody td');

    await cells[0].trigger('mousedown', { button: 0 });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await cells[1].trigger('mousedown', { button: 0, shiftKey: true });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await flush();

    expect(wrapper.find('.clarity-xtable--range-status').exists()).toBe(true);
    expect(wrapper.find('.clarity-xtable--fill-handle').exists()).toBe(true);

    await wrapper.setProps({ rangeStats: false, rangeFill: false });
    await flush();

    expect(wrapper.find('.clarity-xtable--range-status').exists()).toBe(false);
    expect(wrapper.find('.clarity-xtable--fill-handle').exists()).toBe(false);
    expect(wrapper.find('.clarity-xtable--selection-frame').exists()).toBe(
      true,
    );

    await wrapper.setProps({ rangeStats: true, rangeFill: true });
    await flush();

    expect(wrapper.find('.clarity-xtable--range-status').exists()).toBe(true);
    expect(wrapper.find('.clarity-xtable--fill-handle').exists()).toBe(true);
    wrapper.unmount();
  });

  it('ignores mousedown on the row-drag handle so Sortable and range do not fight', async () => {
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      rowDrag: true,
      data: [
        { id: 'a', amount: 10 },
        { id: 'b', amount: 20 },
      ],
      columns: [{ prop: 'amount' }],
    });

    await flush();

    const handle = wrapper.find('.clarity-xtable--drag-handle');

    expect(handle.exists()).toBe(true);

    await handle.trigger('mousedown', { button: 0 });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await flush();

    expect(wrapper.find('.clarity-xtable--selection-frame').exists()).toBe(
      false,
    );
    expect(wrapper.find('.clarity-xtable--ranging').exists()).toBe(false);

    const amountCell = wrapper.find('td[data-v-col-key="amount"]');

    await amountCell.trigger('mousedown', { button: 0 });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await flush();

    expect(wrapper.find('.clarity-xtable--selection-frame').exists()).toBe(
      true,
    );

    wrapper.unmount();
  });

  it('exposes copy, paste, directional fill, clear and statistics for the actual range prop', async () => {
    document.execCommand = vi.fn(() => true);
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      data: [
        { id: 'a', x: 1, y: 2 },
        { id: 'b', x: 3, y: 4 },
      ],
      columns: [
        { prop: 'x', label: 'X' },
        { prop: 'y', label: 'Y' },
      ],
    });
    await flush();
    const cells = wrapper.findAll('tbody td');
    await cells[0].trigger('mousedown', { button: 0 });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await cells[3].trigger('mousedown', { button: 0, shiftKey: true });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await flush();

    expect(wrapper.vm.getSelectionBoxes()).toHaveLength(1);
    expect(wrapper.vm.copySelection({ withHeader: true })).toBe(
      'X\tY\n1\t2\n3\t4',
    );
    expect(wrapper.vm.getSelectionStats()).toMatchObject({
      count: 4,
      sum: 10,
      avg: 2.5,
      min: 1,
      max: 4,
    });

    wrapper.vm.fillSelection('down');
    await flush();
    expect(
      wrapper.vm.getFilteredAndSortedData().map(({ x, y }) => [x, y]),
    ).toEqual([
      [1, 2],
      [1, 2],
    ]);
    wrapper.vm.fillSelection('right');
    await flush();
    expect(
      wrapper.vm.getFilteredAndSortedData().map(({ x, y }) => [x, y]),
    ).toEqual([
      [1, 1],
      [1, 1],
    ]);

    await wrapper.vm.pasteToSelection('10\t20\n30\t40');
    await flush();
    expect(
      wrapper.vm.getFilteredAndSortedData().map(({ x, y }) => [x, y]),
    ).toEqual([
      ['10', '20'],
      ['30', '40'],
    ]);
    expect(wrapper.vm.getSelectionStats()).toMatchObject({
      sum: 100,
      min: 10,
      max: 40,
    });

    wrapper.vm.clearRangeValues();
    await flush();
    expect(
      wrapper.vm.getFilteredAndSortedData().map(({ x, y }) => [x, y]),
    ).toEqual([
      ['', ''],
      ['', ''],
    ]);
    expect(wrapper.vm.getSelectionBox()).not.toBeNull();
    expect(wrapper.vm.getSelectionStats()).toMatchObject({
      numeric: 0,
      min: null,
      max: null,
    });
    wrapper.unmount();
  });

  it('does not modify readonly columns through public range actions', async () => {
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      data: [
        { id: 'a', x: 1, y: 2 },
        { id: 'b', x: 3, y: 4 },
      ],
      columns: [{ prop: 'x', readonly: true }, { prop: 'y' }],
    });
    await flush();
    const cells = wrapper.findAll('tbody td');
    await cells[0].trigger('mousedown', { button: 0 });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await cells[3].trigger('mousedown', { button: 0, shiftKey: true });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await flush();

    await wrapper.vm.pasteToSelection('10\t20\n30\t40');
    await flush();
    expect(
      wrapper.vm.getFilteredAndSortedData().map(({ x, y }) => [x, y]),
    ).toEqual([
      [1, '20'],
      [3, '40'],
    ]);
    await wrapper.setProps({ readonly: true });
    wrapper.vm.fillSelection('down');
    wrapper.vm.clearRangeValues();
    await flush();
    expect(
      wrapper.vm.getFilteredAndSortedData().map(({ x, y }) => [x, y]),
    ).toEqual([
      [1, '20'],
      [3, '40'],
    ]);
    wrapper.unmount();
  });

  it.each([
    { label: { title: 'Sales' } },
    { label: () => ({ title: 'Sales' }) },
    { label: 'Amount', renderHeader: () => h('span', 'Sales') },
  ])(
    'copies rendered header text for rich and custom labels: %j',
    async (column) => {
      document.execCommand = vi.fn(() => true);
      const wrapper = mountTable({
        plugins: [RangePlugin],
        rangeSelection: true,
        data: [{ id: 'a', amount: 10 }],
        columns: [{ prop: 'amount', ...column }],
      });
      try {
        await flush();
        expect(wrapper.find('th[data-v-col-key="amount"]').text()).toBe(
          'Sales',
        );
        await wrapper.find('tbody td').trigger('mousedown', { button: 0 });
        document.dispatchEvent(new MouseEvent('mouseup'));
        await flush();
        expect(wrapper.vm.copySelection({ withHeader: true })).toBe(
          'Sales\n10',
        );
      } finally {
        wrapper.unmount();
      }
    },
  );

  it('resolves rich label titles when headers are hidden', async () => {
    document.execCommand = vi.fn(() => true);
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      showHeader: false,
      data: [{ id: 'a', amount: 10 }],
      columns: [{ prop: 'amount', label: () => ({ title: 'Sales' }) }],
    });
    try {
      await flush();
      await wrapper.find('tbody td').trigger('mousedown', { button: 0 });
      document.dispatchEvent(new MouseEvent('mouseup'));
      await flush();
      expect(wrapper.vm.copySelection({ withHeader: true })).toBe('Sales\n10');
    } finally {
      wrapper.unmount();
    }
  });

  it('fills through real handle dragging and supports keyboard copy, paste and clear', async () => {
    const originalCss = globalThis.CSS;
    vi.stubGlobal('CSS', { ...originalCss, escape: (key) => key });
    let copied;
    document.execCommand = vi.fn(() => {
      copied = document.querySelector('textarea').value;
      return true;
    });
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      data: [
        { id: 'a', amount: 10 },
        { id: 'b', amount: 20 },
      ],
      columns: [{ prop: 'amount', label: 'Amount' }],
    });
    try {
      await flush();
      let cells = wrapper.findAll('tbody td');
      await cells[0].trigger('mousedown', { button: 0 });
      document.dispatchEvent(new MouseEvent('mouseup'));
      await flush();
      await wrapper.find('.clarity-xtable--fill-handle').trigger('mousedown', {
        button: 0,
        clientX: 0,
        clientY: 0,
      });
      await cells[1].trigger('mousemove', { clientX: 10, clientY: 10 });
      document.dispatchEvent(new MouseEvent('mouseup'));
      await flush();
      expect(
        wrapper.vm.getFilteredAndSortedData().map((row) => row.amount),
      ).toEqual([10, 10]);
      cells = wrapper.findAll('tbody td');
      window.getSelection().removeAllRanges();
      await cells[0].trigger('keydown', { key: 'c', ctrlKey: true });
      expect(copied).toBe('10\n10');
      const paste = new Event('paste', { bubbles: true, cancelable: true });
      Object.defineProperty(paste, 'clipboardData', {
        value: { getData: () => '30\n40' },
      });
      cells[0].element.dispatchEvent(paste);
      await flush();
      expect(wrapper.vm.getSelectionStats()).toMatchObject({
        count: 2,
        sum: 70,
      });
      cells = wrapper.findAll('tbody td');
      await cells[0].trigger('keydown', { key: 'Delete' });
      await flush();
      expect(
        wrapper.vm.getFilteredAndSortedData().map((row) => row.amount),
      ).toEqual(['', '']);
      cells = wrapper.findAll('tbody td');
      await cells[0].trigger('mousedown', { button: 0 });
      document.dispatchEvent(new MouseEvent('mouseup'));
      await flush();
      await cells[0].trigger('keydown', { key: 'ArrowDown', shiftKey: true });
      expect(wrapper.vm.getSelectionBox()).toMatchObject({
        rowStart: 0,
        rowEnd: 1,
      });
    } finally {
      wrapper.unmount();
      vi.stubGlobal('CSS', originalCss);
    }
  });

  it('keeps a multi-cell range when focus moves inside it (e.g. right-click)', async () => {
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      data: [
        { id: 'a', name: 'n0', amount: 10 },
        { id: 'b', name: 'n1', amount: 20 },
      ],
      columns: [{ prop: 'name' }, { prop: 'amount' }],
    });

    await flush();

    const cells = wrapper.findAll('tbody td');

    await cells[0].trigger('mousedown', { button: 0 });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await cells[3].trigger('mousedown', { button: 0, shiftKey: true });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await flush();

    expect(wrapper.vm.getSelectionBox()).toMatchObject({
      rowStart: 0,
      rowEnd: 1,
      columnStart: 0,
      columnEnd: 1,
    });

    cells[2].element.focus();
    await flush();
    await cells[2].trigger('contextmenu', { button: 2 });
    await flush();

    expect(wrapper.vm.getSelectionBox()).toMatchObject({
      rowStart: 0,
      rowEnd: 1,
      columnStart: 0,
      columnEnd: 1,
    });

    wrapper.unmount();
  });
});
