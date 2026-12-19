import { ref, nextTick, h, KeepAlive } from 'vue';
import { mount } from '@vue/test-utils';
import { RangePlugin } from '@claritynexus/plugin-range';
import { UI_ADAPTER_KEY } from '@claritynexus/shared';
import { mountTable, autoCleanupDom } from './helpers/mount-table';
import { globalConfig, testUiAdapter } from './helpers/stubs';
import ClarityTable from '../../src/main';

describe('range lifecycle stress', () => {
  autoCleanupDom();
  afterEach(() => vi.restoreAllMocks());

  it('单击已在视口内的单元格选区时不调用纵向置顶滚动', async () => {
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      virtualized: true,
      height: 240,
      data: Array.from({ length: 40 }, (_, i) => ({
        id: `r${i}`,
        amount: i,
      })),
      columns: [{ prop: 'amount', key: 'amount' }],
    });
    await nextTick();
    await nextTick();
    const root = wrapper.find('.clarity-xtable--grid').element;
    const scroller = root.querySelector('.clarity-xtable--body-wrapper');
    scroller.scrollTop = 120;
    const before = scroller.scrollTop;
    const rows = wrapper.findAll('tbody tr.clarity-xtable--row');
    const mid = rows[Math.min(2, rows.length - 1)];
    const cell = mid.find('td[data-v-col-key="amount"]');
    expect(cell.exists()).toBe(true);
    const viewport = {
      top: 0,
      bottom: 240,
      left: 0,
      right: 400,
      width: 400,
      height: 240,
    };
    vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue(viewport);
    vi.spyOn(cell.element, 'getBoundingClientRect').mockReturnValue({
      top: 80,
      bottom: 112,
      left: 40,
      right: 160,
      width: 120,
      height: 32,
    });
    await cell.trigger('mousedown', { button: 0, clientX: 80, clientY: 90 });
    await nextTick();
    expect(scroller.scrollTop).toBe(before);
    expect(root.classList.contains('clarity-xtable--ranging')).toBe(true);
    wrapper.unmount();
  });

  it('cancels active table drags and edge scroll timers across ten KeepAlive cycles without destroying selection', async () => {
    const show = ref(true);
    const tableRef = ref(null);
    const props = {
      rowKey: 'id',
      pager: false,
      plugins: [RangePlugin],
      rangeSelection: true,
      rangeStats: false,
      data: [
        { id: 'a', amount: 1 },
        { id: 'b', amount: 2 },
      ],
      columns: [{ prop: 'amount' }],
    };
    const wrapper = mount(
      {
        setup: () => () =>
          h(KeepAlive, null, {
            default: () =>
              show.value ? h(ClarityTable, { ...props, ref: tableRef }) : null,
          }),
      },
      {
        global: {
          ...globalConfig,
          provide: { [UI_ADAPTER_KEY]: testUiAdapter },
        },
        attachTo: document.body,
      },
    );
    await nextTick();
    await nextTick();
    const table = wrapper.findComponent(ClarityTable);
    const root = table.find('.clarity-xtable--grid').element;
    const scroller = root.querySelector('.clarity-xtable--body-wrapper');
    scroller.getBoundingClientRect = () => ({
      top: 0,
      bottom: 200,
      left: 0,
      right: 200,
    });
    const remove = vi.spyOn(document, 'removeEventListener');
    for (let cycle = 0; cycle < 10; cycle += 1) {
      const cell = table.find('tbody td');
      await cell.trigger('mousedown', { button: 0, clientX: 50, clientY: 50 });
      await cell.trigger('mousemove', { clientX: 100, clientY: 195 });
      expect(
        root.classList.contains('clarity-xtable--ranging'),
        `cycle ${cycle}`,
      ).toBe(true);
      const selection = tableRef.value.getSelectionBoxes();
      show.value = false;
      await nextTick();
      await nextTick();
      // 可观察行为：隐藏后退出 ranging，边滚停，选区数据不变，Delete/mousemove 无副作用
      expect(root.classList.contains('clarity-xtable--ranging')).toBe(false);
      expect(remove.mock.calls.map(([type]) => type)).toEqual(
        expect.arrayContaining(['mousemove', 'mouseup']),
      );
      const scrollTop = scroller.scrollTop;
      root.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }),
      );
      cell.element.dispatchEvent(
        new MouseEvent('mousemove', {
          bubbles: true,
          clientX: 100,
          clientY: 195,
        }),
      );
      expect(scroller.scrollTop).toBe(scrollTop);
      expect(props.data.map(({ amount }) => amount)).toEqual([1, 2]);
      show.value = true;
      await nextTick();
      await nextTick();
      expect(tableRef.value.getSelectionBoxes()).toEqual(selection);
    }
    wrapper.unmount();
  });

  it('installs and unmounts twenty RangePlugin tables without accumulating global listeners or stale APIs', async () => {
    const windowAdd = vi.spyOn(window, 'addEventListener');
    const windowRemove = vi.spyOn(window, 'removeEventListener');
    const documentAdd = vi.spyOn(document, 'addEventListener');
    const documentRemove = vi.spyOn(document, 'removeEventListener');
    for (let index = 0; index < 20; index += 1) {
      const wrapper = mountTable({
        plugins: [RangePlugin],
        data: [{ id: 'a', amount: 1 }],
        columns: [{ prop: 'amount' }],
        rangeSelection: true,
        rangeStats: false,
      });
      expect(
        wrapper.vm.setSelectionBoxes([
          { rowStart: 0, rowEnd: 0, columnStart: 0, columnEnd: 0 },
        ]),
      ).toBe(true);
      const root = wrapper.element;
      const remove = vi.spyOn(root, 'removeEventListener');
      const stalePaste = wrapper.vm.pasteToSelection;
      wrapper.unmount();
      await nextTick();
      await expect(stalePaste()).resolves.toBe('');
      expect(remove.mock.calls.map(([type]) => type)).toEqual(
        expect.arrayContaining(['keydown', 'paste', 'copy', 'cut']),
      );
    }
    for (const type of ['blur']) {
      const added = windowAdd.mock.calls
        .filter(([event]) => event === type)
        .map(([, callback]) => callback);
      const removed = windowRemove.mock.calls
        .filter(([event]) => event === type)
        .map(([, callback]) => callback);
      expect(added.length).toBeGreaterThanOrEqual(20);
      expect(removed).toEqual(expect.arrayContaining(added));
    }
    const added = documentAdd.mock.calls
      .filter(([event]) => event === 'visibilitychange')
      .map(([, callback]) => callback);
    const removed = documentRemove.mock.calls
      .filter(([event]) => event === 'visibilitychange')
      .map(([, callback]) => callback);
    expect(added).toHaveLength(20);
    expect(removed).toEqual(added);
  });
});
