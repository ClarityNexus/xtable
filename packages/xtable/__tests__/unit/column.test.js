import { ref, reactive, computed, effectScope } from 'vue';
import { COLUMN_INDEX, COLUMN_KEY } from '@claritynexus/shared';
import { useColumnConfig } from '../../src/hooks/use-column-config';
import { useColumnRender } from '../../src/hooks/use-column-render';
import { useColumnViewport } from '../../src/hooks/use-column-viewport';
import {
  FIXED_DIR,
  IS_FIXED,
  IS_SPECIAL_TYPE,
  VIRTUAL_SPACER,
  LEAF_COLUMNS,
  ALL_RIGHT_FIXED,
} from '../../src/constants/column';
import { moveColumnNode } from '../../src/utils/column-tree';
import { resolveColumnWidth } from '../../src/utils/column-width';
import { flush } from './helpers/async';

// ─── bucketColumns 右固定列顺序测试 ────────────────────────────────────────────

function makeCol(key, idx, fixed, width = 100) {
  const col = {
    key,
    prop: key,
    width,
    [COLUMN_INDEX]: idx,
  };

  if (fixed) {
    col.fixed = fixed;
    col[FIXED_DIR] = fixed;
    col[IS_FIXED] = true;
  }

  return col;
}

describe('bucketColumns 右固定列顺序', () => {
  function bucket(cols, startX, endX) {
    const scope = effectScope();
    let result;
    scope.run(() => {
      const { viewportLeafColumns } = useColumnViewport({
        tableColumns: ref([]),
        startX: ref(startX),
        endX: ref(endX),
        isVirtualScrollX: computed(() => true),
        leafColumns: computed(() => cols),
        getLayoutWidth: undefined,
      });
      result = viewportLeafColumns.value;
    });
    scope.stop();
    return result;
  }

  it('右固定列应位于所有内容列与 spacer 之后', () => {
    // 列配置：左固定A(0)、普通B(1，被滚过)、普通C(2，可见)、右固定D(3)
    const cols = [
      makeCol('A', 0, 'left'),
      makeCol('B', 1, undefined),
      makeCol('C', 2, undefined),
      makeCol('D', 3, 'right'),
    ];
    // startX=2: B被滚过产生spacer；endX=3: C可见
    const result = bucket(cols, 2, 3);

    const keys = result.map(
      (c) => c.key ?? (c[VIRTUAL_SPACER] ? '_spacer_' : '?'),
    );
    // 期望顺序：左固定A → spacer(B宽度) → C → 右固定D
    expect(keys).toEqual(['A', '_spacer_', 'C', 'D']);
  });

  it('右固定列在原始数组中位于普通列之前时，仍应移到末尾', () => {
    // 右固定R夹在左固定L和普通列之间：L(0,left)、R(1,right)、A(2,普通被滚过)、B(3,可见)
    const cols = [
      makeCol('L', 0, 'left'),
      makeCol('R', 1, 'right'),
      makeCol('A', 2, undefined),
      makeCol('B', 3, undefined),
    ];
    // startX=3: A(idx=2)被滚过；endX=4: B(idx=3)可见
    const result = bucket(cols, 3, 4);

    const keys = result.map(
      (c) => c.key ?? (c[VIRTUAL_SPACER] ? '_spacer_' : '?'),
    );
    // 期望：左固定L → spacer(A) → B → 右固定R（R虽在数组中部，仍正确移到末尾）
    expect(keys).toEqual(['L', '_spacer_', 'B', 'R']);
    // 确认右固定R在spacer之后
    const rIdx = keys.indexOf('R');
    const spacerIdx = keys.indexOf('_spacer_');
    expect(rIdx).toBeGreaterThan(spacerIdx);
  });

  it('无被滚过列时不插入 spacer，右固定列仍在末尾', () => {
    const cols = [
      makeCol('A', 0, 'left'),
      makeCol('B', 1, undefined),
      makeCol('R', 2, 'right'),
    ];
    // startX=0: 没有被滚过的普通列
    const result = bucket(cols, 0, 2);

    const keys = result.map(
      (c) => c.key ?? (c[VIRTUAL_SPACER] ? '_spacer_' : '?'),
    );
    expect(keys).toEqual(['A', 'B', 'R']);
    expect(result.some((c) => c[VIRTUAL_SPACER])).toBe(false);
  });

  it('多个右固定列保持原始相对顺序并全部在末尾', () => {
    const cols = [
      makeCol('L', 0, 'left'),
      makeCol('N', 1, undefined),
      makeCol('R1', 2, 'right'),
      makeCol('R2', 3, 'right'),
    ];
    // startX=2: N(idx=1)被滚过产生spacer；endX=2: 无可见普通列
    const result = bucket(cols, 2, 2);

    const keys = result.map(
      (c) => c.key ?? (c[VIRTUAL_SPACER] ? '_spacer_' : '?'),
    );
    // 左固定L → spacer(N) → R1 → R2
    expect(keys).toEqual(['L', '_spacer_', 'R1', 'R2']);
    // 确保 R1 在 R2 之前（保持原始相对顺序）
    const r1Idx = keys.indexOf('R1');
    const r2Idx = keys.indexOf('R2');
    expect(r1Idx).toBeLessThan(r2Idx);
  });
});

describe('useColumnConfig 特殊列自动注入', () => {
  function setup(props) {
    const scope = effectScope();

    let api;

    scope.run(() => {
      api = useColumnConfig({ props });
    });

    return { api, scope };
  }

  it('rowDrag=true 时自动在首列注入 drag 列', () => {
    const props = reactive({
      columns: [{ prop: 'name' }],
      rowSelection: false,
      rowDrag: true,
    });

    const { api, scope } = setup(props);

    const cols = api.tableColumns.value;

    expect(cols).toHaveLength(2);
    expect(cols[0].type).toBe('drag');
    expect(cols[0].key).toBe('_drag_');
    expect(cols[0][IS_SPECIAL_TYPE]).toBe(true);

    scope.stop();
  });

  it('已存在 drag 列时不重复注入', () => {
    const props = reactive({
      columns: [{ type: 'drag', key: 'my-drag' }, { prop: 'name' }],
      rowSelection: false,
      rowDrag: true,
    });

    const { api, scope } = setup(props);

    expect(api.tableColumns.value).toHaveLength(2);
    expect(api.tableColumns.value[0].key).toBe('my-drag');

    scope.stop();
  });

  it('rowSelection=true 且无选择列时注入 radio 单选列', () => {
    const props = reactive({
      columns: [{ prop: 'name' }],
      rowSelection: true,
      rowDrag: false,
    });

    const { api, scope } = setup(props);

    const cols = api.tableColumns.value;

    expect(cols).toHaveLength(2);
    expect(cols[0].type).toBe('radio');
    expect(cols[0].key).toBe('_radio_');

    scope.stop();
  });

  it('已存在 selection 多选列时不注入 radio 列', () => {
    const props = reactive({
      columns: [{ type: 'selection', key: 'sel' }, { prop: 'name' }],
      rowSelection: true,
      rowDrag: false,
    });

    const { api, scope } = setup(props);

    const cols = api.tableColumns.value;

    expect(cols).toHaveLength(2);
    expect(cols[0].type).toBe('selection');

    scope.stop();
  });

  it('rowSelection + rowDrag 同时开启时注入顺序为 drag → radio → 业务列', () => {
    const props = reactive({
      columns: [{ prop: 'name' }],
      rowSelection: true,
      rowDrag: true,
    });

    const { api, scope } = setup(props);

    expect(api.tableColumns.value.map((c) => c.type)).toEqual([
      'drag',
      'radio',
      undefined,
    ]);

    scope.stop();
  });

  it('响应式切换 rowSelection 后重新注入 radio 列', async () => {
    const props = reactive({
      columns: [{ prop: 'name' }],
      rowSelection: false,
      rowDrag: false,
    });

    const { api, scope } = setup(props);

    expect(api.tableColumns.value).toHaveLength(1);

    props.rowSelection = true;
    await flush();

    expect(api.tableColumns.value[0].type).toBe('radio');

    scope.stop();
  });

  it('切换行选择和拖拽只移除自动注入列，保留配置中的功能列', async () => {
    const props = reactive({
      columns: [
        { type: 'selection', key: 'sel' },
        { type: 'expand', key: 'detail' },
        { type: 'index', key: 'index' },
        { prop: 'name' },
      ],
      rowSelection: false,
      rowDrag: false,
    });
    const { api, scope } = setup(props);
    const configuredKeys = api.tableColumns.value.map((col) => col.key);

    for (let i = 0; i < 3; i += 1) {
      props.rowSelection = true;
      props.rowDrag = true;
      await flush();
      expect(api.tableColumns.value.map((col) => col.key)).toEqual([
        '_drag_',
        ...configuredKeys,
      ]);
      props.rowSelection = false;
      props.rowDrag = false;
      await flush();
      expect(api.tableColumns.value.map((col) => col.key)).toEqual(
        configuredKeys,
      );
    }

    scope.stop();
  });

  it('切换行选择和拖拽保留显式 radio 与 drag 列且不重复注入', async () => {
    const props = reactive({
      columns: [
        { type: 'radio', key: 'radio' },
        { type: 'drag', key: 'drag' },
        { prop: 'name' },
      ],
      rowSelection: false,
      rowDrag: false,
    });
    const { api, scope } = setup(props);
    const configuredKeys = api.tableColumns.value.map((col) => col.key);
    props.rowSelection = true;
    props.rowDrag = true;
    await flush();
    expect(api.tableColumns.value.map((col) => col.key)).toEqual(
      configuredKeys,
    );
    props.rowSelection = false;
    props.rowDrag = false;
    await flush();
    expect(api.tableColumns.value.map((col) => col.key)).toEqual(
      configuredKeys,
    );
    scope.stop();
  });

  it('normalizeColumns 注入 seq / 特殊列标记，子列继承父列 fixed', () => {
    const props = reactive({
      columns: [
        {
          prop: 'group',
          fixed: 'left',
          children: [{ prop: 'a' }, { prop: 'b', fixed: false }],
        },
        { type: 'selection', key: 'sel' },
      ],
      rowSelection: false,
      rowDrag: false,
    });

    const { api, scope } = setup(props);

    const cols = api.tableColumns.value;

    expect(cols[0].seq).toBe(0);
    expect(cols[1][IS_SPECIAL_TYPE]).toBe(true);
    expect(cols[0].children[0].fixed).toBe('left');
    expect(cols[0].children[0][IS_FIXED]).toBe(true);
    expect(cols[0].children[1].fixed).toBe(false);

    scope.stop();
  });

  it('getColumnByField 支持深层嵌套列查找', () => {
    const props = reactive({
      columns: [
        { prop: 'group', children: [{ prop: 'deep' }] },
        { type: 'selection', key: 'sel' },
      ],
      rowSelection: false,
      rowDrag: false,
    });

    const { api, scope } = setup(props);

    expect(api.getColumnByField('deep')?.prop).toBe('deep');
    // 特殊列无 prop 时回退用 type 匹配
    expect(api.getColumnByField('selection')?.type).toBe('selection');
    expect(api.getColumnByField('nope')).toBeUndefined();

    scope.stop();
  });

  it('v-if 为 false 的列不进入表头和表体', () => {
    const props = reactive({
      columns: [
        { prop: 'name' },
        { prop: 'qty', 'v-if': false },
        {
          prop: 'group',
          children: [{ prop: 'hidden', vIf: false }, { prop: 'shown' }],
        },
      ],
      rowSelection: false,
      rowDrag: false,
    });

    const { api, scope } = setup(props);

    expect(api.leafColumns.value.map((col) => col.prop)).toEqual([
      'name',
      'shown',
    ]);
    expect(api.tableColumns.value.map((col) => col.prop)).toEqual([
      'name',
      'qty',
      'group',
    ]);

    scope.stop();
  });

  it('setColumnVisible 覆盖显隐，resetColumnVisible 回到列配置', () => {
    const props = reactive({
      columns: [{ prop: 'name' }, { prop: 'qty', 'v-if': false }],
      rowSelection: false,
      rowDrag: false,
    });

    const { api, scope } = setup(props);

    expect(api.getColumnVisible('name')).toBe(true);
    expect(api.getColumnVisible('qty')).toBe(false);

    api.setColumnVisible('name', false);
    api.setColumnVisible('qty', true);

    expect(api.leafColumns.value.map((col) => col.prop)).toEqual(['qty']);
    expect(api.getColumnVisible('name')).toBe(false);

    api.resetColumnVisible();

    expect(api.leafColumns.value.map((col) => col.prop)).toEqual(['name']);
    expect(api.getColumnVisible('qty')).toBe(false);

    scope.stop();
  });
});

describe('moveColumnNode 列树拖拽', () => {
  function tree() {
    return [
      {
        key: 'product',
        children: [
          { key: 'name' },
          { key: 'category', children: [{ key: 'type' }, { key: 'vendor' }] },
        ],
      },
      {
        key: 'sales',
        children: [{ key: 'qty' }, { key: 'amount' }],
      },
      { key: 'status' },
    ];
  }

  it('父级之间排序时连同子集一起移动', () => {
    const columns = tree();

    const next = moveColumnNode(columns, 'sales', 'product');

    expect(next.map((col) => col.key)).toEqual(['sales', 'product', 'status']);
    expect(next[0].children.map((col) => col.key)).toEqual(['qty', 'amount']);
    expect(columns.map((col) => col.key)).toEqual([
      'product',
      'sales',
      'status',
    ]);
  });

  it('可以把子列拖到另一个父级下', () => {
    const columns = tree();

    const next = moveColumnNode(columns, 'qty', 'name', { insertAfter: true });

    expect(next[0].children.map((col) => col.key)).toEqual([
      'name',
      'qty',
      'category',
    ]);
    expect(next[1].children.map((col) => col.key)).toEqual(['amount']);
    expect(columns[1].children.map((col) => col.key)).toEqual([
      'qty',
      'amount',
    ]);
  });

  it('子列拖到更上层时提升为该层的兄弟列', () => {
    const columns = tree();

    const next = moveColumnNode(columns, 'type', 'status');

    expect(next.map((col) => col.key)).toEqual([
      'product',
      'sales',
      'type',
      'status',
    ]);
    expect(next[0].children[1].children.map((col) => col.key)).toEqual([
      'vendor',
    ]);
    expect(columns[0].children[1].children.map((col) => col.key)).toEqual([
      'type',
      'vendor',
    ]);
  });

  it('移走分组下最后一个子列后移除空分组', () => {
    const columns = [
      { key: 'group', children: [{ key: 'only' }] },
      { key: 'status' },
    ];

    const next = moveColumnNode(columns, 'only', 'status', {
      insertAfter: true,
    });

    expect(next.map((col) => col.key)).toEqual(['status', 'only']);
    expect(columns.map((col) => col.key)).toEqual(['group', 'status']);
  });

  it('不能把父级拖进自己的子集', () => {
    const columns = tree();

    expect(moveColumnNode(columns, 'product', 'name')).toBeNull();
    expect(columns.map((col) => col.key)).toEqual([
      'product',
      'sales',
      'status',
    ]);
    expect(columns[0].children.map((col) => col.key)).toEqual([
      'name',
      'category',
    ]);
  });
});

describe('resolveColumnWidth maxWidth', () => {
  it('初始宽度超过 maxWidth 时压到 maxWidth', () => {
    expect(resolveColumnWidth({ width: 220, maxWidth: 64 })).toBe(64);
  });

  it('没有 maxWidth 时保持原宽度', () => {
    expect(resolveColumnWidth({ width: 220 })).toBe(220);
  });
});

describe('headerRenderRows 列顺序', () => {
  it('没开横向虚拟滚动时，表头按 allLeafColumns 排序（右固定列移到末尾）', () => {
    const name = { prop: 'name', [COLUMN_KEY]: 'name' };
    const status = {
      prop: 'status',
      [COLUMN_KEY]: 'status',
      [FIXED_DIR]: 'right',
    };
    const extra = { prop: 'extra', [COLUMN_KEY]: 'extra' };

    const headerRows = computed(() => [
      [
        {
          col: name,
          [LEAF_COLUMNS]: [name],
          [ALL_RIGHT_FIXED]: false,
        },
        {
          col: status,
          [LEAF_COLUMNS]: [status],
          [ALL_RIGHT_FIXED]: true,
        },
        {
          col: extra,
          [LEAF_COLUMNS]: [extra],
          [ALL_RIGHT_FIXED]: false,
        },
      ],
    ]);

    const allLeafColumns = computed(() => [name, extra, status]);

    const scope = effectScope();

    let rows;

    scope.run(() => {
      rows = useColumnRender({
        isVirtualScrollX: computed(() => false),
        allLeafColumns,
        headerRows,
        viewportLeafColumns: allLeafColumns,
        getLayoutWidth: () => undefined,
      }).headerRenderRows;
    });

    expect(rows.value[0].map((cell) => cell.col.prop)).toEqual([
      'name',
      'extra',
      'status',
    ]);

    scope.stop();
  });

  it('横向虚拟滚动时，右固定列表头跟到叶子列末尾', () => {
    const name = { prop: 'name', [COLUMN_KEY]: 'name' };
    const status = {
      prop: 'status',
      [COLUMN_KEY]: 'status',
      [FIXED_DIR]: 'right',
    };
    const extra = { prop: 'extra', [COLUMN_KEY]: 'extra' };

    const headerRows = computed(() => [
      [
        {
          col: name,
          [LEAF_COLUMNS]: [name],
          [ALL_RIGHT_FIXED]: false,
        },
        {
          col: status,
          [LEAF_COLUMNS]: [status],
          [ALL_RIGHT_FIXED]: true,
        },
        {
          col: extra,
          [LEAF_COLUMNS]: [extra],
          [ALL_RIGHT_FIXED]: false,
        },
      ],
    ]);

    const allLeafColumns = computed(() => [name, extra, status]);

    const scope = effectScope();

    let rows;

    scope.run(() => {
      rows = useColumnRender({
        isVirtualScrollX: computed(() => true),
        allLeafColumns,
        headerRows,
        viewportLeafColumns: allLeafColumns,
        getLayoutWidth: () => undefined,
      }).headerRenderRows;
    });

    expect(rows.value[0].map((cell) => cell.col.prop)).toEqual([
      'name',
      'extra',
      'status',
    ]);

    scope.stop();
  });

  it('headerVirtualScrollX 为 false 时表头保留全列，即使表体横向虚滚', () => {
    const name = { prop: 'name', [COLUMN_KEY]: 'name' };
    const mid = { prop: 'mid', [COLUMN_KEY]: 'mid' };
    const status = { prop: 'status', [COLUMN_KEY]: 'status' };
    const spacer = { [VIRTUAL_SPACER]: true };

    const headerRows = computed(() => [
      [
        { col: name, [LEAF_COLUMNS]: [name], [ALL_RIGHT_FIXED]: false },
        { col: mid, [LEAF_COLUMNS]: [mid], [ALL_RIGHT_FIXED]: false },
        { col: status, [LEAF_COLUMNS]: [status], [ALL_RIGHT_FIXED]: false },
      ],
    ]);

    const allLeafColumns = computed(() => [name, mid, status]);

    const viewportLeafColumns = computed(() => [name, spacer, status]);

    const scope = effectScope();

    let api;

    scope.run(() => {
      api = useColumnRender({
        isVirtualScrollX: computed(() => true),
        isHeaderVirtualScrollX: computed(() => false),
        allLeafColumns,
        headerRows,
        viewportLeafColumns,
        getLayoutWidth: () => undefined,
      });
    });

    expect(api.renderColumns.value.map((c) => c.prop ?? 'spacer')).toEqual([
      'name',
      'spacer',
      'status',
    ]);
    expect(api.headerRenderColumns.value.map((c) => c.prop)).toEqual([
      'name',
      'mid',
      'status',
    ]);
    expect(api.headerSpacerCol.value).toBeNull();
    expect(api.headerRenderRows.value[0].map((cell) => cell.col.prop)).toEqual([
      'name',
      'mid',
      'status',
    ]);

    scope.stop();
  });
});
