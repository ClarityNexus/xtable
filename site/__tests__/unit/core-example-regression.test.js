import { ref, reactive, effectScope, nextTick } from 'vue';
import { describe, expect, it } from 'vitest';
import { useTableVirtual } from '../../src/hooks/state/use-table-virtual';
import { useTableDerived } from '../../src/hooks/state/use-table-derived';
import { useTableSelection } from '../../src/hooks/state/use-table-selection';
import { useFeatureLinks } from '../../src/hooks/use-feature-links';

describe('core example virtual controls', () => {
  it('derives the combined switch from both axes and disables both immediately', () => {
    const state = useTableVirtual(ref(false));
    state.useVirtualized.value = true;
    expect(state.computedVirtualScrollX.value).toBe(true);
    expect(state.computedVirtualScrollY.value).toBe(true);
    state.useVirtualized.value = false;
    expect(state.computedVirtualScrollX.value).toBe(false);
    expect(state.computedVirtualScrollY.value).toBe(false);
    state.virtualScrollX.value = true;
    expect(state.useVirtualized.value).toBe(false);
    state.virtualScrollY.value = true;
    expect(state.useVirtualized.value).toBe(true);
    state.virtualScrollX.value = false;
    expect(state.useVirtualized.value).toBe(false);
    expect(state.computedVirtualScrollX.value).toBe(false);
    expect(state.computedVirtualScrollY.value).toBe(true);
    state.headerVirtualScrollX.value = false;
    state.useVirtualized.value = true;
    expect(state.headerVirtualScrollX.value).toBe(false);
  });
  it('passes reserveSelection for flat selection as well as tree selection', () => {
    const dm = { useTreeData: ref(false) };
    const sel = {
      useSelection: ref(false),
      checkedRowKeys: ref([]),
      reserveSelection: ref(true),
    };
    const state = useTableDerived(dm, sel, { useLazy: ref(false) });
    expect(state.computedReserveSelection.value).toBeUndefined();
    sel.useSelection.value = true;
    expect(state.computedReserveSelection.value).toBe(true);
    sel.reserveSelection.value = false;
    expect(state.computedReserveSelection.value).toBe(false);
    sel.useSelection.value = false;
    dm.useTreeData.value = true;
    expect(state.computedReserveSelection.value).toBe(false);
  });
  it('binds the buffer input to the real virtual buffer and removes it when disabled', async () => {
    const state = useTableVirtual(ref(false));
    expect(state.computedBuffer.value).toBeUndefined();
    state.virtualScrollY.value = true;
    await nextTick();
    expect(state.computedBuffer.value).toBe(200);
    state.scrollBuffer.value = 420;
    expect(state.computedBuffer.value).toBe(420);
    expect(state.scrollThrottle.value).toBe(100);
    state.scrollBuffer.value = 0;
    expect(state.computedBuffer.value).toBe(0);
    state.virtualScrollY.value = false;
    await nextTick();
    expect(state.computedBuffer.value).toBeUndefined();
  });

  it('updates header height, column buffer, estimation and infinite distance independently', async () => {
    const infinite = ref(false);
    const state = useTableVirtual(infinite);
    state.headerHeight.value = '48';
    state.demoColumnBuffer.value = '12';
    state.estimateRowHeightMode.value = 'average';
    expect(state.computedHeaderHeight.value).toBe(48);
    expect(state.computedColumnBuffer.value).toBe(12);
    expect(state.computedEstimateRowHeight.value).toBeUndefined();
    state.virtualScrollY.value = true;
    await nextTick();
    expect(state.computedEstimateRowHeight.value).toBe('average');
    infinite.value = true;
    expect(state.computedInfiniteDistance.value).toBe(80);
    state.headerHeight.value = '';
    state.demoColumnBuffer.value = '';
    expect(state.computedHeaderHeight.value).toBeUndefined();
    expect(state.computedColumnBuffer.value).toBeUndefined();
  });
});

describe('core example selection controls', () => {
  it('keeps row clicks independent of selection mode and uses only the active mode rule', async () => {
    const scope = effectScope();
    let state;
    scope.run(() => {
      state = reactive(useTableSelection());
      useFeatureLinks(state);
    });
    try {
      state.useSelection = true;
      state.useRowSelection = true;
      await nextTick();
      expect(state.useSelection).toBe(true);
      expect(state.useRadio).toBe(false);
      state.useSelectable = true;
      await nextTick();
      expect(state.computedSelectable({ id: 1 })).toBe(false);
      state.useRadio = true;
      await nextTick();
      expect(state.useSelection).toBe(false);
      expect(state.useRowSelection).toBe(true);
      expect(state.computedSelectable).toBeUndefined();
      state.useRadioSelectable = true;
      state.radioSelectableMode = 'odd';
      await nextTick();
      expect(state.computedSelectable({ id: 1 })).toBe(true);
      state.useSelection = true;
      await nextTick();
      expect(state.useRadio).toBe(false);
      expect(state.useRowSelection).toBe(true);
      expect(state.computedSelectable({ id: 1 })).toBe(false);
    } finally {
      scope.stop();
    }
  });
});
