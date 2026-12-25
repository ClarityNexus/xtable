// 属性契约测试按领域集中维护

import { clarityTableProps } from '../../src/interface';
import { EDITABLE_TYPE } from '../../src/constants/layout';

describe('clarityTableProps 属性定义', () => {
  describe('appearanceProps', () => {
    it('theme accepts only default and spreadsheet', () => {
      expect(clarityTableProps.theme.default).toBe('default');
      expect(clarityTableProps.theme.validator('default')).toBe(true);
      expect(clarityTableProps.theme.validator('spreadsheet')).toBe(true);
      expect(clarityTableProps.theme.validator('unknown')).toBe(false);
    });
    it('bordered: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.bordered.type).toBe(Boolean);
      expect(clarityTableProps.bordered.default).toBe(false);
    });

    it('stripe: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.stripe.type).toBe(Boolean);
      expect(clarityTableProps.stripe.default).toBe(false);
    });

    it('headerRowClassName: { type: [Function, String], default: "" }', () => {
      expect(clarityTableProps.headerRowClassName.type).toEqual([
        Function,
        String,
      ]);
      expect(clarityTableProps.headerRowClassName.default).toBe('');
    });

    it('headerRowStyle: { type: [Function, Object], default: null }', () => {
      expect(clarityTableProps.headerRowStyle.type).toEqual([Function, Object]);
      expect(clarityTableProps.headerRowStyle.default).toBeNull();
    });

    it('headerCellClassName: { type: [Function, String], default: "" }', () => {
      expect(clarityTableProps.headerCellClassName.type).toEqual([
        Function,
        String,
      ]);
      expect(clarityTableProps.headerCellClassName.default).toBe('');
    });

    it('headerCellStyle: { type: [Function, Object], default: null }', () => {
      expect(clarityTableProps.headerCellStyle.type).toEqual([
        Function,
        Object,
      ]);
      expect(clarityTableProps.headerCellStyle.default).toBeNull();
    });

    it('rowClassName: { type: [Function, String], default: "" }', () => {
      expect(clarityTableProps.rowClassName.type).toEqual([Function, String]);
      expect(clarityTableProps.rowClassName.default).toBe('');
    });

    it('rowStyle: { type: [Function, Object], default: null }', () => {
      expect(clarityTableProps.rowStyle.type).toEqual([Function, Object]);
      expect(clarityTableProps.rowStyle.default).toBeNull();
    });

    it('cellClassName: { type: [Function, String], default: "" }', () => {
      expect(clarityTableProps.cellClassName.type).toEqual([Function, String]);
      expect(clarityTableProps.cellClassName.default).toBe('');
    });

    it('cellStyle: { type: [Function, Object], default: null }', () => {
      expect(clarityTableProps.cellStyle.type).toEqual([Function, Object]);
      expect(clarityTableProps.cellStyle.default).toBeNull();
    });
  });
});

describe('clarityTableProps 属性定义', () => {
  it('is an object', () => {
    expect(typeof clarityTableProps).toBe('object');
    expect(clarityTableProps).not.toBeNull();
  });

  describe('coverage', () => {
    it('plugins defaults to application-level resolution rather than an implicit list', () => {
      expect(clarityTableProps.plugins.type).toBe(Array);
      expect(clarityTableProps.plugins.default).toBeUndefined();
    });

    it.each([
      'columns',
      'data',
      'pageSizes',
      'fields',
      'defaultExpandedRowKeys',
      'defaultCheckedRowKeys',
      'treeProps',
    ])('%s default factories isolate mutable instance state', (name) => {
      const factory = clarityTableProps[name].default;
      const first = factory();
      const second = factory();
      expect(first).toEqual(second);
      expect(first).not.toBe(second);
      if (Array.isArray(first)) first.push('changed');
      else first.changed = true;
      expect(factory()).toEqual(second);
    });

    it('contains exactly 107 properties', () => {
      expect(Object.keys(clarityTableProps)).toHaveLength(107);
    });

    it('declares controlled hoverKey', () => {
      expect(clarityTableProps.hoverKey.type).toEqual([String, Number]);
      expect(clarityTableProps.hoverKey.default).toBeUndefined();
    });

    it('rowResize: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.rowResize.type).toBe(Boolean);
      expect(clarityTableProps.rowResize.default).toBe(false);
    });

    it('every property has a type field', () => {
      for (const [_, def] of Object.entries(clarityTableProps)) {
        expect(def.type).toBeDefined();
      }
    });

    it('every property has a default field (including undefined/null)', () => {
      for (const key of Object.keys(clarityTableProps)) {
        expect(clarityTableProps[key]).toHaveProperty('default');
      }
    });
  });
});

describe('clarityTableProps 属性定义', () => {
  describe('dataProps', () => {
    it('columns: { type: Array, default: () => [] }', () => {
      expect(clarityTableProps.columns.type).toBe(Array);
      expect(clarityTableProps.columns.default()).toEqual([]);
    });

    it('data: { type: Array, default: () => [] }', () => {
      expect(clarityTableProps.data.type).toBe(Array);
      expect(clarityTableProps.data.default()).toEqual([]);
    });

    it('total: { type: Number, default: 0 }', () => {
      expect(clarityTableProps.total.type).toBe(Number);
      expect(clarityTableProps.total.default).toBe(0);
    });

    it('rowKey: { type: [Function, String], default: undefined }', () => {
      expect(clarityTableProps.rowKey.type).toEqual([Function, String]);
      expect(clarityTableProps.rowKey.default).toBeUndefined();
    });

    it('groupBy: { type: [String, Array, Function, Object], default: null }', () => {
      expect(clarityTableProps.groupBy.type).toEqual([
        String,
        Array,
        Function,
        Object,
      ]);
      expect(clarityTableProps.groupBy.default).toBeNull();
    });

    it('expandedGroupKeys: { type: Array, default: undefined }', () => {
      expect(clarityTableProps.expandedGroupKeys.type).toBe(Array);
      expect(clarityTableProps.expandedGroupKeys.default).toBeUndefined();
    });
  });
});

describe('clarityTableProps 属性定义', () => {
  describe('dragProps', () => {
    it('rowDrag: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.rowDrag.type).toBe(Boolean);
      expect(clarityTableProps.rowDrag.default).toBe(false);
    });

    it('columnDrag: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.columnDrag.type).toBe(Boolean);
      expect(clarityTableProps.columnDrag.default).toBe(false);
    });

    it('sortableOptions: { type: Object, default: null }', () => {
      expect(clarityTableProps.sortableOptions.type).toBe(Object);
      expect(clarityTableProps.sortableOptions.default).toBeNull();
    });

    it('renderDragIcon: { type: Function, default: null }', () => {
      expect(clarityTableProps.renderDragIcon.type).toBe(Function);
      expect(clarityTableProps.renderDragIcon.default).toBeNull();
    });
  });
});

describe('clarityTableProps 属性定义', () => {
  describe('editProps', () => {
    it('editable: { type: String, default: undefined, validator: EDITABLE_TYPE }', () => {
      const p = clarityTableProps.editable;

      expect(p.type).toBe(String);
      expect(p.default).toBeUndefined();
      for (const v of EDITABLE_TYPE) {
        expect(p.validator(v)).toBe(true);
      }
      expect(p.validator('INVALID')).toBe(false);
    });

    it('keepSource: { type: Boolean, default: true }', () => {
      expect(clarityTableProps.keepSource.type).toBe(Boolean);
      expect(clarityTableProps.keepSource.default).toBe(true);
    });

    it('readonly: { type: [Boolean, Function], default: false }', () => {
      expect(clarityTableProps.readonly.type).toEqual([Boolean, Function]);
      expect(clarityTableProps.readonly.default).toBe(false);
    });

    it('trim: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.trim.type).toBe(Boolean);
      expect(clarityTableProps.trim.default).toBe(false);
    });
  });
});

describe('clarityTableProps 属性定义', () => {
  describe('expandProps', () => {
    it('expandRowKeys: { type: Array, default: undefined }', () => {
      expect(clarityTableProps.expandRowKeys.type).toBe(Array);
      expect(clarityTableProps.expandRowKeys.default).toBeUndefined();
    });

    it('defaultExpandedRowKeys: { type: Array, default: () => [] }', () => {
      expect(clarityTableProps.defaultExpandedRowKeys.type).toBe(Array);
      expect(clarityTableProps.defaultExpandedRowKeys.default()).toEqual([]);
    });

    it('defaultExpandAll: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.defaultExpandAll.type).toBe(Boolean);
      expect(clarityTableProps.defaultExpandAll.default).toBe(false);
    });

    it('rowExpandable: { type: Function, default: undefined }', () => {
      expect(clarityTableProps.rowExpandable.type).toBe(Function);
      expect(clarityTableProps.rowExpandable.default).toBeUndefined();
    });

    it('expandable: { type: Function, default: null }（表级；与 rowExpandable 并存时后者优先）', () => {
      expect(clarityTableProps.expandable.type).toBe(Function);
      expect(clarityTableProps.expandable.default).toBeNull();
    });

    it('stickyExpanded: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.stickyExpanded.type).toBe(Boolean);
      expect(clarityTableProps.stickyExpanded.default).toBe(false);
    });
  });
});

describe('clarityTableProps 属性定义', () => {
  describe('infiniteScrollProps', () => {
    it('infiniteScroll: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.infiniteScroll.type).toBe(Boolean);
      expect(clarityTableProps.infiniteScroll.default).toBe(false);
    });

    it('infiniteDistance: { type: Number, default: 80 }', () => {
      expect(clarityTableProps.infiniteDistance.type).toBe(Number);
      expect(clarityTableProps.infiniteDistance.default).toBe(80);
    });

    it('infiniteLoadingText: { type: String, default: "" }', () => {
      expect(clarityTableProps.infiniteLoadingText.type).toBe(String);
      expect(clarityTableProps.infiniteLoadingText.default).toBe('');
    });

    it('infiniteDisabled: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.infiniteDisabled.type).toBe(Boolean);
      expect(clarityTableProps.infiniteDisabled.default).toBe(false);
    });
  });
});

describe('clarityTableProps 属性定义', () => {
  describe('layoutProps', () => {
    it('fit 默认关闭', () => {
      expect(clarityTableProps.fit.type).toBe(Boolean);
      expect(clarityTableProps.fit.default).toBe(false);
    });
    it('size: { type: String, default: "default" }', () => {
      const p = clarityTableProps.size;

      expect(p.type).toBe(String);
      expect(p.default).toBe('default');
    });

    it('height: { type: [Number, String], default: undefined }', () => {
      const p = clarityTableProps.height;

      expect(p.type).toEqual([Number, String]);
      expect(p.default).toBeUndefined();
    });

    it('maxHeight: { type: [Number, String], default: undefined }', () => {
      const p = clarityTableProps.maxHeight;

      expect(p.type).toEqual([Number, String]);
      expect(p.default).toBeUndefined();
    });

    it('minHeight: { type: [Number, String], default: undefined }', () => {
      const p = clarityTableProps.minHeight;

      expect(p.type).toEqual([Number, String]);
      expect(p.default).toBeUndefined();
    });

    it('flexHeight: { type: Boolean, default: false }', () => {
      const p = clarityTableProps.flexHeight;

      expect(p.type).toBe(Boolean);
      expect(p.default).toBe(false);
    });

    it('tableLayout: { type: String, default: "fixed", validator: "auto"/"fixed" }', () => {
      const p = clarityTableProps.tableLayout;

      expect(p.type).toBe(String);
      expect(p.default).toBe('fixed');
      expect(p.validator).toBeDefined();
      expect(p.validator('auto')).toBe(true);
      expect(p.validator('fixed')).toBe(true);
      expect(p.validator('invalid')).toBe(false);
      expect(p.validator('')).toBe(false);
      expect(p.validator(null)).toBe(false);
    });

    it('reverseHorizontalScrollbar: { type: Boolean, default: false }', () => {
      const p = clarityTableProps.reverseHorizontalScrollbar;

      expect(p.type).toBe(Boolean);
      expect(p.default).toBe(false);
    });

    it('scrollbarAlwaysOn: { type: Boolean, default: false }', () => {
      const p = clarityTableProps.scrollbarAlwaysOn;

      expect(p.type).toBe(Boolean);
      expect(p.default).toBe(false);
    });

    it('showHeader: { type: Boolean, default: true }', () => {
      const p = clarityTableProps.showHeader;

      expect(p.type).toBe(Boolean);
      expect(p.default).toBe(true);
    });
  });
});

describe('clarityTableProps 属性定义', () => {
  describe('paginationProps', () => {
    it('pager: { type: [Boolean, String], default: true }', () => {
      expect(clarityTableProps.pager.type).toEqual([Boolean, String]);
      expect(clarityTableProps.pager.default).toBe(true);
    });

    it('pageNo: { type: Number, default: 1 }', () => {
      expect(clarityTableProps.pageNo.type).toBe(Number);
      expect(clarityTableProps.pageNo.default).toBe(1);
    });

    it('pageSize: { type: Number, default: 10 }', () => {
      expect(clarityTableProps.pageSize.type).toBe(Number);
      expect(clarityTableProps.pageSize.default).toBe(10);
    });

    it('pageSizes: { type: Array, default: () => [10, 20, 30, 40, 50, 100, 200] }', () => {
      expect(clarityTableProps.pageSizes.type).toBe(Array);
      expect(clarityTableProps.pageSizes.default()).toEqual([
        10, 20, 30, 40, 50, 100, 200,
      ]);
    });

    it('fields: { type: Object, default: () => ({ pageNo: "__page", pageSize: "__pagesize" }) }', () => {
      expect(clarityTableProps.fields.type).toBe(Object);
      expect(clarityTableProps.fields.default()).toEqual({
        pageNo: '__page',
        pageSize: '__pagesize',
      });
    });

    it('paginationBehaviorOnFilter: { type: String, default: "current", validator: "first"/"current" }', () => {
      const p = clarityTableProps.paginationBehaviorOnFilter;

      expect(p.type).toBe(String);
      expect(p.default).toBe('current');
      expect(p.validator('first')).toBe(true);
      expect(p.validator('current')).toBe(true);
      expect(p.validator('invalid')).toBe(false);
    });

    it('paginateSinglePage: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.paginateSinglePage.type).toBe(Boolean);
      expect(clarityTableProps.paginateSinglePage.default).toBe(false);
    });
  });
});

describe('clarityTableProps 属性定义', () => {
  describe('renderProps', () => {
    it('formatter: { type: Function, default: null }', () => {
      expect(clarityTableProps.formatter.type).toBe(Function);
      expect(clarityTableProps.formatter.default).toBeNull();
    });

    it('cellEmptyText: { type: String, default: undefined }', () => {
      expect(clarityTableProps.cellEmptyText.type).toBe(String);
      expect(clarityTableProps.cellEmptyText.default).toBeUndefined();
    });

    it('emptyText: { type: String, default: undefined }', () => {
      expect(clarityTableProps.emptyText.type).toBe(String);
      expect(clarityTableProps.emptyText.default).toBeUndefined();
    });

    it('showOverflowTooltip: { type: Boolean, default: true }', () => {
      expect(clarityTableProps.showOverflowTooltip.type).toBe(Boolean);
      expect(clarityTableProps.showOverflowTooltip.default).toBe(true);
    });

    it('tooltipEffect: { type: String, default: "dark", validator: "dark"/"light" }', () => {
      const p = clarityTableProps.tooltipEffect;

      expect(p.type).toBe(String);
      expect(p.default).toBe('dark');
      expect(p.validator('dark')).toBe(true);
      expect(p.validator('light')).toBe(true);
      expect(p.validator('other')).toBe(false);
    });

    it('tooltipOptions: { type: Object, default: null }', () => {
      expect(clarityTableProps.tooltipOptions.type).toBe(Object);
      expect(clarityTableProps.tooltipOptions.default).toBeNull();
    });

    it('tooltipFormatter: { type: Function, default: undefined }', () => {
      expect(clarityTableProps.tooltipFormatter.type).toBe(Function);
      expect(clarityTableProps.tooltipFormatter.default).toBeUndefined();
    });

    it('renderCell: { type: Function, default: null }', () => {
      expect(clarityTableProps.renderCell.type).toBe(Function);
      expect(clarityTableProps.renderCell.default).toBeNull();
    });

    it('renderExpandIcon: { type: Function, default: null }', () => {
      expect(clarityTableProps.renderExpandIcon.type).toBe(Function);
      expect(clarityTableProps.renderExpandIcon.default).toBeNull();
    });

    it('rowProps: { type: Function, default: null }', () => {
      expect(clarityTableProps.rowProps.type).toBe(Function);
      expect(clarityTableProps.rowProps.default).toBeNull();
    });

    it('cellProps: { type: Function, default: null }', () => {
      expect(clarityTableProps.cellProps.type).toBe(Function);
      expect(clarityTableProps.cellProps.default).toBeNull();
    });

    it('spanMethod: { type: Function, default: null }', () => {
      expect(clarityTableProps.spanMethod.type).toBe(Function);
      expect(clarityTableProps.spanMethod.default).toBeNull();
    });
  });
});

describe('clarityTableProps 属性定义', () => {
  describe('selectionProps', () => {
    it('rowSelection: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.rowSelection.type).toBe(Boolean);
      expect(clarityTableProps.rowSelection.default).toBe(false);
    });

    it('selectable: { type: Function, default: null }', () => {
      expect(clarityTableProps.selectable.type).toBe(Function);
      expect(clarityTableProps.selectable.default).toBeNull();
    });

    it('checkedRowKeys: { type: Array, default: null }', () => {
      expect(clarityTableProps.checkedRowKeys.type).toBe(Array);
      expect(clarityTableProps.checkedRowKeys.default).toBeNull();
    });

    it('defaultCheckedRowKeys: { type: Array, default: () => [] }', () => {
      expect(clarityTableProps.defaultCheckedRowKeys.type).toBe(Array);
      expect(clarityTableProps.defaultCheckedRowKeys.default()).toEqual([]);
    });

    it('selectOnIndeterminate: { type: Boolean, default: true }', () => {
      expect(clarityTableProps.selectOnIndeterminate.type).toBe(Boolean);
      expect(clarityTableProps.selectOnIndeterminate.default).toBe(true);
    });
  });
});

describe('clarityTableProps 属性定义', () => {
  describe('sortFilterProps', () => {
    it('remote: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.remote.type).toBe(Boolean);
      expect(clarityTableProps.remote.default).toBe(false);
    });

    it('filterIconPopoverProps: { type: Object, default: null }', () => {
      expect(clarityTableProps.filterIconPopoverProps.type).toBe(Object);
      expect(clarityTableProps.filterIconPopoverProps.default).toBeNull();
    });

    it('renderFilterIcon: { type: Function, default: null }', () => {
      expect(clarityTableProps.renderFilterIcon.type).toBe(Function);
      expect(clarityTableProps.renderFilterIcon.default).toBeNull();
    });

    it('filterOptionValue: { type: Object, default: null }', () => {
      expect(clarityTableProps.filterOptionValue.type).toBe(Object);
      expect(clarityTableProps.filterOptionValue.default).toBeNull();
    });

    it('filterOptionValues: { type: Object, default: null }', () => {
      expect(clarityTableProps.filterOptionValues.type).toBe(Object);
      expect(clarityTableProps.filterOptionValues.default).toBeNull();
    });

    it('sortOrders: { type: Object, default: null }', () => {
      expect(clarityTableProps.sortOrders.type).toBe(Object);
      expect(clarityTableProps.sortOrders.default).toBeNull();
    });

    it('workerFallback: { type: Function, default: null }', () => {
      expect(clarityTableProps.workerFallback.type).toBe(Function);
      expect(clarityTableProps.workerFallback.default).toBeNull();
    });

    it('workerThreshold: { type: Number, default: 5000 }', () => {
      expect(clarityTableProps.workerThreshold.type).toBe(Number);
      expect(clarityTableProps.workerThreshold.default).toBe(5000);
    });

    it('renderSorterIcon: { type: Function, default: null }', () => {
      expect(clarityTableProps.renderSorterIcon.type).toBe(Function);
      expect(clarityTableProps.renderSorterIcon.default).toBeNull();
    });
  });
});

describe('clarityTableProps 属性定义', () => {
  describe('stateProps', () => {
    it('loading: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.loading.type).toBe(Boolean);
      expect(clarityTableProps.loading.default).toBe(false);
    });

    it('highlightCurrentRow: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.highlightCurrentRow.type).toBe(Boolean);
      expect(clarityTableProps.highlightCurrentRow.default).toBe(false);
    });

    it('currentRowKey: { type: [String, Number], default: undefined }', () => {
      expect(clarityTableProps.currentRowKey.type).toEqual([String, Number]);
      expect(clarityTableProps.currentRowKey.default).toBeUndefined();
    });

    it('keyboard: { type: Boolean, default: true }', () => {
      expect(clarityTableProps.keyboard.type).toBe(Boolean);
      expect(clarityTableProps.keyboard.default).toBe(true);
    });

    it('cellFocus: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.cellFocus.type).toBe(Boolean);
      expect(clarityTableProps.cellFocus.default).toBe(false);
    });

    it('contextMenu: { type: [Boolean, Array, Function], default: true }', () => {
      expect(clarityTableProps.contextMenu.type).toEqual([
        Boolean,
        Array,
        Function,
      ]);
      expect(clarityTableProps.contextMenu.default).toBe(true);
    });
  });
});

describe('clarityTableProps 属性定义', () => {
  describe('summaryProps', () => {
    it('showSummary: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.showSummary.type).toBe(Boolean);
      expect(clarityTableProps.showSummary.default).toBe(false);
    });

    it('sumText: { type: String, default: "Sum" }', () => {
      expect(clarityTableProps.sumText.type).toBe(String);
      expect(clarityTableProps.sumText.default).toBe('Sum');
    });

    it('summaryMethod: { type: Function, default: null }', () => {
      expect(clarityTableProps.summaryMethod.type).toBe(Function);
      expect(clarityTableProps.summaryMethod.default).toBeNull();
    });

    it('summaryPlacement: { type: String, default: "bottom", validator: "top"/"bottom" }', () => {
      const p = clarityTableProps.summaryPlacement;

      expect(p.type).toBe(String);
      expect(p.default).toBe('bottom');
      expect(p.validator('top')).toBe(true);
      expect(p.validator('bottom')).toBe(true);
      expect(p.validator('invalid')).toBe(false);
    });
  });
});

describe('clarityTableProps 属性定义', () => {
  describe('treeProps', () => {
    it('treeProps: { type: Object, default: () => ({ children: "children", hasChildren: "hasChildren", checkStrictly: false }) }', () => {
      expect(clarityTableProps.treeProps.type).toBe(Object);
      expect(clarityTableProps.treeProps.default()).toEqual({
        children: 'children',
        hasChildren: 'hasChildren',
        checkStrictly: false,
      });
    });

    it('indent: { type: Number, default: 16 }', () => {
      expect(clarityTableProps.indent.type).toBe(Number);
      expect(clarityTableProps.indent.default).toBe(16);
    });

    it('treeIndex: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.treeIndex.type).toBe(Boolean);
      expect(clarityTableProps.treeIndex.default).toBe(false);
    });

    it('load: { type: Function, default: null }', () => {
      expect(clarityTableProps.load.type).toBe(Function);
      expect(clarityTableProps.load.default).toBeNull();
    });

    it('allowCheckingNotLoaded: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.allowCheckingNotLoaded.type).toBe(Boolean);
      expect(clarityTableProps.allowCheckingNotLoaded.default).toBe(false);
    });

    it('lazy: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.lazy.type).toBe(Boolean);
      expect(clarityTableProps.lazy.default).toBe(false);
    });
  });
});

describe('clarityTableProps 属性定义', () => {
  describe('virtualScrollProps', () => {
    it('virtualized: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.virtualized.type).toBe(Boolean);
      expect(clarityTableProps.virtualized.default).toBe(false);
    });

    it('virtualScrollX: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.virtualScrollX.type).toBe(Boolean);
      expect(clarityTableProps.virtualScrollX.default).toBe(false);
    });

    it('headerVirtualScrollX: { type: Boolean, default: true }', () => {
      expect(clarityTableProps.headerVirtualScrollX.type).toBe(Boolean);
      expect(clarityTableProps.headerVirtualScrollX.default).toBe(true);
    });

    it('virtualScrollY: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.virtualScrollY.type).toBe(Boolean);
      expect(clarityTableProps.virtualScrollY.default).toBe(false);
    });

    it('buffer: { type: Number, default: 100 }', () => {
      expect(clarityTableProps.buffer.type).toBe(Number);
      expect(clarityTableProps.buffer.default).toBe(100);
    });

    it('columnBuffer: { type: Number, default: 2 }', () => {
      expect(clarityTableProps.columnBuffer.type).toBe(Number);
      expect(clarityTableProps.columnBuffer.default).toBe(2);
    });

    it('updateInterval: { type: Number, default: 0 }', () => {
      expect(clarityTableProps.updateInterval.type).toBe(Number);
      expect(clarityTableProps.updateInterval.default).toBe(0);
    });

    it('throttle: { type: Number, default: 100 }', () => {
      expect(clarityTableProps.throttle.type).toBe(Number);
      expect(clarityTableProps.throttle.default).toBe(100);
    });

    it('estimateRowHeight: { type: String, default: "fixed", validator: "fixed"/"average"/"firstMeasured" }', () => {
      const p = clarityTableProps.estimateRowHeight;

      expect(p.type).toBe(String);
      expect(p.default).toBe('fixed');
      expect(p.validator('fixed')).toBe(true);
      expect(p.validator('average')).toBe(true);
      expect(p.validator('firstMeasured')).toBe(true);
      expect(p.validator('invalid')).toBe(false);
    });

    it('headerHeight: { type: [Number, String], default: undefined }', () => {
      expect(clarityTableProps.headerHeight.type).toEqual([Number, String]);
      expect(clarityTableProps.headerHeight.default).toBeUndefined();
    });
  });
});
