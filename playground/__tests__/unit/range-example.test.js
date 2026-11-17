import { nextTick, h } from 'vue';
import { shallowMount } from '@vue/test-utils';
import RangeExample from '../../src/components/range.vue';

const harness = vi.hoisted(() => ({
  api: {
    getSelectionBox: vi.fn(),
    getSelectionStats: vi.fn(),
    pasteToSelectionResult: vi.fn(),
    fillSelection: vi.fn(),
    clearRangeValues: vi.fn(),
  },
  context: null,
}));

vi.mock('../../src/hooks/playground-key', async () => {
  const { reactive, toRef } = await import('vue');
  harness.context = reactive({
    tableRef: harness.api,
    rangeSelection: true,
  });
  return {
    usePlaygroundContext: () => harness.context,
    usePanelState: (pg) => ({ rangeSelection: toRef(pg, 'rangeSelection') }),
  };
});

describe('range playground state', () => {
  beforeEach(() => {
    harness.api.getSelectionBox.mockReset();
    harness.api.getSelectionStats.mockReset();
    harness.api.pasteToSelectionResult.mockReset();
    harness.api.fillSelection.mockReset();
    harness.api.clearRangeValues.mockReset();
    harness.context.tableRef = harness.api;
    harness.context.rangeSelection = true;
  });

  it('clears stale statistics and feedback when range selection is disabled', async () => {
    harness.api.getSelectionBox.mockReturnValue({ rowStart: 0, rowEnd: 1 });
    harness.api.getSelectionStats.mockReturnValue({ count: 2, sum: 30 });
    const example = shallowMount(RangeExample, {
      global: {
        components: { 'ui-button': { render: () => h('button') } },
        stubs: { Layout: { render: () => h('div') } },
      },
    });
    try {
      const state = example.vm;
      state.handleGetStats();
      expect(state.statsResult).toEqual({ count: 2, sum: 30 });
      state.actionMessage = 'Previous action';
      state.rangeSelection = false;
      await nextTick();
      expect(state.statsResult).toBeNull();
      expect(state.actionMessage).toBe('');
      state.rangeSelection = true;
      await nextTick();
      expect(state.statsResult).toBeNull();
    } finally {
      example.unmount();
    }
  });

  it('does not report rejected paste as success and invalidates statistics after writes', async () => {
    harness.api.getSelectionBox.mockReturnValue({
      rowStart: 0,
      rowEnd: 1,
      columnStart: 0,
      columnEnd: 1,
    });
    harness.api.getSelectionStats.mockReturnValue({ count: 4, sum: 30 });
    const example = shallowMount(RangeExample, {
      global: { stubs: { Layout: { render: () => h('div') } } },
    });
    try {
      const state = example.vm;
      state.handleGetStats();
      harness.api.pasteToSelectionResult.mockResolvedValue({ applied: false });
      await state.handlePaste();
      expect(state.actionMessage).toContain('未写入数据');
      expect(state.statsResult.sum).toBe(30);
      harness.api.pasteToSelectionResult.mockResolvedValue({
        applied: true,
        truncated: true,
      });
      await state.handlePaste();
      expect(state.actionMessage).toContain('已截断');
      expect(state.statsResult).toBeNull();
      for (const action of [
        'handleFillDown',
        'handleFillRight',
        'handleClearSelection',
      ]) {
        state.handleGetStats();
        state[action]();
        expect(state.statsResult).toBeNull();
      }
      expect(harness.api.fillSelection.mock.calls).toEqual([
        ['down'],
        ['right'],
      ]);
      expect(harness.api.clearRangeValues).toHaveBeenCalledOnce();
    } finally {
      example.unmount();
    }
  });
});
