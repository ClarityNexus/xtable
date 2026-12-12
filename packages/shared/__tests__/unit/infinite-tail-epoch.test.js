import { ref, effectScope, nextTick } from 'vue';
import { useInfiniteTail } from '../../src/hooks/use-virtual-scroll/use-infinite-tail';

describe('useInfiniteTail epoch 协议', () => {
  function setupTail({
    structureEpoch,
    infiniteScroll = false,
    count = 3,
  } = {}) {
    const data = ref(
      Array.from({ length: count }, (_, index) => ({ id: index + 1 })),
    );

    const rowEpoch = ref(0);

    const structure = structureEpoch ?? ref(0);

    const initRowFT = vi.fn();

    const updateActualHeight = vi.fn();

    const refreshVisibleWindow = vi.fn();

    const resetState = vi.fn();

    const rowVirtual = {
      rowFT: {
        n: count,
        query: () => count * 40,
        append: vi.fn(),
      },
      rowHeights: Array(count).fill(40),
      getDefaultRowHeight: () => 40,
      initRowFT,
      updateActualHeight,
      observeRows: vi.fn(),
    };

    const isLoadingMore = ref(false);

    const lastScrollSnapshot = { top: 0, left: 0, height: 200, width: 400 };

    const scope = effectScope();

    scope.run(() => {
      useInfiniteTail({
        data,
        rowEpoch,
        structureEpoch: structure,
        infiniteScroll,
        rowVirtual,
        isLoadingMore,
        lastScrollSnapshot,
        getScrollEl: () => null,
        getIsDestroyed: () => false,
        refreshVisibleWindow,
        refreshWindowAfterAppend: refreshVisibleWindow,
        resetState,
      });
    });

    return {
      data,
      rowEpoch,
      structure,
      initRowFT,
      refreshVisibleWindow,
      resetState,
      scope,
      rowVirtual,
      isLoadingMore,
    };
  }

  it('仅 rowEpoch 变化时刷新窗口且不调用 initRowFT', async () => {
    const { rowEpoch, initRowFT, refreshVisibleWindow, scope } = setupTail();

    initRowFT.mockClear();
    refreshVisibleWindow.mockClear();

    rowEpoch.value += 1;
    await nextTick();
    await nextTick();

    expect(initRowFT).not.toHaveBeenCalled();
    expect(refreshVisibleWindow).toHaveBeenCalled();

    scope.stop();
  });

  it('等长内容替换 100 次：initRowFT 调用次数为 0', async () => {
    const { data, rowEpoch, initRowFT, refreshVisibleWindow, scope } =
      setupTail({ count: 100 });
    try {
      await nextTick();
      initRowFT.mockClear();
      for (let i = 0; i < 100; i += 1) {
        rowEpoch.value += 1;
        data.value = data.value.map((row, index) =>
          index === 0 ? { ...row, name: `n${i}` } : row,
        );
        await nextTick();
      }
      expect(initRowFT).not.toHaveBeenCalled();
      expect(refreshVisibleWindow.mock.calls.length).toBeGreaterThan(0);
    } finally {
      scope.stop();
    }
  });

  it('同引用滚动式刷新 40 次：仅 bump rowEpoch 不触发 initRowFT', async () => {
    const { rowEpoch, initRowFT, refreshVisibleWindow, scope } = setupTail({
      count: 500,
    });
    try {
      await nextTick();
      rowEpoch.value += 1;
      await nextTick();
      initRowFT.mockClear();
      refreshVisibleWindow.mockClear();
      for (let i = 0; i < 40; i += 1) {
        rowEpoch.value += 1;
        await nextTick();
      }
      expect(initRowFT).not.toHaveBeenCalled();
      expect(refreshVisibleWindow).toHaveBeenCalledTimes(40);
    } finally {
      scope.stop();
    }
  });

  it('等长换引用且 structureEpoch 未变时跳过 initRowFT', async () => {
    const { data, initRowFT, refreshVisibleWindow, scope } = setupTail();

    await nextTick();
    initRowFT.mockClear();
    refreshVisibleWindow.mockClear();

    data.value = [{ id: 1 }, { id: 2 }, { id: 3 }];
    await nextTick();
    await nextTick();

    expect(initRowFT).not.toHaveBeenCalled();
    expect(refreshVisibleWindow).toHaveBeenCalled();

    scope.stop();
  });

  it('等长换引用且 structureEpoch 变化时调用 initRowFT', async () => {
    const { data, structure, initRowFT, scope } = setupTail();

    await nextTick();
    initRowFT.mockClear();

    structure.value += 1;
    data.value = [{ id: 3 }, { id: 2 }, { id: 1 }];
    await nextTick();
    await nextTick();

    expect(initRowFT).toHaveBeenCalled();

    scope.stop();
  });

  it('rebuilds when only the structure epoch changes for in-place reorder', async () => {
    const { data, structure, initRowFT, scope } = setupTail();
    data.value.reverse();
    structure.value += 1;
    await nextTick();
    expect(initRowFT).toHaveBeenCalledOnce();
    scope.stop();
  });

  it('extends a verified tail append even when the structure revision changes', async () => {
    const { data, structure, rowVirtual, initRowFT, isLoadingMore, scope } =
      setupTail({ infiniteScroll: true });
    isLoadingMore.value = true;
    data.value = [...data.value, { id: 4 }];
    structure.value += 1;
    await nextTick();
    expect(initRowFT).not.toHaveBeenCalled();
    expect(rowVirtual.rowHeights).toEqual([40, 40, 40, 40]);
    expect(rowVirtual.rowFT.append).toHaveBeenCalledOnce();
    expect(isLoadingMore.value).toBe(false);
    scope.stop();
  });

  it('rebuilds a longer replacement instead of treating it as an append', async () => {
    const { data, rowVirtual, initRowFT, isLoadingMore, scope } = setupTail({
      infiniteScroll: true,
    });
    isLoadingMore.value = true;
    data.value = [{ id: 5 }, { id: 6 }, { id: 7 }, { id: 8 }];
    await nextTick();
    expect(initRowFT).toHaveBeenCalledOnce();
    expect(rowVirtual.rowFT.append).not.toHaveBeenCalled();
    expect(isLoadingMore.value).toBe(false);
    scope.stop();
  });

  it('releases the load lock when a same-length replacement arrives', async () => {
    const { data, isLoadingMore, scope } = setupTail({ infiniteScroll: true });

    isLoadingMore.value = true;
    data.value = [{ id: 10 }, { id: 11 }, { id: 12 }];
    await nextTick();

    expect(isLoadingMore.value).toBe(false);
    scope.stop();
  });
});
