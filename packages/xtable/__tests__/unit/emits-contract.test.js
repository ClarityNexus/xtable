import { describe, expect, it } from 'vitest';
import { clarityTableEmits, TABLE_EMIT_NAMES } from '../../src/emits';

/** 与 types.ts TableEvents 键保持同步的基线名单 */
const TYPE_EVENT_NAMES = [
  'plugin-error',
  'data-change',
  'filter-change',
  'sort-change',
  'update:sorter',
  'update:filters',
  'page-change',
  'size-change',
  'update:page',
  'update:pageSize',
  'infinite-load',
  'select',
  'select-all',
  'selection-change',
  'current-change',
  'update:checkedRowKeys',
  'values-change',
  'range-change',
  'edit-history-change',
  'expand-change',
  'update:expandedRowKeys',
  'group-expand-change',
  'update:expandedGroupKeys',
  'cell-click',
  'cell-dblclick',
  'cell-contextmenu',
  'cell-mouse-enter',
  'cell-mouse-leave',
  'row-click',
  'row-dblclick',
  'row-contextmenu',
  'update:hoverKey',
  'header-click',
  'header-contextmenu',
  'menu-select',
  'header-dragend',
  'row-drag-sort',
  'column-drag-sort',
  'unstable-column-resize',
  'scroll',
  'pivot-cross-filter-change',
  'detail-row-expand',
  'detail-row-collapse',
  'detail-row-error',
  'search',
  'reset',
];

describe('emits contract', () => {
  it('TABLE_EMIT_NAMES 去重且与 clarityTableEmits 字符串元素一致', () => {
    const fromArray = clarityTableEmits.filter(
      (item) => typeof item === 'string',
    );

    expect(TABLE_EMIT_NAMES).toEqual(fromArray);
    expect(new Set(TABLE_EMIT_NAMES).size).toBe(TABLE_EMIT_NAMES.length);
  });

  it('与 TableEvents 基线键集合一致', () => {
    expect([...TABLE_EMIT_NAMES].sort()).toEqual([...TYPE_EVENT_NAMES].sort());
  });
});
