import { mountTable, autoCleanupDom } from './helpers/mount-table';
import { flush, drainTimers } from './helpers/async';
import { toHeaderRowScope, toHeaderCellScope } from '../../src/utils/header';
import { resolveTooltipFormatterContent } from '../../src/utils/cell';
import { setRowLevel } from '@claritynexus/shared';
import { toLazyTreeNode } from '../../src/utils/tree';
import { getRowId, effectiveDataIndex } from '../../src/utils/row';

describe('回调参数对齐', () => {
  autoCleanupDom();

  describe('utils', () => {
    it('effectiveDataIndex 虚滚优先 dataIndex', () => {
      expect(effectiveDataIndex(0, 42)).toBe(42);
      expect(effectiveDataIndex(3, undefined)).toBe(3);
      expect(effectiveDataIndex(3, null)).toBe(3);
    });

    it('headerRow 作用域仅含 rowIndex', () => {
      expect(toHeaderRowScope(2)).toEqual({ rowIndex: 2 });
    });

    it('headerCell.row 为列配置数组而非描述符', () => {
      const colA = { prop: 'a' };
      const colB = { prop: 'b' };
      const scope = toHeaderCellScope({
        cells: [
          { col: colA, rowspan: 1, colspan: 1, level: 0 },
          { col: colB, rowspan: 1, colspan: 1, level: 0 },
        ],
        column: colB,
        rowIndex: 0,
        columnIndex: 1,
      });

      expect(scope.row).toEqual([colA, colB]);
      expect(scope.column).toBe(colB);
      expect(scope.rowIndex).toBe(0);
      expect(scope.columnIndex).toBe(1);
    });

    it('tooltipFormatter 列级优先并传入 {row,column,cellValue}', () => {
      const row = { id: 1, name: 'n' };
      const column = { prop: 'name' };
      const calls = [];

      const root = (scope) => {
        calls.push(['root', scope]);

        return 'root';
      };

      const colFn = (scope) => {
        calls.push(['col', scope]);

        return `col:${scope.cellValue}`;
      };

      expect(
        resolveTooltipFormatterContent({
          columnFormatter: colFn,
          tableFormatter: root,
          row,
          column,
          cellValue: 'n',
        }),
      ).toBe('col:n');

      expect(calls).toEqual([['col', { row, column, cellValue: 'n' }]]);
    });

    it('未配置 rowKey 时生成内部标识且不读取 undefined 路径', () => {
      const row = { name: 'x' };

      const id = getRowId(row, undefined);

      expect(id).toBeTruthy();
      expect(row.$v_id).toBeUndefined();
      expect(getRowId(row, undefined)).toBe(id);
    });

    it('toLazyTreeNode 暴露 expanded/loading/level', () => {
      const row = {};

      setRowLevel(row, 2);
      expect(
        toLazyTreeNode({
          row,
          expanded: true,
          loading: true,
          indent: 16,
        }),
      ).toEqual({
        expanded: true,
        loading: true,
        level: 2,
        indent: 16,
      });
    });
  });

  describe('组件调用点', () => {
    it('动态单元格样式与类名回调收到完整行列作用域并可撤销', async () => {
      const data = [
        { id: 1, name: 'a' },
        { id: 2, name: 'b' },
      ];
      const cellStyle = vi.fn(({ column }) =>
        column.prop === 'name' ? { color: 'red' } : null,
      );
      const cellClassName = vi.fn(({ row, column }) =>
        column.prop === 'name' ? `cell-${row.id}` : '',
      );
      const wrapper = mountTable({
        data,
        columns: [
          { prop: 'id', label: 'ID' },
          { prop: 'name', label: 'Name' },
        ],
      });

      try {
        await flush();
        await wrapper.setProps({ cellStyle, cellClassName });
        await flush();

        for (const callback of [cellStyle, cellClassName]) {
          for (const [rowIndex, row] of data.entries()) {
            for (const [columnIndex, prop] of ['id', 'name'].entries()) {
              expect(callback).toHaveBeenCalledWith({
                row,
                column: expect.objectContaining({ prop }),
                rowIndex,
                columnIndex,
              });
            }
          }
        }
        const cells = wrapper.findAll('td[data-v-col-key="name"]');
        expect(cells).toHaveLength(2);
        cells.forEach((cell, index) => {
          expect(cell.classes()).toContain(`cell-${index + 1}`);
          expect(cell.element.style.color).toBe('red');
        });

        cellStyle.mockClear();
        cellClassName.mockClear();
        await wrapper.setProps({ cellStyle: null, cellClassName: '' });
        await flush();
        expect(cellStyle).not.toHaveBeenCalled();
        expect(cellClassName).not.toHaveBeenCalled();
        wrapper.findAll('td[data-v-col-key="name"]').forEach((cell) => {
          expect(cell.classes().some((name) => /^cell-/.test(name))).toBe(
            false,
          );
          expect(cell.element.style.color).toBe('');
        });
      } finally {
        wrapper.unmount();
      }
    });

    it('headerRowClassName 函数只依赖 rowIndex', async () => {
      const seen = [];

      const wrapper = mountTable({
        data: [{ id: 1, name: 'a' }],
        columns: [{ prop: 'name', label: 'Name' }],
        headerRowClassName: (scope) => {
          seen.push(scope);

          return scope.rowIndex === 0 ? 'hr0' : '';
        },
      });

      await flush();

      expect(seen[0]).toEqual({ rowIndex: 0 });
      expect(wrapper.find('thead tr').classes()).toContain('hr0');
      wrapper.unmount();
    });

    it('headerCellClassName.row 为列配置列表', async () => {
      const seen = [];

      const cols = [
        { prop: 'id', label: 'ID' },
        { prop: 'name', label: 'Name' },
      ];

      const wrapper = mountTable({
        data: [{ id: 1, name: 'a' }],
        columns: cols,
        headerCellClassName: (scope) => {
          seen.push(scope);

          return '';
        },
      });

      await flush();

      expect(seen.length).toBeGreaterThan(0);
      expect(seen[0].row.map((c) => c.prop)).toEqual(['id', 'name']);
      expect(seen[0].column.prop).toBeDefined();
      expect(seen[0]).toMatchObject({
        rowIndex: 0,
        columnIndex: expect.any(Number),
      });
      wrapper.unmount();
    });

    it('rowExpandable 优先于 expandable', async () => {
      const wrapper = mountTable({
        data: [
          { id: 'a', name: 'A' },
          { id: 'b', name: 'B' },
        ],
        columns: [
          { type: 'expand', render: ({ row }) => row.name },
          { prop: 'name' },
        ],
        expandable: () => true,
        rowExpandable: (row) => row.id === 'a',
      });

      await flush();

      const icons = wrapper.findAll('.clarity-xtable--expand-icon');

      expect(icons.length).toBe(1);
      wrapper.unmount();
    });

    it('load(row, treeNode, resolve) 由 resolve 安装子行', async () => {
      const treeNodes = [];

      const data = [{ id: 'p', name: 'parent', hasChildren: true }];

      const wrapper = mountTable({
        data,
        rowKey: 'id',
        lazy: true,
        treeProps: { children: 'children', hasChildren: 'hasChildren' },
        columns: [{ prop: 'name' }],
        load: (_row, treeNode, resolve) => {
          treeNodes.push(treeNode);
          resolve([{ id: 'c1', name: 'child' }]);
        },
      });

      await flush();

      const icon = wrapper.find('.clarity-xtable--expand-icon');

      expect(icon.exists()).toBe(true);
      await icon.trigger('click');
      await flush();

      expect(treeNodes[0]).toMatchObject({
        loading: true,
        level: expect.any(Number),
      });
      expect(data[0].children).toEqual([
        expect.objectContaining({ id: 'c1', name: 'child' }),
      ]);
      wrapper.unmount();
    });

    it('load Promise 无兑现值时保留已写入的 children（兼容旧写法）', async () => {
      const data = [{ id: 'p', name: 'parent', hasChildren: true }];

      const wrapper = mountTable({
        data,
        rowKey: 'id',
        lazy: true,
        treeProps: { children: 'children', hasChildren: 'hasChildren' },
        columns: [{ prop: 'name' }],
        load: (row) =>
          new Promise((resolve) => {
            setTimeout(() => {
              row.children = [{ id: 'legacy', name: 'legacy-child' }];
              resolve();
            }, 0);
          }),
      });

      await flush();
      await wrapper.find('.clarity-xtable--expand-icon').trigger('click');
      await drainTimers();
      await flush();

      expect(data[0].children).toEqual([
        expect.objectContaining({ id: 'legacy', name: 'legacy-child' }),
      ]);
      wrapper.unmount();
    });
  });
});
