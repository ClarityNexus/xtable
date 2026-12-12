import {
  createDocLineScene,
  createDocLineSubmission,
  isDocLineReadonly,
  validateDocLineField,
} from '../../../packages/manufacturing-scenes/src/doc-line';

function validRows() {
  const rows = createDocLineScene().data;
  rows[0].supplier = 'Supplier A';
  rows[0].quantity = 100;
  return rows;
}

describe('document line workbench', () => {
  it('allows only draft supplier and quantity edits', () => {
    for (const status of ['草稿', '待审核', '已审核', 'unknown']) {
      for (const prop of [
        'supplier',
        'quantity',
        'id',
        'status',
        'material',
        'plannedQty',
      ]) {
        expect(isDocLineReadonly({ status }, { prop })).toBe(
          status !== '草稿' || !['supplier', 'quantity'].includes(prop),
        );
      }
      expect(isDocLineReadonly({ status })).toBe(status !== '草稿');
    }
    expect(isDocLineReadonly(null)).toBe(true);
  });

  it.each(['', ' ', null, undefined, 1])(
    'rejects missing supplier %s',
    (supplier) => {
      expect(validateDocLineField({ supplier }, 'supplier')).toBe(
        '供应商不能为空',
      );
    },
  );

  it.each([0, -1, NaN, Infinity, '10', '', null, undefined])(
    'rejects invalid quantity %s without coercion',
    (quantity) => {
      expect(
        validateDocLineField({ quantity, plannedQty: 100 }, 'quantity'),
      ).toContain('数量必须');
    },
  );

  it.each([0, -1, NaN, Infinity, '100', undefined])(
    'rejects invalid plan %s',
    (plannedQty) => {
      expect(
        validateDocLineField({ quantity: 1, plannedQty }, 'quantity'),
      ).toContain('计划数量必须');
    },
  );

  it('enforces upper bounds and rejects unknown statuses', () => {
    expect(
      validateDocLineField({ quantity: 101, plannedQty: 100 }, 'quantity'),
    ).toBe('数量不能超过计划数量');
    expect(
      validateDocLineField({ quantity: 100, plannedQty: 100 }, 'quantity'),
    ).toBeNull();
    expect(validateDocLineField({ status: 'unknown' }, 'status')).toBe(
      '未知单据状态',
    );
  });

  it('checks the full source, including invalid rows outside the current view', () => {
    const rows = createDocLineScene().data;
    expect(
      createDocLineSubmission(rows.filter((row) => row.status === '待审核')),
    ).toHaveLength(1);
    expect(() => createDocLineSubmission(rows)).toThrow('供应商不能为空');
    rows[0].supplier = 'Supplier A';
    expect(() => createDocLineSubmission(rows)).toThrow('数量不能超过计划数量');
  });

  it.each([null, {}, [], [null], [undefined], [[]], new Array(1)])(
    'rejects malformed sources %s',
    (rows) => expect(() => createDocLineSubmission(rows)).toThrow(),
  );

  it.each([
    { id: '' },
    { id: ' ' },
    { id: 1 },
    { id: 'PO-1001-2' },
    { material: null },
    { status: 'unknown' },
  ])('rejects invalid identity and business fields %s', (patch) => {
    const rows = validRows();
    Object.assign(rows[0], patch);
    expect(() => createDocLineSubmission(rows)).toThrow();
  });

  it('creates independent whitelisted snapshots without changing status or source', () => {
    const rows = validRows();
    rows[0].internal = { secret: true };
    const before = structuredClone(rows);
    const snapshot = createDocLineSubmission(rows);
    expect(rows).toEqual(before);
    expect(snapshot).toHaveLength(4);
    expect(snapshot[0]).not.toHaveProperty('internal');
    snapshot[0].supplier = 'Changed';
    expect(rows[0].supplier).toBe('Supplier A');
    expect(rows[0].status).toBe('草稿');
    expect(JSON.parse(JSON.stringify(createDocLineScene()))).toEqual(
      createDocLineScene(),
    );
  });
});
