import { h } from 'vue';
import { mountTable, autoCleanupDom } from './helpers/mount-table';
import { flush } from './helpers/async';

describe('resize handle autofit', () => {
  autoCleanupDom();

  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(300);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function () {
        const width =
          this.style.width === 'max-content'
            ? (this.textContent || '').length * 10 +
              2 * (parseFloat(this.style.paddingLeft) || 0) +
              (parseFloat(this.style.borderRightWidth) || 0)
            : 300;

        return {
          width,
          height: 40,
          top: 0,
          left: 0,
          right: width,
          bottom: 40,
          x: 0,
          y: 0,
        };
      },
    );
  });

  afterEach(() => vi.restoreAllMocks());

  const handleFor = (wrapper, key) =>
    wrapper.find(
      `th[data-v-col-key="${key}"] .clarity-xtable--column-resize-handle`,
    );

  const widthFor = (wrapper, key) =>
    wrapper.find(`col[data-v-col-key="${key}"]`).element.style.width;

  it.each(['fixed', 'auto'])(
    'autofits only the double-clicked column using formatted content (%s)',
    async (tableLayout) => {
      const wrapper = mountTable({
        tableLayout,
        fit: false,
        data: [{ id: 'r1', name: 'raw' }],
        cellStyle: { padding: '0 12px', borderRight: '1px solid black' },
        columns: [
          { prop: 'id', width: 100 },
          {
            prop: 'name',
            label: 'Name',
            width: 300,
            formatter: () => 'formatted text',
          },
        ],
      });
      try {
        await flush();
        const handle = handleFor(wrapper, 'name');
        handle.element.dispatchEvent(
          new MouseEvent('mousedown', {
            bubbles: true,
            detail: 1,
            clientX: 300,
          }),
        );
        document.dispatchEvent(new MouseEvent('mouseup', { clientX: 300 }));
        handle.element.dispatchEvent(
          new MouseEvent('mousedown', {
            bubbles: true,
            detail: 2,
            clientX: 300,
          }),
        );
        await handle.trigger('dblclick');
        await flush();
        expect(widthFor(wrapper, 'name')).toBe('165px');
        expect(widthFor(wrapper, 'id')).toBe('100px');
        expect(wrapper.emitted('header-dblclick')).toBeUndefined();
        expect(document.documentElement.className).not.toContain(
          'resizing-col',
        );
        document.dispatchEvent(new MouseEvent('mouseup', { clientX: 500 }));
        await flush();
        expect(widthFor(wrapper, 'name')).toBe('165px');
      } finally {
        wrapper.unmount();
      }
    },
  );

  it('measures custom header and body renderers and replaces drag overrides', async () => {
    const wrapper = mountTable({
      fit: false,
      data: [{ id: 'r1' }],
      headerCellStyle: { padding: '0 10px' },
      columns: [
        {
          key: 'custom',
          width: 80,
          renderHeader: () => h('span', 'custom header content'),
          render: () => h('span', 'custom body'),
        },
      ],
    });
    try {
      await flush();
      wrapper.vm.onHeaderDragend(400, 80, wrapper.vm.getColumns()[0]);
      await flush();
      await handleFor(wrapper, 'custom').trigger('dblclick');
      await flush();
      expect(widthFor(wrapper, 'custom')).toBe('230px');
      wrapper.vm.onHeaderDragend(400, 230, wrapper.vm.getColumns()[0]);
      wrapper.vm.autoSizeColumn('custom');
      await flush();
      expect(widthFor(wrapper, 'custom')).toBe('230px');
    } finally {
      wrapper.unmount();
    }
  });

  it.each([
    { text: 'short', minWidth: 120, maxWidth: 200, expected: 120 },
    { text: 'x'.repeat(50), minWidth: 80, maxWidth: 200, expected: 200 },
  ])('respects configured width bounds ($expected)', async (config) => {
    const wrapper = mountTable({
      fit: false,
      data: [{ id: 'r1', name: config.text }],
      columns: [
        {
          prop: 'name',
          width: 150,
          minWidth: config.minWidth,
          maxWidth: config.maxWidth,
        },
      ],
    });
    try {
      await flush();
      await handleFor(wrapper, 'name').trigger('dblclick');
      await flush();
      expect(widthFor(wrapper, 'name')).toBe(`${config.expected}px`);
    } finally {
      wrapper.unmount();
    }
  });

  it('restores a special column to its intrinsic minimum', async () => {
    const wrapper = mountTable({
      fit: false,
      data: [{ id: 'r1' }],
      cellStyle: { padding: '0 12px' },
      columns: [{ type: 'index', key: 'idx', width: 200 }],
    });
    try {
      await flush();
      await handleFor(wrapper, 'idx').trigger('dblclick');
      await flush();
      expect(widthFor(wrapper, 'idx')).toBe('34px');
    } finally {
      wrapper.unmount();
    }
  });
});
