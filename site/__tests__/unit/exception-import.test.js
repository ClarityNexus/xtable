import {
  exceptionRequiredFields,
  mapExceptionColumns,
  normalizeHeader,
  prepareExceptionImport,
} from '../../../packages/manufacturing-scenes/src/exception-import';

const AS_OF = '2026-11-08';

const cleanHeaders = [
  '单据号',
  '物料',
  '状态',
  '需求数量',
  '可用库存',
  '计划数量',
  '实绩数量',
  '交期',
];

/**
 * 生成可复现的伪随机数
 * @param {number} seed - 种子
 * @returns {() => number} 0~1 随机函数
 */
function createRandom(seed) {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;

    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('exception import column mapping', () => {
  it('normalizes full-width, spacing, punctuation and unit brackets', () => {
    expect(normalizeHeader(' 需求 数量（PCS） ')).toBe('需求数量');
    expect(normalizeHeader('Due Date:')).toBe('duedate');
    expect(normalizeHeader(null)).toBe('');
  });

  it('maps a clean table exactly and reports no gaps', () => {
    const result = mapExceptionColumns(cleanHeaders);

    expect(result.mapping).toEqual({
      id: 0,
      material: 1,
      status: 2,
      requiredQty: 3,
      availableQty: 4,
      plannedQty: 5,
      actualQty: 6,
      dueDate: 7,
    });
    expect(result.missing).toEqual([]);
    expect(result.conflicts).toEqual([]);
    expect(result.ambiguous).toEqual([]);
  });

  it('maps real-world synonyms with units, spaces and English headers', () => {
    const result = mapExceptionColumns([
      '序号',
      '工单号',
      '物料编码',
      '工单状态',
      '需求数 (pcs)',
      '现有库存',
      '计划产量',
      '报工数量',
      'Due Date',
    ]);

    expect(result.mapping).toMatchObject({
      id: 1,
      material: 2,
      status: 3,
      requiredQty: 4,
      availableQty: 5,
      plannedQty: 6,
      actualQty: 7,
      dueDate: 8,
    });
    expect(result.unmatched).toEqual([0]);
    expect(result.missing).toEqual([]);
  });

  it('prefers an exact header over a containment match', () => {
    const result = mapExceptionColumns(['需求日期', '需求数量']);

    expect(result.mapping.dueDate).toBe(0);
    expect(result.mapping.requiredQty).toBe(1);
  });

  it('refuses to guess when a header matches two fields equally', () => {
    const result = mapExceptionColumns(['单据号', '库存交期', '需求数量']);

    expect(result.ambiguous).toEqual([
      expect.objectContaining({
        index: 1,
        fields: ['availableQty', 'dueDate'],
      }),
    ]);
    expect(result.mapping.dueDate).toBeUndefined();
  });

  it('reports conflicting duplicate columns instead of choosing one', () => {
    const result = mapExceptionColumns([...cleanHeaders, '交期']);

    expect(result.conflicts).toEqual([{ field: 'dueDate', indexes: [7, 8] }]);
    expect(result.mapping.dueDate).toBeUndefined();
  });

  it('lets a user override resolve missing and ambiguous fields', () => {
    const headers = [
      '单据号',
      '库存交期',
      '需求数量',
      '库存',
      '计划数量',
      '实绩数量',
      '状态',
    ];
    const first = mapExceptionColumns(headers);

    expect(first.missing).toEqual(['dueDate']);
    expect(first.ambiguous).toHaveLength(1);

    const fixed = mapExceptionColumns(headers, { dueDate: 1 });

    expect(fixed.missing).toEqual([]);
    expect(fixed.ambiguous).toEqual([]);
  });

  it('keeps required fields aligned with the scene evaluator', () => {
    expect(exceptionRequiredFields).toEqual([
      'id',
      'status',
      'requiredQty',
      'availableQty',
      'plannedQty',
      'actualQty',
      'dueDate',
    ]);
  });
});

describe('exception import value normalization', () => {
  /**
   * 构造单行表
   * @param {Array<unknown>} row - 与 cleanHeaders 对应的单元格
   * @returns {object} 表格
   */
  const table = (...rows) => ({ headers: cleanHeaders, rows });

  it('imports a clean row identically to the scene calculation', () => {
    const result = prepareExceptionImport(
      table(['MO-1', '电机', '已下达', 120, 80, 120, 60, '2026-11-06']),
      AS_OF,
    );

    expect(result.rows).toEqual([
      expect.objectContaining({
        id: 'MO-1',
        shortageQty: 40,
        overdueDays: 2,
        overPlanQty: 0,
        sourceRow: 2,
      }),
    ]);
    expect(result.issues).toEqual([]);
    expect(result.summary).toEqual({
      total: 1,
      accepted: 1,
      rejected: 0,
      skipped: 0,
    });
  });

  it('normalizes thousand separators, full-width digits and trailing units with warnings', () => {
    const result = prepareExceptionImport(
      table([
        'MO-2',
        '壳体',
        '生产中',
        '1,200',
        '８０ 件',
        '1200',
        '',
        '2026/11/6',
      ]),
      AS_OF,
    );

    expect(result.rows[0]).toMatchObject({
      requiredQty: 1200,
      availableQty: 80,
      actualQty: 0,
      status: '已下达',
      dueDate: '2026-11-06',
      shortageQty: 1120,
    });
    expect(result.issues.map((i) => [i.field, i.code, i.severity])).toEqual([
      ['availableQty', 'unit-stripped', 'warning'],
      ['actualQty', 'empty-as-zero', 'warning'],
    ]);
  });

  it.each([
    ['2026-11-06', '2026-11-06'],
    ['2026/1/5', '2026-01-05'],
    ['2026.11.06', '2026-11-06'],
    ['2026年11月6日', '2026-11-06'],
    ['20261106', '2026-11-06'],
    ['2026-11-06 00:00:00', '2026-11-06'],
    [46332, '2026-11-06'],
    ['46332', '2026-11-06'],
    ['46332.75', '2026-11-06'],
  ])('parses date %s', (raw, expected) => {
    const result = prepareExceptionImport(
      table(['MO-3', 'x', '已下达', 1, 1, 1, 1, raw]),
      AS_OF,
    );

    expect(result.rows[0].dueDate).toBe(expected);
  });

  it('parses Date objects by local calendar day', () => {
    const result = prepareExceptionImport(
      table(['MO-3', 'x', '已下达', 1, 1, 1, 1, new Date(2026, 10, 6, 15, 30)]),
      AS_OF,
    );

    expect(result.rows[0].dueDate).toBe('2026-11-06');
  });

  it('rejects ambiguous day-month order but infers when one side exceeds 12', () => {
    const result = prepareExceptionImport(
      table(
        ['MO-4', 'x', '已下达', 1, 1, 1, 1, '03/04/2026'],
        ['MO-5', 'x', '已下达', 1, 1, 1, 1, '25/04/2026'],
      ),
      AS_OF,
    );

    expect(result.rejected).toEqual([
      { sourceRow: 2, reasons: ['ambiguous-date'] },
    ]);
    expect(result.rows[0]).toMatchObject({ id: 'MO-5', dueDate: '2026-04-25' });
    expect(result.issues.map((i) => i.code)).toEqual([
      'ambiguous-date',
      'date-inferred',
    ]);
  });

  it('rejects impossible dates, bad numbers, negatives and unknown statuses with reasons', () => {
    const result = prepareExceptionImport(
      table(
        ['A', 'x', '已下达', 1, 1, 1, 1, '2026-02-30'],
        ['B', 'x', '已下达', 'abc', 1, 1, 1, '2026-11-06'],
        ['C', 'x', '已下达', -5, 1, 1, 1, '2026-11-06'],
        ['D', 'x', '挂起', 1, 1, 1, 1, '2026-11-06'],
        ['E', 'x', '已下达', '', 1, 1, 1, '2026-11-06'],
      ),
      AS_OF,
    );

    expect(result.rows).toEqual([]);
    expect(result.rejected).toEqual([
      { sourceRow: 2, reasons: ['invalid-date'] },
      { sourceRow: 3, reasons: ['invalid-number'] },
      { sourceRow: 4, reasons: ['negative-quantity'] },
      { sourceRow: 5, reasons: ['unknown-status'] },
      { sourceRow: 6, reasons: ['missing-required'] },
    ]);
  });

  it('keeps the first duplicate id and rejects later ones', () => {
    const result = prepareExceptionImport(
      table(
        ['MO-9', 'x', '已下达', 1, 1, 1, 1, '2026-11-06'],
        ['MO-9', 'x', '已下达', 2, 2, 2, 2, '2026-11-06'],
      ),
      AS_OF,
    );

    expect(result.rows.map((r) => r.requiredQty)).toEqual([1]);
    expect(result.rejected).toEqual([
      { sourceRow: 3, reasons: ['duplicate-id'] },
    ]);
  });

  it('skips fully blank rows and placeholder-only rows without reporting errors', () => {
    const result = prepareExceptionImport(
      table(
        ['', null, undefined, '', '-', 'N/A', '', ''],
        ['MO-10', 'x', '已完成', 1, 1, 1, 1, '2026-11-06'],
      ),
      AS_OF,
    );

    expect(result.summary).toEqual({
      total: 2,
      accepted: 1,
      rejected: 0,
      skipped: 1,
    });
  });

  it('blocks when required columns are missing and reports which', () => {
    const result = prepareExceptionImport(
      { headers: ['单据号', '物料', '状态'], rows: [['MO-1', 'x', '已下达']] },
      AS_OF,
    );

    expect(result.blocked).toBe(true);
    expect(result.columns.missing).toEqual([
      'requiredQty',
      'availableQty',
      'plannedQty',
      'actualQty',
      'dueDate',
    ]);
    expect(result.rows).toEqual([]);
  });

  it('can treat blank stock as missing when configured', () => {
    const result = prepareExceptionImport(
      table(['MO-1', 'x', '已下达', 10, '', 10, 0, '2026-11-06']),
      AS_OF,
      { emptyAsZero: [] },
    );

    expect(result.rejected).toEqual([
      { sourceRow: 2, reasons: ['missing-required'] },
    ]);
  });

  it('rejects oversized numeric and date text instead of scanning it', () => {
    const long = '9'.repeat(5000);
    const result = prepareExceptionImport(
      table(['MO-1', 'x', '已下达', long, 1, 1, 1, long]),
      AS_OF,
    );

    expect(result.rejected).toEqual([
      { sourceRow: 2, reasons: ['invalid-number', 'invalid-date'] },
    ]);
  });

  it('does not mutate the source table', () => {
    const source = table([
      'MO-1',
      'x',
      '生产中',
      '1,000',
      '',
      10,
      0,
      '2026/11/6',
    ]);
    const snapshot = JSON.stringify(source);

    prepareExceptionImport(source, AS_OF);

    expect(JSON.stringify(source)).toBe(snapshot);
  });
});

describe('exception import dirty data set', () => {
  /**
   * 生成带长尾分布与脏值的大表，期望值由干净副本独立计算
   * @param {number} count - 行数
   * @param {number} seed - 随机种子
   * @returns {{table: object, expected: Array<object>, dirtyCount: number}} 脏表、干净期望与坏行数
   */
  function createDirtyTable(count, seed) {
    const random = createRandom(seed);
    const rows = [];
    const expected = [];
    let dirtyCount = 0;

    for (let i = 0; i < count; i += 1) {
      const required = Math.floor(random() ** 3 * 5000) + 1;
      const available = Math.floor(random() * required * 1.4);
      const planned = required;
      const actual = Math.floor(random() * planned * 1.2);
      const day = 1 + Math.floor(random() * 28);
      const due = `2026-10-${String(day).padStart(2, '0')}`;
      const status = ['待审核', '已下达', '已完成'][Math.floor(random() * 3)];
      const kind = random();
      const row = [
        `MO-${i}`,
        `M${Math.floor(random() ** 4 * 300)}`,
        status,
        required,
        available,
        planned,
        actual,
        due,
      ];

      if (kind < 0.1) {
        row[3] = String(required).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        row[7] = due.replaceAll('-', '/');
      } else if (kind < 0.2) {
        row[4] = `${available}件`;
        row[2] = { 待审核: '草稿', 已下达: '生产中', 已完成: '关闭' }[status];
      } else if (kind < 0.25) {
        row[7] = '2026-02-30';
        dirtyCount += 1;
        rows.push(row);
        continue;
      } else if (kind < 0.3) {
        row[3] = '待定';
        dirtyCount += 1;
        rows.push(row);
        continue;
      }

      rows.push(row);
      expected.push({
        id: row[0],
        requiredQty: required,
        availableQty: available,
        due,
        status,
      });
    }

    return { table: { headers: cleanHeaders, rows }, expected, dirtyCount };
  }

  it('accepts every recoverable row, isolates unrecoverable ones and keeps results consistent', () => {
    const { table, expected, dirtyCount } = createDirtyTable(20000, 20261221);
    const result = prepareExceptionImport(table, AS_OF);

    expect(result.summary.rejected).toBe(dirtyCount);
    expect(result.summary.accepted).toBe(expected.length);
    expect(result.rows.map((r) => r.id)).toEqual(expected.map((e) => e.id));

    for (let i = 0; i < expected.length; i += 997) {
      const want = expected[i];
      const got = result.rows[i];

      expect(got.requiredQty).toBe(want.requiredQty);
      expect(got.availableQty).toBe(want.availableQty);
      expect(got.dueDate).toBe(want.due);
      expect(got.status).toBe(want.status);
      expect(got.shortageQty).toBe(
        Math.max(want.requiredQty - want.availableQty, 0),
      );
    }
  });

  it('is deterministic for the same seed', () => {
    const a = prepareExceptionImport(createDirtyTable(500, 7).table, AS_OF);
    const b = prepareExceptionImport(createDirtyTable(500, 7).table, AS_OF);

    expect(a).toEqual(b);
  });
});
