import { ref, reactive, nextTick, h } from 'vue';
import { mount } from '@vue/test-utils';
import {
  useTableLifecycle,
  bindTablePipelineEffects,
} from '../../src/hooks/use-table-lifecycle';

const appState = vi.hoisted(() => ({ callback: null }));

vi.mock('@claritynexus/shared', async (importOriginal) => {
  const actual = await importOriginal();

  return {
    ...actual,
    onAppStateChange: (callback) => {
      appState.callback = callback;
    },
  };
});

describe('table layout scheduling', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    appState.callback = null;
  });

  function setup() {
    const frames = new Map();
    let frameId = 0;
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn((callback) => {
        frameId += 1;
        frames.set(frameId, callback);
        return frameId;
      }),
    );
    vi.stubGlobal(
      'cancelAnimationFrame',
      vi.fn((id) => frames.delete(id)),
    );
    const element = document.createElement('div');
    const updateItemsSize = vi.fn();
    const wrapper = mount({
      setup() {
        useTableLifecycle({
          props: {},
          bodyWrapperRef: ref(element),
          headerRef: ref(null),
          readScrollPosition: () => ({ left: 20, top: 0 }),
          updateScrollPosition: vi.fn(),
          syncScrollPositionFromDom: vi.fn(),
          updateItemsSize,
          cleanupTable: vi.fn(),
        });
        return () => h('div');
      },
    });
    return { wrapper, frames, element, updateItemsSize };
  }

  it('coalesces restore requests and does not overwrite scrolling on the next frame', async () => {
    const state = setup();
    try {
      appState.callback('aftershow');
      appState.callback('aftershow');
      await nextTick();
      expect(state.updateItemsSize).toHaveBeenCalledTimes(0);
      expect(state.frames.size).toBe(1);
      expect(state.element.scrollLeft).toBe(20);
      state.element.scrollLeft = 50;
      const callback = [...state.frames.values()][0];
      state.frames.clear();
      callback();
      expect(state.element.scrollLeft).toBe(50);
      expect(state.updateItemsSize).toHaveBeenCalledTimes(1);
    } finally {
      state.wrapper.unmount();
    }
  });

  it('cancels scheduled frames and ignores queued work after unmount', async () => {
    const state = setup();
    await nextTick();
    expect(state.frames.size).toBe(1);
    appState.callback('aftershow');
    state.wrapper.unmount();
    await nextTick();
    expect(state.frames.size).toBe(0);
    expect(state.updateItemsSize).toHaveBeenCalledTimes(0);
  });

  it.each([null, { name: ['a'] }])(
    'column replacement respects controlled filtering and batches updates (%j)',
    async (filterOptionValues) => {
      vi.stubGlobal(
        'requestAnimationFrame',
        vi.fn(() => 1),
      );
      vi.stubGlobal('cancelAnimationFrame', vi.fn());
      const props = reactive({
        columns: [{ prop: 'name' }],
        filterOptionValue: null,
        filterOptionValues,
      });
      const dataSource = reactive({ data: [{ name: 'a' }] });
      const runFilterSortPipeline = vi.fn();
      const wrapper = mount({
        setup() {
          bindTablePipelineEffects({
            props,
            dataSource,
            filteredData: ref([]),
            runFilterSortPipeline,
            resetPageNo: vi.fn(),
            isVirtualScrollY: ref(false),
            bodyWrapperRef: ref(null),
            headerRef: ref(null),
            readScrollPosition: () => ({}),
            updateScrollPosition: vi.fn(),
            syncScrollPositionFromDom: vi.fn(),
            updateItemsSize: vi.fn(),
            cleanupTable: vi.fn(),
          });
          return () => h('div');
        },
      });

      try {
        await nextTick();
        expect(runFilterSortPipeline).toHaveBeenCalledTimes(1);
        runFilterSortPipeline.mockClear();
        props.columns = [{ prop: 'name', filterMode: 'and' }];
        await nextTick();
        expect(runFilterSortPipeline).toHaveBeenCalledTimes(
          filterOptionValues === null ? 0 : 1,
        );

        runFilterSortPipeline.mockClear();
        props.columns = [{ prop: 'name', filterMode: 'or' }];
        props.filterOptionValue = { name: 'b' };
        props.filterOptionValues = { name: ['b'] };
        dataSource.data = [{ name: 'b' }];
        await nextTick();
        expect(runFilterSortPipeline).toHaveBeenCalledTimes(1);
        expect(runFilterSortPipeline).toHaveBeenCalledWith(false);
      } finally {
        wrapper.unmount();
      }
    },
  );
});
