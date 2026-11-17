import { flush } from './helpers/async';
import {
  makeRows,
  baseColumns,
  mountTable,
  autoCleanupDom,
} from './helpers/mount-table';

describe('功能：appearanceProps', () => {
  autoCleanupDom();

  it('scopes spreadsheet appearance to wrapper and root and updates theme and size', async () => {
    const wrapper = mountTable({
      data: makeRows(2),
      columns: baseColumns,
      theme: 'spreadsheet',
      size: 'small',
      pager: true,
      paginateSinglePage: true,
    });
    try {
      await flush();
      expect(wrapper.attributes('data-clarity-theme')).toBe('spreadsheet');
      expect(wrapper.classes()).toContain('clarity-xtable--wrapper--small');
      const root = wrapper.find('.clarity-xtable');
      expect(root.attributes('data-clarity-theme')).toBe('spreadsheet');
      expect(root.attributes('data-clarity-size')).toBeUndefined();
      expect(root.classes()).toContain('clarity-xtable--small');
      expect(wrapper.find('.clarity-pager').exists()).toBe(true);
      expect(
        wrapper.find('.clarity-pager').attributes('data-clarity-theme'),
      ).toBe('spreadsheet');
      expect(wrapper.find('.clarity-pager').classes()).toContain(
        'clarity-pager--small',
      );
      await wrapper.setProps({ theme: 'default', size: 'large' });
      expect(wrapper.attributes('data-clarity-theme')).toBe('default');
      expect(wrapper.classes()).toContain('clarity-xtable--wrapper--large');
      expect(root.attributes('data-clarity-theme')).toBe('default');
      expect(
        wrapper.find('.clarity-pager').attributes('data-clarity-theme'),
      ).toBe('default');
      expect(root.classes()).toContain('clarity-xtable--large');
      expect(root.classes()).not.toContain('clarity-xtable--small');
      expect(wrapper.find('.clarity-pager').classes()).toContain(
        'clarity-pager--large',
      );
      await wrapper.setProps({ theme: 'spreadsheet', size: 'default' });
      expect(wrapper.attributes('data-clarity-theme')).toBe('spreadsheet');
      expect(wrapper.classes()).not.toContain('clarity-xtable--wrapper--large');
      expect(root.attributes('data-clarity-theme')).toBe('spreadsheet');
      expect(root.classes()).not.toContain('clarity-xtable--large');
      expect(wrapper.find('.clarity-pager').classes()).not.toContain(
        'clarity-pager--large',
      );
    } finally {
      wrapper.unmount();
    }
  });

  describe('bordered', () => {
    it('bordered=true 时表格容器有边框 class', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: baseColumns,
        bordered: true,
      });

      await flush();

      expect(wrapper.find('.clarity-xtable--bordered').exists()).toBe(true);

      wrapper.unmount();
    });

    it('bordered=false 时不渲染边框 class', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: baseColumns,
        bordered: false,
      });

      await flush();

      expect(wrapper.find('.clarity-xtable--bordered').exists()).toBe(false);

      wrapper.unmount();
    });
  });

  describe('stripe', () => {
    it('stripe=true 时表格容器有斑马纹 class', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: baseColumns,
        stripe: true,
      });

      await flush();

      expect(wrapper.find('.clarity-xtable--stripe').exists()).toBe(true);

      wrapper.unmount();
    });

    it('stripe=false 时不渲染斑马纹 class', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: baseColumns,
        stripe: false,
      });

      await flush();

      expect(wrapper.find('.clarity-xtable--stripe').exists()).toBe(false);

      wrapper.unmount();
    });
  });

  describe('rowClassName', () => {
    it('支持字符串形式为所有行添加 class', async () => {
      const wrapper = mountTable({
        data: makeRows(3),
        columns: baseColumns,
        rowClassName: 'custom-row-class',
      });

      await flush();

      const rows = wrapper.findAll('tbody tr');

      expect(rows).toHaveLength(3);
      expect(rows[0].classes()).toContain('custom-row-class');
      expect(rows[1].classes()).toContain('custom-row-class');
      expect(rows[2].classes()).toContain('custom-row-class');

      wrapper.unmount();
    });

    it('支持函数形式 ({ row, rowIndex }) => string', async () => {
      const wrapper = mountTable({
        data: makeRows(3),
        columns: baseColumns,
        rowClassName: ({ rowIndex }) => (rowIndex === 1 ? 'middle-row' : ''),
      });

      await flush();

      const rows = wrapper.findAll('tbody tr');

      expect(rows[0].classes()).not.toContain('middle-row');
      expect(rows[1].classes()).toContain('middle-row');
      expect(rows[2].classes()).not.toContain('middle-row');

      wrapper.unmount();
    });
  });

  describe('rowStyle', () => {
    it('支持对象形式为所有行设置 style', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: baseColumns,
        rowStyle: { backgroundColor: '#f0f0f0' },
      });

      await flush();

      const tr = wrapper.findAll('tbody tr')[0];

      expect(tr.attributes('style')).toContain('background-color');

      wrapper.unmount();
    });

    it('支持函数形式 ({ row, rowIndex }) => object', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: baseColumns,
        rowStyle: ({ rowIndex }) =>
          rowIndex === 0 ? { backgroundColor: 'red' } : null,
      });

      await flush();

      const rows = wrapper.findAll('tbody tr');

      expect(rows[0].attributes('style')).toContain('red');
      expect(rows[1].attributes('style') || '').not.toContain('red');

      wrapper.unmount();
    });
  });

  describe('cellClassName', () => {
    it('支持字符串形式为所有单元格添加 class', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: baseColumns,
        cellClassName: 'custom-cell',
      });

      await flush();

      const td = wrapper.findAll('tbody tr')[0].findAll('td')[0];

      expect(td.classes()).toContain('custom-cell');

      wrapper.unmount();
    });

    it('支持函数形式 ({ row, column, rowIndex, columnIndex }) => string', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: baseColumns,
        cellClassName: ({ columnIndex }) =>
          columnIndex === 0 ? 'first-col' : '',
      });

      await flush();

      const tds = wrapper.findAll('tbody tr')[0].findAll('td');

      expect(tds[0].classes()).toContain('first-col');
      expect(tds[1].classes()).not.toContain('first-col');

      wrapper.unmount();
    });
  });

  describe('cellStyle', () => {
    it('支持对象形式为所有单元格设置 style', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: baseColumns,
        cellStyle: { color: 'blue' },
      });

      await flush();

      const td = wrapper.findAll('tbody tr')[0].findAll('td')[0];

      expect(td.attributes('style')).toContain('blue');

      wrapper.unmount();
    });

    it('支持函数形式 ({ row, column, rowIndex, columnIndex }) => object', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: baseColumns,
        cellStyle: ({ columnIndex }) =>
          columnIndex === 1 ? { fontWeight: 'bold' } : null,
      });

      await flush();

      const tds = wrapper.findAll('tbody tr')[0].findAll('td');

      expect(tds[0].attributes('style') || '').not.toContain('bold');
      expect(tds[1].attributes('style')).toContain('bold');

      wrapper.unmount();
    });
  });

  describe('headerRowClassName', () => {
    it('支持字符串形式为表头行添加 class', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: baseColumns,
        headerRowClassName: 'header-row-bg',
      });

      await flush();

      const headerRow = wrapper.find('thead tr');

      expect(headerRow.classes()).toContain('header-row-bg');

      wrapper.unmount();
    });

    it('支持函数形式 ({ row, rowIndex }) => string', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: baseColumns,
        headerRowClassName: ({ rowIndex }) =>
          rowIndex === 0 ? 'first-header-row' : '',
      });

      await flush();

      const headerRow = wrapper.find('thead tr');

      expect(headerRow.classes()).toContain('first-header-row');

      wrapper.unmount();
    });
  });

  describe('headerRowStyle', () => {
    it('支持对象形式为表头行设置 style', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: baseColumns,
        headerRowStyle: { backgroundColor: '#e8e8e8' },
      });

      await flush();

      const headerRow = wrapper.find('thead tr');

      expect(headerRow.attributes('style')).toContain('background-color');

      wrapper.unmount();
    });

    it('支持函数形式 ({ row, rowIndex }) => object', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: baseColumns,
        headerRowStyle: ({ rowIndex }) =>
          rowIndex === 0 ? { borderBottom: '2px solid red' } : null,
      });

      await flush();

      const headerRow = wrapper.find('thead tr');

      expect(headerRow.attributes('style')).toContain('red');

      wrapper.unmount();
    });
  });

  describe('headerCellClassName', () => {
    it('支持字符串形式为所有表头单元格添加 class', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: baseColumns,
        headerCellClassName: 'header-cell-highlight',
      });

      await flush();

      const th = wrapper.findAll('thead th')[0];

      expect(th.classes()).toContain('header-cell-highlight');

      wrapper.unmount();
    });

    it('支持函数形式 ({ row, column, rowIndex, columnIndex }) => string', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: baseColumns,
        headerCellClassName: ({ columnIndex }) =>
          columnIndex === 0 ? 'first-th' : '',
      });

      await flush();

      const ths = wrapper.findAll('thead th');

      expect(ths[0].classes()).toContain('first-th');
      expect(ths[1].classes()).not.toContain('first-th');

      wrapper.unmount();
    });
  });

  describe('headerCellStyle', () => {
    it('支持对象形式为所有表头单元格设置 style', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: baseColumns,
        headerCellStyle: { color: 'green' },
      });

      await flush();

      const th = wrapper.findAll('thead th')[0];

      expect(th.attributes('style')).toContain('green');

      wrapper.unmount();
    });

    it('支持函数形式 ({ row, column, rowIndex, columnIndex }) => object', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: baseColumns,
        headerCellStyle: ({ columnIndex }) =>
          columnIndex === 1 ? { textAlign: 'right' } : null,
      });

      await flush();

      const ths = wrapper.findAll('thead th');

      expect(ths[0].attributes('style') || '').not.toContain('right');
      expect(ths[1].attributes('style')).toContain('right');

      wrapper.unmount();
    });
  });
});
