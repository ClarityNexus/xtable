import { ref, h } from 'vue';
import { mountTable, autoCleanupDom } from './helpers/mount-table';
import { flush } from './helpers/async';
import { MEASURE_DEBOUNCE_MS } from '../../src/hooks/use-column-auto-widths';
import { estimateIndexColumnWidth } from '../../src/utils/column-measure';

/**
 * 等待测宽去抖完成并刷新 Vue
 */
async function flushMeasure() {
  await flush();
  await vi.advanceTimersByTimeAsync(MEASURE_DEBOUNCE_MS);
  await flush();
}

describe('自动内容列宽', () => {
  autoCleanupDom();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function () {
        const natural = this.style.width === 'max-content';
        const width = natural ? (this.textContent || '').length * 10 + 24 : 0;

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

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('honors explicit pixel width on special columns instead of raising to measured content', async () => {
    const wrapper = mountTable({
      fit: false,
      data: [{ id: 'r1' }],
      columns: [
        { type: 'index', key: 'idx', width: 10, minWidth: 5, maxWidth: 20 },
      ],
    });
    try {
      await flushMeasure();
      expect(
        wrapper.find('col[data-v-col-key="idx"]').element.style.width,
      ).toBe('10px');
      wrapper.vm.onHeaderDragend(12, 10, wrapper.vm.getColumns()[0]);
      await flushMeasure();
      expect(
        wrapper.find('col[data-v-col-key="idx"]').element.style.width,
      ).toBe('12px');
      wrapper.vm.resetColumnWidths();
      await wrapper.setProps({
        columns: [
          { type: 'index', key: 'idx', width: 10, maxWidth: 20, index: 10000 },
        ],
      });
      await flushMeasure();
      expect(
        wrapper.find('col[data-v-col-key="idx"]').element.style.width,
      ).toBe('10px');
    } finally {
      wrapper.unmount();
    }
  });

  it('measures control footprint plus actual padding and remeasures density changes', async () => {
    HTMLElement.prototype.getBoundingClientRect.mockImplementation(function () {
      const width =
        this.style.width === 'max-content'
          ? 14 + 2 * (parseFloat(this.style.paddingLeft) || 0)
          : 0;
      return {
        width,
        height: 20,
        top: 0,
        left: 0,
        right: width,
        bottom: 20,
        x: 0,
        y: 0,
      };
    });
    const wrapper = mountTable({
      fit: false,
      data: [{ id: 'r1' }],
      columns: [{ type: 'selection', key: 'sel' }],
      headerCellStyle: { padding: '0 12px' },
      cellStyle: { padding: '0 12px' },
    });
    try {
      await flushMeasure();
      expect(
        wrapper.find('col[data-v-col-key="sel"]').element.style.width,
      ).toBe('38px');
      await wrapper.setProps({
        theme: 'spreadsheet',
        size: 'small',
        headerCellStyle: { padding: '0 5px' },
        cellStyle: { padding: '0 5px' },
      });
      await flushMeasure();
      expect(
        wrapper.find('col[data-v-col-key="sel"]').element.style.width,
      ).toBe('24px');
    } finally {
      wrapper.unmount();
    }
  });

  it('also measures injected selection and drag columns', async () => {
    const wrapper = mountTable({
      fit: false,
      rowSelection: true,
      rowDrag: true,
      data: [{ id: 'r1' }],
      columns: [{ prop: 'id', width: 100 }],
    });
    try {
      await flushMeasure();
      for (const key of ['_radio_', '_drag_']) {
        expect(
          wrapper.find(`col[data-v-col-key="${key}"]`).element.style.width,
        ).toBe('24px');
      }
    } finally {
      wrapper.unmount();
    }
  });

  it.each(['fixed', 'auto'])(
    'sizes special columns to rendered content without distributing fit space (%s)',
    async (tableLayout) => {
      const wrapper = mountTable({
        tableLayout,
        fit: true,
        data: [{ id: 'r1', name: 'A' }],
        columns: [
          { type: 'selection', key: 'sel', fixed: 'left' },
          { type: 'index', key: 'idx' },
          { type: 'expand', key: 'exp' },
          { type: 'radio', key: 'radio', minWidth: 60 },
          { type: 'drag', key: 'drag', width: 70 },
          { prop: 'name' },
        ],
      });
      try {
        await flushMeasure();
        const idxWidth = estimateIndexColumnWidth(
          { type: 'index', key: 'idx' },
          1,
        );
        for (const [key, width] of [
          ['sel', 24],
          ['idx', idxWidth],
          ['exp', 24],
          ['radio', 60],
          ['drag', 70],
          ['name', 622 - idxWidth],
        ]) {
          wrapper.findAll(`col[data-v-col-key="${key}"]`).forEach((col) => {
            expect(col.element.style.width).toBe(`${width}px`);
          });
        }
        wrapper.vm.onHeaderDragend(50, 24, wrapper.vm.getColumns()[0]);
        await wrapper.setProps({ theme: 'spreadsheet', size: 'small' });
        await flushMeasure();
        expect(
          wrapper.find('col[data-v-col-key="sel"]').element.style.width,
        ).toBe('50px');
        wrapper.vm.resetColumnWidths();
        await flushMeasure();
        expect(
          wrapper.find('col[data-v-col-key="sel"]').element.style.width,
        ).toBe('24px');
      } finally {
        wrapper.unmount();
      }
    },
  );

  it('treeIndex 开启时初始化即按最长序号估宽，行数变化后重算', async () => {
    const wrapper = mountTable({
      fit: false,
      treeIndex: true,
      virtualScrollY: true,
      height: 240,
      data: Array.from({ length: 1000 }, (_, i) => ({ id: `r${i}` })),
      columns: [{ type: 'index', key: 'idx' }],
    });
    try {
      await flush();
      const expected = estimateIndexColumnWidth(
        { type: 'index', key: 'idx' },
        1000,
        { treeIndex: true, rows: wrapper.props('data') },
      );
      expect(
        wrapper.find('col[data-v-col-key="idx"]').element.style.width,
      ).toBe(`${expected}px`);
      expect(expected).toBe(
        estimateIndexColumnWidth({ type: 'index', key: 'idx' }, 1000),
      );

      await wrapper.setProps({
        data: Array.from({ length: 20 }, (_, i) => ({ id: `s${i}` })),
      });
      await flush();
      expect(
        wrapper.find('col[data-v-col-key="idx"]').element.style.width,
      ).toBe(
        `${estimateIndexColumnWidth({ type: 'index', key: 'idx' }, 20)}px`,
      );
    } finally {
      wrapper.unmount();
    }
  });

  it('同步按位数估算序号列宽，自定义 index 仍走 DOM 测宽', async () => {
    const wrapper = mountTable({
      fit: false,
      data: Array.from({ length: 1000 }, (_, i) => ({ id: `r${i}` })),
      columns: [{ type: 'index', key: 'idx' }],
    });
    try {
      await flushMeasure();
      expect(
        wrapper.find('col[data-v-col-key="idx"]').element.style.width,
      ).toBe(`${estimateIndexColumnWidth({ type: 'index', key: 'idx' }, 1000)}px`);
      await wrapper.setProps({
        data: [{ id: 'r1' }],
        columns: [{ type: 'index', key: 'idx', index: 10000 }],
      });
      await flushMeasure();
      expect(
        wrapper.find('col[data-v-col-key="idx"]').element.style.width,
      ).toBe(
        `${estimateIndexColumnWidth(
          { type: 'index', key: 'idx', index: 10000 },
          1,
        )}px`,
      );
      await wrapper.setProps({
        columns: [{ type: 'index', key: 'idx', index: () => 'custom-index' }],
      });
      await flushMeasure();
      expect(
        wrapper.find('col[data-v-col-key="idx"]').element.style.width,
      ).toBe('144px');
    } finally {
      wrapper.unmount();
    }
  });

  it('remeasures auto widths when theme changes without a data or size change', async () => {
    const wrapper = mountTable({
      tableLayout: 'auto',
      fit: false,
      data: [{ id: 'r1', name: 'abcdefghijklmnop' }],
      columns: [{ prop: 'name', label: 'Name' }],
    });
    try {
      await flushMeasure();
      const spy = HTMLElement.prototype.getBoundingClientRect;
      const count = spy.mock.calls.length;
      await wrapper.setProps({ theme: 'spreadsheet' });
      await flushMeasure();
      expect(
        spy.mock.contexts
          .slice(count)
          .some((el) => el.style.width === 'max-content'),
      ).toBe(true);
      expect(
        wrapper.find('col[data-v-col-key="name"]').element.style.width,
      ).toBe('184px');
    } finally {
      wrapper.unmount();
    }
  });

  it('remeasures unchanged renderer closures on explicit layout without replacing columns', async () => {
    const content = ref('short');
    const render = () => h('span', content.value);
    const wrapper = mountTable({
      tableLayout: 'auto',
      data: [{ id: 'r1', name: 'A' }],
      columns: [{ prop: 'name', render }],
    });
    try {
      await flushMeasure();
      expect(
        wrapper.find('col[data-v-col-key="name"]').element.style.width,
      ).toBe('80px');
      content.value = 'x'.repeat(20);
      await flushMeasure();
      expect(wrapper.find('td[data-v-col-key="name"]').text()).toBe(
        content.value,
      );
      expect(
        wrapper.find('col[data-v-col-key="name"]').element.style.width,
      ).toBe('80px');
      wrapper.vm.doLayout();
      wrapper.vm.doLayout();
      await flushMeasure();
      expect(
        wrapper.find('col[data-v-col-key="name"]').element.style.width,
      ).toBe('224px');
      wrapper.vm.onHeaderDragend(150, 224, wrapper.vm.getColumns()[0]);
      content.value = 'x'.repeat(30);
      wrapper.vm.doLayout();
      await flushMeasure();
      expect(
        wrapper.find('col[data-v-col-key="name"]').element.style.width,
      ).toBe('150px');
      wrapper.vm.resetColumnWidths();
      await flushMeasure();
      expect(
        wrapper.find('col[data-v-col-key="name"]').element.style.width,
      ).toBe('324px');
    } finally {
      wrapper.unmount();
    }
  });

  it.each([
    { virtualX: false, fit: false },
    { virtualX: true, fit: false },
    { virtualX: false, fit: true },
    { virtualX: true, fit: true },
  ])(
    '统一多级表头、表体、汇总与冻结行的宽度（virtualX=$virtualX, fit=$fit）',
    async ({ virtualX, fit }) => {
      const wrapper = mountTable({
        tableLayout: 'auto',
        virtualScrollX: virtualX,
        fit,
        showSummary: true,
        data: [{ id: 'r1', name: 'abcdefghijklmnop', note: 'short' }],
        columns: [
          {
            label: 'Details',
            children: [
              { prop: 'id', width: 100, fixed: 'left' },
              { prop: 'name', label: 'Name', fixed: fit ? undefined : 'left' },
            ],
          },
          { prop: 'note', label: 'Note', width: 120, fixed: 'right' },
        ],
      });

      try {
        await flushMeasure();
        wrapper.vm.freezeRows(0);
        const body = wrapper.find('.clarity-xtable--body-wrapper');
        body.element.scrollTop = 10;
        body.element.scrollLeft = 48;
        await body.trigger('scroll');
        await flushMeasure();
        const frozenRow = wrapper.find('.clarity-xtable--row-frozen');
        expect(frozenRow.exists()).toBe(true);
        expect(
          body.element
            .querySelector('.clarity-xtable--body-table tbody')
            ?.contains(frozenRow.element),
        ).toBe(true);
        expect(wrapper.find('.clarity-xtable--frozen-rows').exists()).toBe(
          false,
        );
        const frozenCell = frozenRow.find('.clarity-xtable--body-cell');
        expect(frozenCell.element.style.position).toBe('sticky');
        expect(frozenCell.element.style.top).toBe('0px');
        wrapper.findAll('table').forEach((table) => {
          expect(table.element.style.tableLayout).toBe('fixed');
          expect(table.element.style.width).toBe(fit ? '800px' : '404px');
        });
        wrapper.findAll('col[data-v-col-key="name"]').forEach((col) => {
          expect(col.element.style.width).toBe(fit ? '580px' : '184px');
        });
        expect(
          wrapper.findAll('col[data-v-col-key="name"]').length,
        ).toBeGreaterThanOrEqual(3);
      } finally {
        wrapper.unmount();
      }
    },
  );

  it('fit 按测量宽度比例填充，拖拽和重置不污染基础内容宽度', async () => {
    const wrapper = mountTable({
      tableLayout: 'auto',
      fit: true,
      data: [{ id: 'r1', name: 'x'.repeat(10), note: 'x'.repeat(20) }],
      columns: [{ prop: 'id', width: 104 }, { prop: 'name' }, { prop: 'note' }],
    });

    try {
      await flushMeasure();
      expect(
        wrapper.find('col[data-v-col-key="name"]').element.style.width,
      ).toBe('248px');
      expect(
        wrapper.find('col[data-v-col-key="note"]').element.style.width,
      ).toBe('448px');
      wrapper.vm.onHeaderDragend(150, 248, wrapper.vm.getColumns()[1]);
      await flushMeasure();
      expect(
        wrapper.find('col[data-v-col-key="name"]').element.style.width,
      ).toBe('150px');
      expect(
        wrapper.find('col[data-v-col-key="note"]').element.style.width,
      ).toBe('546px');
      wrapper.vm.resetColumnWidths();
      await flushMeasure();
      expect(
        wrapper.find('col[data-v-col-key="name"]').element.style.width,
      ).toBe('248px');
      await wrapper.setProps({ fit: false });
      await flushMeasure();
      expect(
        wrapper.find('col[data-v-col-key="name"]').element.style.width,
      ).toBe('124px');
      expect(
        wrapper.find('col[data-v-col-key="note"]').element.style.width,
      ).toBe('224px');
    } finally {
      wrapper.unmount();
    }
  });

  it('模式切换、数据更新和重置不覆盖用户拖拽宽度', async () => {
    const wrapper = mountTable({
      data: [{ id: 'r1', name: 'abcdefghijklmnop' }],
      columns: [
        { prop: 'id', width: 100 },
        { prop: 'name', label: 'Name' },
      ],
    });

    try {
      await flushMeasure();
      expect(
        wrapper.find('col[data-v-col-key="name"]').element.style.width,
      ).toBe('80px');
      await wrapper.setProps({ tableLayout: 'auto' });
      await flushMeasure();
      expect(
        wrapper.find('col[data-v-col-key="name"]').element.style.width,
      ).toBe('184px');
      wrapper.vm.onHeaderDragend(140, 184, wrapper.vm.getColumns()[1]);
      await wrapper.setProps({ data: [{ id: 'r1', name: 'x'.repeat(30) }] });
      await flushMeasure();
      expect(
        wrapper.find('col[data-v-col-key="name"]').element.style.width,
      ).toBe('140px');
      wrapper.vm.resetColumnWidths();
      await flushMeasure();
      expect(
        wrapper.find('col[data-v-col-key="name"]').element.style.width,
      ).toBe('324px');
      await wrapper.setProps({ tableLayout: 'fixed' });
      await flushMeasure();
      expect(
        wrapper.find('col[data-v-col-key="name"]').element.style.width,
      ).toBe('80px');
      await wrapper.setProps({ tableLayout: 'auto' });
      await flushMeasure();
      expect(
        wrapper.find('col[data-v-col-key="name"]').element.style.width,
      ).toBe('324px');
    } finally {
      wrapper.unmount();
    }
  });

  it('遵守边界，显式宽度和 flex 优先，不沿用失效的自动宽度', async () => {
    const columns = [
      { type: 'selection', width: 50 },
      { prop: 'id', width: 100 },
      { prop: 'name', minWidth: 120, maxWidth: 180 },
      { prop: 'note', flex: 1, minWidth: 100 },
    ];
    const wrapper = mountTable({
      tableLayout: 'auto',
      data: [{ id: 'r1', name: 'x'.repeat(60), note: 'x'.repeat(60) }],
      columns,
    });

    try {
      await flushMeasure();
      expect(
        wrapper.find('col[data-v-col-key="name"]').element.style.width,
      ).toBe('180px');
      expect(
        wrapper.find('col[data-v-col-key="note"]').element.style.width,
      ).toBe('470px');
      await wrapper.setProps({
        columns: columns.map((col) =>
          col.prop === 'name' ? { ...col, width: 150 } : col,
        ),
      });
      await flushMeasure();
      expect(
        wrapper.find('col[data-v-col-key="name"]').element.style.width,
      ).toBe('150px');
    } finally {
      wrapper.unmount();
    }
  });

  it('不把嵌套表格的同名单元格作为外层列的独立样本', async () => {
    const wrapper = mountTable({
      tableLayout: 'auto',
      data: [{ id: 'r1', name: 'short' }],
      columns: [
        { prop: 'name', label: 'Name' },
        {
          prop: 'id',
          width: 100,
          render: () =>
            h('table', [
              h('tbody', [
                h('tr', [
                  h('td', { 'data-v-col-key': 'name' }, 'x'.repeat(60)),
                ]),
              ]),
            ]),
        },
      ],
    });

    try {
      await flushMeasure();
      expect(wrapper.find('td table').exists()).toBe(true);
      expect(
        wrapper.find('col[data-v-col-key="name"]').element.style.width,
      ).toBe('80px');
    } finally {
      wrapper.unmount();
    }
  });

  it('测量实际渲染内容，滚动时不重算且清理隐藏测量节点', async () => {
    const wrapper = mountTable({
      tableLayout: 'auto',
      data: [{ id: 'r1', name: 'short' }],
      columns: [
        { prop: 'id', width: 100 },
        { prop: 'name', formatter: () => 'formatted content' },
      ],
    });

    try {
      await flushMeasure();
      expect(
        wrapper.find('col[data-v-col-key="name"]').element.style.width,
      ).toBe('194px');
      const spy = HTMLElement.prototype.getBoundingClientRect;
      const count = spy.mock.calls.length;
      await wrapper.find('.clarity-xtable--body-wrapper').trigger('scroll');
      await flushMeasure();
      expect(
        spy.mock.contexts
          .slice(count)
          .some((el) => el.style.width === 'max-content'),
      ).toBe(false);
      expect(wrapper.find('[style*="visibility: hidden"]').exists()).toBe(
        false,
      );
    } finally {
      wrapper.unmount();
    }
  });
});
