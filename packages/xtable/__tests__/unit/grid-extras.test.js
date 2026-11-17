import { contentWidth, fitWidths } from '../../src/utils/column-autosize';
import {
  freezeThrough,
  unfreezeLeft,
  insertBeside,
  removeColumn,
  leafCount,
} from '../../src/utils/column-tree';

describe('列宽自适应', () => {
  it('uses the widest measured text plus rounded padding within min/max bounds', () => {
    const measure = vi.fn((text) => text.length * 20.25);
    const limits = { min: 80, max: 120, pad: 10, font: '14px serif', measure };
    expect(contentWidth(['a', 'abcde'], limits)).toBe(112);
    expect(measure).toHaveBeenCalledWith('abcde', '14px serif');
    expect(contentWidth(['a'], limits)).toBe(80);
    expect(contentWidth(['abcdef'], limits)).toBe(120);
    expect(contentWidth([], limits)).toBe(80);
  });

  it('把剩余宽度分给可伸缩列，锁定列不动', () => {
    const next = fitWidths([40, 80, 80], 300, {
      min: [40, 60, 60],
      max: [40, 400, 400],
      flex: [false, true, true],
    });

    expect(next[0]).toBe(40);
    expect(next[1] + next[2] + next[0]).toBe(300);
  });

  it('redistributes space when multiple columns reach their maximum', () => {
    expect(
      fitWidths([80, 80, 80], 600, {
        min: [80, 80, 80],
        max: [400, 100, 100],
        flex: [true, true, true],
      }),
    ).toEqual([400, 100, 100]);
  });

  it('uses flex weights and redistributes around minimum bounds', () => {
    expect(
      fitWidths([80, 80, 80], 450, {
        min: [200, 80, 80],
        max: [Infinity, Infinity, Infinity],
        flex: [true, true, true],
        weights: [1, 1, 2],
      }),
    ).toEqual([200, 83, 167]);
  });

  it('preserves constraints when available width cannot be filled', () => {
    const bounds = { min: [100, 100], max: [150, 150], flex: [true, true] };

    expect(fitWidths([100, 100], 120, bounds)).toEqual([100, 100]);
    expect(fitWidths([100, 100], 400, bounds)).toEqual([150, 150]);
  });

  it('handles simultaneous minimum and maximum bounds', () => {
    expect(
      fitWidths([80, 80, 80], 450, {
        min: [250, 80, 80],
        max: [Infinity, 90, Infinity],
        flex: [true, true, true],
        weights: [1, 1, 1],
      }),
    ).toEqual([250, 90, 110]);
  });
});

describe('列结构', () => {
  const columns = [
    { prop: 'name', label: '名称' },
    { prop: 'qty', label: '数量' },
    { prop: 'note', label: '备注', fixed: 'right' },
  ];

  it('冻结到某一列，其右侧取消左冻结，右冻结保留', () => {
    const next = freezeThrough(columns, 'qty');

    expect(next.map((col) => col.fixed)).toEqual(['left', 'left', 'right']);
  });

  it('取消左冻结', () => {
    const next = unfreezeLeft(freezeThrough(columns, 'name'));

    expect(next.map((col) => col.fixed)).toEqual([false, false, 'right']);
  });

  it('在列旁插入并删除，最后一列不通过 leafCount 误判', () => {
    const inserted = insertBeside(columns, 'qty', 'after', {
      prop: 'extra',
      label: '新列',
    });

    expect(inserted.map((col) => col.prop)).toEqual([
      'name',
      'qty',
      'extra',
      'note',
    ]);
    expect(leafCount(removeColumn(inserted, 'extra'))).toBe(3);
  });
});
