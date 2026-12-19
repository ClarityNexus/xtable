import { ref } from 'vue';
import { useColumnVirtual } from '../../src/hooks/use-virtual-scroll/use-column-virtual';

describe('column width index updates', () => {
  it('updates resized columns without rebuilding or reallocating the index', () => {
    const widths = ref([40, 60, 80]);
    const api = useColumnVirtual({
      isVirtualScrollX: true,
      virtualColumnWidths: widths,
      columnBuffer: 0,
    });
    api.initColumnFT();
    const tree = api.columnFT.tree;
    const rebuild = vi.spyOn(api.columnFT, 'rebuild');
    widths.value = [40, 100, 80];
    api.initColumnFT();
    expect(rebuild).not.toHaveBeenCalled();
    expect(api.columnFT.tree).toBe(tree);
    expect(api.totalColumnWidth.value).toBe(220);
    expect(api.getColumnLeft(2)).toBe(140);
    api.calcVisibleColumnRange(120, 10);
    expect(api.startX.value).toBe(1);
    widths.value = [40, 100, 80, 20];
    api.initColumnFT();
    expect(rebuild).toHaveBeenCalledOnce();
    expect(api.totalColumnWidth.value).toBe(240);
  });

  it('extends the column window farther in the scroll direction', () => {
    const api = useColumnVirtual({
      isVirtualScrollX: true,
      virtualColumnWidths: ref([40, 60, 80, 50, 70]),
      columnBuffer: 1,
    });
    api.initColumnFT();
    api.calcVisibleColumnRange(50, 40);
    const symmetricEnd = api.endX.value;
    api.setOverscan({ before: 1, after: 2 });
    api.calcVisibleColumnRange(50, 40);
    expect(api.endX.value).toBeGreaterThan(symmetricEnd);
  });
});
