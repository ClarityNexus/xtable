import { ref, reactive, computed, watch, effectScope, nextTick, h } from 'vue';
import { mount } from '@vue/test-utils';
import { COLUMN_KEY } from '@claritynexus/shared';
import { useColumnConfig } from '../../src/hooks/use-column-config';
import { useColumnViewport } from '../../src/hooks/use-column-viewport';
import { useColumnRender } from '../../src/hooks/use-column-render';
import { useColumnCache } from '../../src/hooks/use-column-cache';
import {
  MEASURE_DEBOUNCE_MS,
  useColumnAutoWidths,
} from '../../src/hooks/use-column-auto-widths';
import {
  leafColumnMeasureFingerprint,
  estimateIndexColumnWidth,
} from '../../src/utils/column-measure';
import { createColumnFit } from '../../src/hooks/create-column-fit';
import HeaderTh from '../../src/components/header-th';
import { HEADER_TH_KEY } from '../../src/constants/inject';
import { getRowsAndCols } from '../../src/utils/header';
import { toPxWidth } from '../../src/utils/column-width';
import {
  fixedStickyVar,
  fixedOffsetStyle,
  getFixedShadowClass,
} from '../../src/utils/column-fixed';
import { resolveCommonCellAttrs } from '../../src/utils/cell-attrs';
import {
  FIXED_DIR,
  IS_FIXED,
  VISIBLE_WIDTH,
  SORT_INDEX,
} from '../../src/constants/column';
import { isCompatibleShadowStructure } from '../../src/utils/column-shadows';

function setupConfig(columns) {
  const scope = effectScope();
  const props = reactive({ columns, rowSelection: false, rowDrag: false });
  const api = scope.run(() => useColumnConfig({ props }));
  return { scope, api, props };
}

describe('column optimization regressions', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it.each([
    [100, '100px'],
    ['100', '100px'],
    ['100px', '100px'],
    ['50%', '50%'],
    ['2rem', '2rem'],
    ['calc(100% - 20px)', 'calc(100% - 20px)'],
  ])('preserves CSS units for %s', (input, expected) => {
    expect(toPxWidth(input)).toBe(expected);
  });

  it('remeasures edit revisions, viewport samples and resources, then releases listeners', async () => {
    vi.useFakeTimers();
    const root = document.createElement('div');
    root.className = 'clarity-xtable--grid';
    const cell = document.createElement('td');
    cell.setAttribute('data-v-col-key', 'name');
    const image = document.createElement('img');
    cell.appendChild(image);
    root.appendChild(cell);
    let naturalWidth = 100;
    const measured = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(() => ({ width: naturalWidth }));
    const fonts = new EventTarget();
    const previousFonts = Object.getOwnPropertyDescriptor(document, 'fonts');
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: fonts,
    });
    const scope = effectScope();
    const rowEpoch = ref(0);
    const dataRevision = ref(0);
    const listStartY = ref(0);
    const startX = ref(0);
    const endX = ref(1);
    const layoutRevision = ref(0);
    const autoWidths = ref({});
    scope.run(() =>
      useColumnAutoWidths({
        props: { tableLayout: 'auto' },
        tableElRef: ref(root),
        leafColumns: ref([{ prop: 'name' }]),
        pagedData: ref([{}]),
        autoWidths,
        rowEpoch,
        dataRevision,
        listStartY,
        startX,
        endX,
        layoutRevision,
      }),
    );
    const flushMeasure = async () => {
      await nextTick();
      await vi.advanceTimersByTimeAsync(MEASURE_DEBOUNCE_MS);
      await nextTick();
    };
    try {
      await flushMeasure();
      expect(autoWidths.value.name).toBe(100);
      const initialWidths = autoWidths.value;
      const initialCalls = measured.mock.calls.length;
      rowEpoch.value += 1;
      await flushMeasure();
      expect(measured.mock.calls.length).toBeGreaterThan(initialCalls);
      expect(autoWidths.value).toBe(initialWidths);
      const callsBeforeLayout = measured.mock.calls.length;
      layoutRevision.value += 1;
      layoutRevision.value += 1;
      await flushMeasure();
      expect(measured.mock.calls).toHaveLength(callsBeforeLayout + 1);
      expect(autoWidths.value).toBe(initialWidths);
      for (const invalidate of [
        () => {
          rowEpoch.value += 1;
        },
        () => {
          dataRevision.value += 1;
        },
        () => {
          listStartY.value += 1;
        },
        () => {
          startX.value += 1;
        },
        () => {
          endX.value += 1;
        },
        () => image.dispatchEvent(new Event('load')),
        () => fonts.dispatchEvent(new Event('loadingdone')),
      ]) {
        naturalWidth += 10;
        invalidate();
        await flushMeasure();
        expect(autoWidths.value.name).toBe(naturalWidth);
      }
      scope.stop();
      const calls = measured.mock.calls.length;
      image.dispatchEvent(new Event('load'));
      fonts.dispatchEvent(new Event('loadingdone'));
      await flushMeasure();
      expect(measured.mock.calls).toHaveLength(calls);
    } finally {
      scope.stop();
      if (previousFonts)
        Object.defineProperty(document, 'fonts', previousFonts);
      else delete document.fonts;
    }
  });

  it('default index sync-estimates by digits; custom index ratchets on viewport samples', async () => {
    vi.useFakeTimers();
    const root = document.createElement('div');
    root.className = 'clarity-xtable--grid';
    const cell = document.createElement('td');
    cell.setAttribute('data-v-col-key', 'idx');
    cell.textContent = '1';
    root.appendChild(cell);
    let naturalWidth = 40;
    const measured = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(() => ({ width: naturalWidth }));
    const scope = effectScope();
    const listStartY = ref(0);
    const startX = ref(0);
    const endX = ref(1);
    const layoutRevision = ref(0);
    const autoWidths = ref({});
    const leafColumns = ref([{ type: 'index', key: 'idx' }]);
    const pagedData = ref(Array.from({ length: 100 }, (_, i) => ({ id: i })));
    scope.run(() =>
      useColumnAutoWidths({
        props: { tableLayout: 'fixed' },
        tableElRef: ref(root),
        leafColumns,
        pagedData,
        autoWidths,
        rowEpoch: ref(0),
        dataRevision: ref(0),
        listStartY,
        startX,
        endX,
        layoutRevision,
      }),
    );
    const flushMeasure = async () => {
      await nextTick();
      await vi.advanceTimersByTimeAsync(MEASURE_DEBOUNCE_MS);
      await nextTick();
    };
    try {
      await nextTick();
      const estimated = estimateIndexColumnWidth(
        { type: 'index', key: 'idx' },
        100,
      );
      expect(autoWidths.value.idx).toBe(estimated);
      const callsAfterMount = measured.mock.calls.length;
      listStartY.value += 1;
      startX.value += 1;
      endX.value += 1;
      await flushMeasure();
      expect(measured.mock.calls).toHaveLength(callsAfterMount);
      expect(autoWidths.value.idx).toBe(estimated);

      leafColumns.value = [
        { type: 'index', key: 'idx', index: () => 'custom-index' },
      ];
      naturalWidth = 80;
      await flushMeasure();
      expect(autoWidths.value.idx).toBe(80);
      const callsAfterCustom = measured.mock.calls.length;
      naturalWidth = 60;
      listStartY.value += 1;
      await flushMeasure();
      expect(measured.mock.calls.length).toBeGreaterThan(callsAfterCustom);
      expect(autoWidths.value.idx).toBe(80);
      naturalWidth = 90;
      listStartY.value += 1;
      await flushMeasure();
      expect(autoWidths.value.idx).toBe(90);

      naturalWidth = 50;
      layoutRevision.value += 1;
      await flushMeasure();
      expect(autoWidths.value.idx).toBe(50);
    } finally {
      scope.stop();
    }
  });

  it('measure fingerprint ignores formatter/render identity churn', async () => {
    vi.useFakeTimers();
    const root = document.createElement('div');
    root.className = 'clarity-xtable--grid';
    const measured = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({ width: 120 });
    const scope = effectScope();
    const leafColumns = ref([{ prop: 'name', formatter: () => 'a' }]);
    const autoWidths = ref({});
    scope.run(() =>
      useColumnAutoWidths({
        props: { tableLayout: 'auto' },
        tableElRef: ref(root),
        leafColumns,
        pagedData: ref([{}]),
        autoWidths,
        rowEpoch: ref(0),
        dataRevision: ref(0),
        listStartY: ref(0),
        startX: ref(0),
        endX: ref(1),
        layoutRevision: ref(0),
      }),
    );
    try {
      await nextTick();
      await vi.advanceTimersByTimeAsync(MEASURE_DEBOUNCE_MS);
      await nextTick();
      const callsAfterMount = measured.mock.calls.length;
      leafColumns.value = [
        { prop: 'name', formatter: () => 'b', render: () => null },
      ];
      await nextTick();
      await vi.advanceTimersByTimeAsync(MEASURE_DEBOUNCE_MS);
      await nextTick();
      expect(measured.mock.calls).toHaveLength(callsAfterMount);
      expect(
        leafColumnMeasureFingerprint([{ prop: 'name', formatter: () => 1 }]),
      ).toBe(
        leafColumnMeasureFingerprint([{ prop: 'name', formatter: () => 2 }]),
      );
    } finally {
      scope.stop();
    }
  });

  it('deletes nested leaves and retains at least one data leaf', () => {
    const { scope, api } = setupConfig([
      { key: 'group', children: [{ prop: 'a' }, { prop: 'b' }] },
      { prop: 'c' },
    ]);
    try {
      api.deleteColumn('a');
      expect(api.getColumns().map((col) => col.prop)).toEqual(['b', 'c']);
      api.deleteColumn('b');
      expect(api.getFullColumns().map((col) => col.prop)).toEqual(['c']);
      api.deleteColumn('c');
      expect(api.getColumns()).toHaveLength(1);
    } finally {
      scope.stop();
    }
  });

  it('refreshes external nested columns on array replacement without mutating source identities', async () => {
    const { scope, api, props } = setupConfig([
      { label: 'Group', children: [{ prop: 'name', width: 100 }] },
    ]);
    try {
      props.columns[0].children[0].width = 180;
      await nextTick();
      expect(api.getColumns()[0].width).toBe(100);
      props.columns = [...props.columns];
      await nextTick();
      expect(api.getColumns()[0].width).toBe(180);
      expect(props.columns[0][COLUMN_KEY]).toBeUndefined();
      expect(props.columns[0].children[0][COLUMN_KEY]).toBeUndefined();
      api.setColumnVisible('name', false);
      expect(props.columns[0].children[0]['v-if']).toBeUndefined();
    } finally {
      scope.stop();
    }
  });

  it('does not delete every data leaf when locators are duplicated', () => {
    const { scope, api } = setupConfig([{ prop: 'same' }, { prop: 'same' }]);
    try {
      api.deleteColumn('same');
      expect(api.getColumns()).toHaveLength(2);
    } finally {
      scope.stop();
    }
  });

  it.each([0, ''])(
    'supports declared locator %s without falling back to its key',
    (prop) => {
      const { scope, api } = setupConfig([
        { prop, key: 'different-key' },
        { prop: 'other' },
      ]);
      try {
        expect(api.getColumnByField(prop).prop).toBe(prop);
        api.setColumnVisible(prop, false);
        expect(api.getColumnVisible(prop)).toBe(false);
        expect(api.getColumns().map((col) => col.prop)).toEqual(['other']);
        api.resetColumnVisible();
        api.freezeColumns(prop);
        expect(api.getColumnByField(prop).fixed).toBe('left');
        const inserted = api.insertColumn(prop, 'after');
        expect(api.getColumns().map((col) => col.prop)).toEqual([
          prop,
          inserted,
          'other',
        ]);
        api.deleteColumn(prop);
        expect(api.getColumns().map((col) => col.prop)).toEqual([
          inserted,
          'other',
        ]);
      } finally {
        scope.stop();
      }
    },
  );

  it('inserts unique columns within one millisecond and rejects invalid targets', () => {
    vi.spyOn(Date, 'now').mockReturnValue(123456);
    const { scope, api } = setupConfig([{ prop: 'a' }]);
    try {
      const first = api.insertColumn('a', 'after');
      const second = api.insertColumn('a', 'after');
      expect(first).not.toBe(second);
      expect(api.getColumns()).toHaveLength(3);
      expect(api.insertColumn('missing', 'after')).toBeUndefined();
      expect(api.insertColumn('a', 'invalid')).toBeUndefined();
      expect(api.getColumns()).toHaveLength(3);
    } finally {
      scope.stop();
    }
  });

  it('assigns distinct group identities before filtering and retains them across visibility changes', () => {
    const { scope, api } = setupConfig([
      {
        children: [{ children: [{ prop: 'a' }] }, { prop: 'b', 'v-if': false }],
      },
      { children: [{ prop: 'c' }] },
    ]);
    try {
      const outer = api.tableColumns.value[0];
      const inner = outer.children[0];
      const keys = [outer[COLUMN_KEY], inner[COLUMN_KEY]];
      expect(keys.every((key) => key != null)).toBe(true);
      expect(new Set(keys).size).toBe(2);
      expect(api.rows.value[0][0].col[COLUMN_KEY]).toBe(keys[0]);
      expect(api.rows.value[1][0].col[COLUMN_KEY]).toBe(keys[1]);
      api.setColumnVisible('b', true);
      expect(api.rows.value[0][0].col[COLUMN_KEY]).toBe(keys[0]);
      api.setColumnVisible('a', false);
      expect(api.rows.value[0][0].col[COLUMN_KEY]).toBe(keys[0]);
    } finally {
      scope.stop();
    }
  });

  it('preserves nested groups when applying a leaf order', () => {
    const { scope, api: config } = setupConfig([
      {
        key: 'outer',
        children: [
          {
            key: 'inner',
            label: 'Inner',
            children: [{ prop: 'a' }, { prop: 'b' }],
          },
          { prop: 'c' },
        ],
      },
      { prop: 'd' },
    ]);
    try {
      const viewport = scope.run(() =>
        useColumnViewport({
          tableColumns: config.tableColumns,
          leafColumns: config.leafColumns,
          startX: ref(0),
          endX: ref(0),
          isVirtualScrollX: ref(false),
        }),
      );
      expect(viewport.setColumnOrder(['d', 'c', 'b', 'a'])).toBe(true);
      expect(config.tableColumns.value[0].prop).toBe('d');
      const outer = config.tableColumns.value[1];
      expect(outer.children[0].prop).toBe('c');
      expect(outer.children[1].label).toBe('Inner');
      expect(outer.children[1].children.map((col) => col.prop)).toEqual([
        'b',
        'a',
      ]);
      expect(config.getColumns().map((col) => col.prop)).toEqual([
        'd',
        'c',
        'b',
        'a',
      ]);
    } finally {
      scope.stop();
    }
  });

  it('keeps fixed CSS variables distinct for punctuation and Unicode keys', () => {
    const keys = ['a.b', 'a_b', 'a b', '中文', '__', '😀', ''];
    expect(new Set(keys.map((key) => fixedStickyVar('left', key))).size).toBe(
      keys.length,
    );
    const style = fixedOffsetStyle({ leftMap: { 'a.b': 0, a_b: 100 } });
    expect(style[fixedStickyVar('left', 'a.b')]).toBe('0px');
    expect(style[fixedStickyVar('left', 'a_b')]).toBe('100px');
  });

  it('shows group shadows only on the corresponding fixed region boundary', () => {
    const a = { key: 'a' };
    const b = { key: 'b' };
    const options = {
      columnKey: 'group',
      isFixed: true,
      scrollLeft: 0,
      scrollRight: 100,
      rightmostLeftFixedKey: 'b',
      leftmostRightFixedKey: 'a',
    };
    expect(
      getFixedShadowClass({
        ...options,
        col: { children: [a, b] },
        fixedDir: 'right',
      }),
    ).toBe('clarity-xtable--body-cell-fixed-shadow-left');
    expect(
      getFixedShadowClass({
        ...options,
        col: { children: [a] },
        fixedDir: 'left',
      }),
    ).toBe(false);
    expect(
      getFixedShadowClass({
        ...options,
        col: { children: [a, b] },
        fixedDir: 'left',
      }),
    ).toBe(false);
    expect(
      getFixedShadowClass({
        ...options,
        scrollLeft: 1,
        col: { children: [a, b] },
        fixedDir: 'left',
      }),
    ).toBe('clarity-xtable--body-cell-fixed-shadow-right');
  });

  it.each([false, true])(
    'uses numeric layout widths for grouped headers (virtual=%s)',
    (virtual) => {
      const a = { key: 'a', width: '100px' };
      const b = { key: 'b', width: '120px' };
      const parsed = getRowsAndCols([{ key: 'group', children: [a, b] }]);
      const widths = reactive({ a: 150, b: 180 });
      const api = useColumnRender({
        isVirtualScrollX: ref(virtual),
        allLeafColumns: ref(parsed.cols),
        viewportLeafColumns: ref(parsed.cols),
        headerRows: ref(parsed.rows),
        getLayoutWidth: (key) => widths[key],
      });
      expect(api.headerRenderRows.value[0][0].col[VISIBLE_WIDTH]).toBe(330);
      widths.a = 200;
      expect(api.headerRenderRows.value[0][0].col[VISIBLE_WIDTH]).toBe(380);
      expect(parsed.rows[0][0][SORT_INDEX]).toBeUndefined();
      expect(parsed.rows[0][0].col[VISIBLE_WIDTH]).toBeUndefined();
    },
  );

  it('does not replace group width with the fixed positioning leaf width', () => {
    const col = { key: 'group', children: [{ key: 'a' }, { key: 'b' }] };
    const { style } = resolveCommonCellAttrs({
      col,
      columnKey: 'group',
      fixedOffsetKey: 'b',
      getLayoutWidth: () => 180,
      visibleWidth: 330,
      isFixed: true,
      fixedDir: 'right',
      fixedOffsets: ref({ leftMap: {}, rightMap: { a: 180, b: 0 } }),
    });
    expect(style.width).toBe('330px');
    expect(style.right).toBe('0px');
  });

  it('positions a mounted right group at its last visible leaf and sums layout widths', async () => {
    const parsed = getRowsAndCols([
      {
        key: 'group',
        [IS_FIXED]: true,
        [FIXED_DIR]: 'right',
        renderHeader: () => 'Group',
        resizable: false,
        children: [
          { key: 'a', width: 100 },
          { key: 'b', width: 120 },
        ],
      },
    ]);
    const widths = reactive({ a: 150, b: 180 });
    const render = useColumnRender({
      isVirtualScrollX: ref(false),
      allLeafColumns: ref(parsed.cols),
      viewportLeafColumns: ref(parsed.cols),
      headerRows: ref(parsed.rows),
      getLayoutWidth: (key) => widths[key],
    });
    const wrapper = mount(
      {
        setup() {
          return () => {
            const cell = render.headerRenderRows.value[0][0];
            return h('table', [
              h('thead', [
                h('tr', [
                  h(HeaderTh, {
                    ...cell,
                    row: render.headerRenderRows.value[0],
                    rowIndex: 0,
                    columnIndex: 0,
                  }),
                ]),
              ]),
            ]);
          };
        },
      },
      {
        global: {
          provide: {
            [HEADER_TH_KEY]: {
              shell: { props: {} },
              layout: {
                getLayoutWidth: (key) => widths[key],
                fixedOffsets: ref({
                  leftMap: {},
                  rightMap: { a: 180, b: 0 },
                  leftmostRightFixedKey: 'a',
                }),
                scrollLeft: ref(0),
                scrollRight: ref(100),
                labelTextCache: ref(new Map()),
                headerEllipsisPropsCache: ref(new Map()),
              },
              selection: {
                isChecked: ref(false),
                isIndeterminate: ref(false),
                toggleAllSelection: () => {},
              },
              interaction: {
                controlledFilterMap: new Map(),
                getColumnSortOrder: () => null,
                onSortClick: () => {},
                onFilterConfirm: () => {},
                onFilterReset: () => {},
                onThResizeStart: () => {},
                onThResizeFit: () => {},
              },
            },
          },
        },
      },
    );
    try {
      const th = wrapper.get('th');
      expect(th.element.style.right).toBe('0px');
      expect(th.element.style.width).toBe('330px');
      expect(th.classes()).toContain(
        'clarity-xtable--header-cell-fixed-shadow-left',
      );
      widths.a = 200;
      await nextTick();
      expect(th.element.style.width).toBe('380px');
    } finally {
      wrapper.unmount();
    }
  });

  it('refreshes mounted shadows after configured widths, layout overrides, and container resize without scrolling', async () => {
    const frames = new Map();
    let frameId = 0;
    let resize;
    vi.stubGlobal('requestAnimationFrame', (callback) => {
      frames.set(++frameId, callback);
      return frameId;
    });
    vi.stubGlobal('cancelAnimationFrame', (id) => frames.delete(id));
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback) {
          resize = callback;
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const columns = ref([
      { key: 'normal', width: 100 },
      { key: 'right', width: 100, [IS_FIXED]: true, [FIXED_DIR]: 'right' },
    ]);
    const layoutWidths = ref({});
    let clientWidth = 300;
    let api;
    let element;
    const wrapper = mount({
      setup() {
        const bodyWrapperRef = ref(null);
        api = useColumnViewport({
          bodyWrapperRef,
          tableColumns: columns,
          leafColumns: columns,
          startX: ref(0),
          endX: ref(0),
          isVirtualScrollX: ref(false),
          layoutWidths: computed(() => layoutWidths.value),
          getLayoutWidth: (key) => layoutWidths.value[key],
        });
        return () => h('div', { ref: bodyWrapperRef });
      },
    });
    element = wrapper.element;
    Object.defineProperties(element, {
      clientWidth: { get: () => clientWidth },
      scrollWidth: {
        get: () =>
          columns.value.reduce(
            (sum, col) => sum + (layoutWidths.value[col.key] ?? col.width),
            0,
          ),
      },
    });
    async function flushFrame() {
      await nextTick();
      expect(frames.size).toBe(1);
      const callbacks = [...frames.values()];
      frames.clear();
      callbacks.forEach((callback) => callback());
      await nextTick();
    }
    try {
      await flushFrame();
      expect(api.cellShadowMap.value.get('right')).toBe(false);
      columns.value[0].width = 400;
      await flushFrame();
      expect(api.scrollRight.value).toBe(200);
      expect(api.cellShadowMap.value.get('right')).toBeTruthy();
      layoutWidths.value = { normal: 100 };
      await flushFrame();
      expect(api.cellShadowMap.value.get('right')).toBe(false);
      layoutWidths.value = { normal: 450 };
      await flushFrame();
      expect(api.scrollRight.value).toBe(250);
      clientWidth = 600;
      resize([{ target: element }]);
      resize([{ target: element }]);
      await flushFrame();
      expect(api.cellShadowMap.value.get('right')).toBe(false);
      expect(element.scrollLeft).toBe(0);
      columns.value[0].width = 500;
      await nextTick();
      expect(frames.size).toBe(1);
      wrapper.unmount();
      expect(frames.size).toBe(0);
    } finally {
      if (wrapper.exists()) wrapper.unmount();
    }
  });

  it('detects compatible shadow structure when keys and fixed edges match', () => {
    const previous = [
      { key: 'L', [IS_FIXED]: true, [FIXED_DIR]: 'left' },
      { key: 'M' },
      { key: 'R', [IS_FIXED]: true, [FIXED_DIR]: 'right' },
    ];
    const next = [
      { key: 'L', [IS_FIXED]: true, [FIXED_DIR]: 'left' },
      { key: 'M' },
      { key: 'R', [IS_FIXED]: true, [FIXED_DIR]: 'right' },
    ];
    const offsets = {
      rightmostLeftFixedKey: 'L',
      leftmostRightFixedKey: 'R',
    };
    expect(
      isCompatibleShadowStructure(previous, next, offsets, { ...offsets }),
    ).toBe(true);
    expect(
      isCompatibleShadowStructure(
        previous,
        [{ key: 'X' }, { key: 'M' }, { key: 'R', [IS_FIXED]: true, [FIXED_DIR]: 'right' }],
        offsets,
        offsets,
      ),
    ).toBe(false);
    expect(
      isCompatibleShadowStructure(previous, next, offsets, {
        ...offsets,
        rightmostLeftFixedKey: 'M',
      }),
    ).toBe(false);
  });

  it('skips unchanged shadow traversal, records exact scroll distances, and removes stale keys', async () => {
    const scope = effectScope();
    const columns = ref([
      { key: 'normal', width: 100 },
      { key: 'right', width: 100, [IS_FIXED]: true, [FIXED_DIR]: 'right' },
    ]);
    const api = scope.run(() =>
      useColumnViewport({
        tableColumns: columns,
        leafColumns: columns,
        startX: ref(0),
        endX: ref(0),
        isVirtualScrollX: ref(false),
      }),
    );
    try {
      api.updateScrollPosition({
        scrollLeft: 20,
        scrollWidth: 900,
        clientWidth: 300,
      });
      const get = vi.spyOn(api.cellShadowMap.value, 'get');
      api.updateScrollPosition({
        scrollLeft: 40,
        scrollWidth: 900,
        clientWidth: 300,
      });
      expect(get).not.toHaveBeenCalled();
      expect(api.scrollLeft.value).toBe(40);
      expect(api.scrollRight.value).toBe(560);
      columns.value = [{ key: 'new', width: 100 }];
      api.updateScrollPosition({
        scrollLeft: 0,
        scrollWidth: 100,
        clientWidth: 300,
      });
      expect([...api.cellShadowMap.value.keys()]).toEqual(['new']);
    } finally {
      scope.stop();
    }
    await nextTick();
  });

  it('does not notify cells when initializing entries without visible shadows', () => {
    const scope = effectScope();
    const columns = ref([{ key: 'normal', width: 100 }]);
    const api = scope.run(() =>
      useColumnViewport({
        tableColumns: columns,
        leafColumns: columns,
        startX: ref(0),
        endX: ref(0),
        isVirtualScrollX: ref(false),
      }),
    );
    const notify = vi.fn();
    scope.run(() => watch(api.cellShadowMap, notify, { flush: 'sync' }));
    try {
      api.updateScrollPosition({
        scrollLeft: 0,
        scrollWidth: 100,
        clientWidth: 300,
      });
      expect(api.cellShadowMap.value.get('normal')).toBe(false);
      expect(notify).not.toHaveBeenCalled();
    } finally {
      scope.stop();
    }
  });

  it('does not rebuild ellipsis caches when only layout widths change', () => {
    const widths = reactive({ a: 100 });
    const columns = ref([{ key: 'a', label: 'A', width: 100 }]);
    const api = useColumnCache({
      props: { showOverflowTooltip: true },
      allLeafColumns: columns,
      headerRows: ref([]),
      getLayoutWidth: (key) => widths[key],
    });
    const initial = api.headerEllipsisPropsCache.value;
    const body = api.bodyEllipsisPropsCache.value;
    expect(api.summaryWidthStyleCache.value.get('a').width).toBe('100px');
    widths.a = 200;
    columns.value[0].width = 200;
    expect(api.summaryWidthStyleCache.value.get('a').width).toBe('200px');
    expect(api.headerEllipsisPropsCache.value).toBe(initial);
    expect(api.bodyEllipsisPropsCache.value).toBe(body);
  });

  it('scans DOM once when autosizing all columns', () => {
    const root = document.createElement('div');
    root.className = 'clarity-xtable--grid';
    root.innerHTML =
      '<table><tbody><tr><td data-v-col-key="a">Alpha</td><td data-v-col-key="b">Beta</td></tr></tbody></table>';
    document.body.appendChild(root);
    const query = vi.spyOn(root, 'querySelectorAll');
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      width: 150,
    });
    const commitColumnWidth = vi.fn();
    try {
      const api = createColumnFit({
        props: {},
        tableElRef: ref(root),
        bodyWrapperRef: ref(root),
        pagedData: ref([]),
        allLeafColumns: ref([{ key: 'a' }, { key: 'b' }]),
        commitColumnWidth,
      });
      api.autoSizeAllColumns();
      expect(query).toHaveBeenCalledTimes(1);
      expect(commitColumnWidth.mock.calls).toEqual([
        ['a', 150],
        ['b', 150],
      ]);
      expect(root.children).toHaveLength(1);
    } finally {
      root.remove();
    }
  });
});
