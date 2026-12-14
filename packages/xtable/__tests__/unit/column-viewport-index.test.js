import { ref, reactive, effectScope } from 'vue';
import { COLUMN_INDEX } from '@claritynexus/shared';
import {
  FIXED_DIR,
  IS_FIXED,
  VIRTUAL_SPACER,
  VIRTUAL_SPACER_WIDTH,
  VISIBLE_COLS_WIDTH,
} from '../../src/constants/column';
import { useColumnViewport } from '../../src/hooks/use-column-viewport';

function setup(columns, start = 2, end = 3) {
  const scope = effectScope();
  const source = ref(columns);
  const startX = ref(start);
  const endX = ref(end);
  const widths = reactive({});
  const getLayoutWidth = vi.fn((key) => widths[key]);
  const api = scope.run(() =>
    useColumnViewport({
      tableColumns: ref([]),
      leafColumns: source,
      startX,
      endX,
      isVirtualScrollX: ref(true),
      getLayoutWidth,
    }),
  );
  return { api, scope, source, startX, endX, widths, getLayoutWidth };
}

function column(key, index, fixed, width = 100) {
  return {
    key,
    width,
    [COLUMN_INDEX]: index,
    [FIXED_DIR]: fixed,
    [IS_FIXED]: !!fixed,
  };
}

function keys(columns) {
  return columns.map((col) => (col[VIRTUAL_SPACER] ? 'spacer' : col.key));
}

describe('column viewport index', () => {
  it('does not reread all widths when a large viewport moves', () => {
    const columns = Array.from({ length: 10000 }, (_, index) =>
      column(`c${index}`, index),
    );
    columns[0][FIXED_DIR] = 'left';
    columns[9999][FIXED_DIR] = 'right';
    const state = setup(columns, 5000, 5010);
    try {
      expect(state.api.viewportLeafColumns.value).toHaveLength(13);
      expect(state.getLayoutWidth).toHaveBeenCalledTimes(10000);
      state.getLayoutWidth.mockClear();
      state.startX.value = 6000;
      state.endX.value = 6010;
      const next = state.api.viewportLeafColumns.value;
      expect(next).toHaveLength(13);
      expect(next[1][VIRTUAL_SPACER_WIDTH]).toBe(599900);
      expect(next[VISIBLE_COLS_WIDTH]).toBe(601100);
      expect(state.getLayoutWidth).not.toHaveBeenCalled();
    } finally {
      state.scope.stop();
    }
  });

  it('invalidates hidden widths while preserving an unchanged bucket reference', () => {
    const state = setup([
      column('L', 0, 'left'),
      column('hidden', 1),
      column('visible', 2),
      column('R', 3, 'right'),
    ]);
    try {
      const initial = state.api.viewportLeafColumns.value;
      state.widths.hidden = 175;
      state.widths.R = 125;
      expect(state.api.viewportLeafColumns.value).toBe(initial);
      expect(initial[1][VIRTUAL_SPACER_WIDTH]).toBe(175);
      expect(initial[VISIBLE_COLS_WIDTH]).toBe(500);
      state.source.value[1].width = 200;
      delete state.widths.hidden;
      expect(state.api.viewportLeafColumns.value[1][VIRTUAL_SPACER_WIDTH]).toBe(
        200,
      );
      state.source.value = [column('new', 0), column('last', 1)];
      state.startX.value = 1;
      state.endX.value = 2;
      expect(keys(state.api.viewportLeafColumns.value)).toEqual([
        'spacer',
        'last',
      ]);
    } finally {
      state.scope.stop();
    }
  });

  it('preserves reordered logical indices and interleaved fixed columns', () => {
    const state = setup(
      [
        column('hidden', 3),
        column('L', 1, 'left'),
        column('visible', 2),
        column('earlier', 0),
        column('R', 4, 'right'),
      ],
      2,
      3,
    );
    try {
      const result = state.api.viewportLeafColumns.value;
      expect(keys(result)).toEqual(['L', 'visible', 'spacer', 'R']);
      expect(result[2][VIRTUAL_SPACER_WIDTH]).toBe(100);
      expect(result[VISIBLE_COLS_WIDTH]).toBe(400);
    } finally {
      state.scope.stop();
    }
  });

  it('shows the left fixed shadow only after scrolling and clears it at the start', () => {
    const state = setup([
      column('L', 0, 'left'),
      column('M', 1),
      column('R', 2, 'right'),
    ]);
    try {
      state.api.updateScrollPosition({
        scrollLeft: 0,
        scrollWidth: 900,
        clientWidth: 300,
      });
      expect(state.api.cellShadowMap.value.get('L')).toBe(false);
      expect(state.api.cellShadowMap.value.get('R')).toBe(
        'clarity-xtable--body-cell-fixed-shadow-left',
      );
      expect(state.api.cellShadowMap.value.get('M')).toBe(false);
      state.api.updateScrollPosition({
        scrollLeft: 100,
        scrollWidth: 900,
        clientWidth: 300,
      });
      expect(state.api.cellShadowMap.value.get('L')).toBe(
        'clarity-xtable--body-cell-fixed-shadow-right',
      );
      state.api.updateScrollPosition({
        scrollLeft: 0,
        scrollWidth: 900,
        clientWidth: 300,
      });
      expect(state.api.cellShadowMap.value.get('L')).toBe(false);
    } finally {
      state.scope.stop();
    }
  });

  it('clears fixed shadows when nothing is hidden on either side', () => {
    const state = setup([
      column('L', 0, 'left'),
      column('M', 1),
      column('R', 2, 'right'),
    ]);
    try {
      state.api.updateScrollPosition({
        scrollLeft: 0,
        scrollWidth: 300,
        clientWidth: 300,
      });
      expect(state.api.cellShadowMap.value.get('L')).toBe(false);
      expect(state.api.cellShadowMap.value.get('R')).toBe(false);
    } finally {
      state.scope.stop();
    }
  });

  it('hides the right shadow after scrolling to the far right', () => {
    const state = setup([
      column('L', 0, 'left'),
      column('M', 1),
      column('R', 2, 'right'),
    ]);
    try {
      state.api.updateScrollPosition({
        scrollLeft: 600,
        scrollWidth: 900,
        clientWidth: 300,
      });
      expect(state.api.cellShadowMap.value.get('L')).toBe(
        'clarity-xtable--body-cell-fixed-shadow-right',
      );
      expect(state.api.cellShadowMap.value.get('R')).toBe(false);
    } finally {
      state.scope.stop();
    }
  });

  it('supports an empty visible interval and the initialization passthrough', () => {
    const state = setup(
      [column('L', 0, 'left'), column('hidden', 1), column('R', 2, 'right')],
      2,
      2,
    );
    try {
      expect(keys(state.api.viewportLeafColumns.value)).toEqual([
        'L',
        'spacer',
        'R',
      ]);
      state.startX.value = 0;
      state.endX.value = 0;
      expect(state.api.viewportLeafColumns.value).toBe(
        state.api.allLeafColumns.value,
      );
    } finally {
      state.scope.stop();
    }
  });
});
