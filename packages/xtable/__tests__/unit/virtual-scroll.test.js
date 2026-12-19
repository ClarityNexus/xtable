import { flush } from './helpers/async';
import {
  makeRows,
  baseColumns,
  mountTable,
  autoCleanupDom,
} from './helpers/mount-table';

describe('虚拟滚动（组件级）', () => {
  autoCleanupDom();

  it('updates unmeasured virtual geometry for spreadsheet sizes and theme switching', async () => {
    const wrapper = mountTable({
      data: makeRows(100),
      columns: baseColumns,
      virtualScrollY: true,
      theme: 'spreadsheet',
      estimateRowHeight: 'fixed',
    });
    try {
      await flush();
      const inner = wrapper.find('.clarity-xtable--body-inner').element;
      expect(inner.hasAttribute('aria-hidden')).toBe(false);
      expect(inner.style.height).toBe('2200px');
      await wrapper.setProps({ size: 'small' });
      await flush();
      expect(inner.style.height).toBe('2000px');
      await wrapper.setProps({ size: 'large' });
      await flush();
      expect(inner.style.height).toBe('2400px');
      await wrapper.setProps({ theme: 'default' });
      await flush();
      expect(inner.style.height).toBe('5600px');
      await wrapper.setProps({ editable: 'ALL' });
      await flush();
      expect(inner.style.height).toBe('5600px');
      await wrapper.setProps({ size: 'default' });
      await flush();
      expect(inner.style.height).toBe('4400px');
      await wrapper.setProps({ size: 'small' });
      await flush();
      expect(inner.style.height).toBe('2800px');
    } finally {
      wrapper.unmount();
    }
  });

  it('updates the sticky group across nested boundaries, collapse and disabling groups', async () => {
    const data = Array.from({ length: 60 }, (_, index) => ({
      id: String(index),
      name: `row${index}`,
      dept: index < 30 ? 'alpha' : 'beta',
      city: index % 2 ? 'north' : 'south',
    }));
    const wrapper = mountTable({
      data,
      columns: baseColumns,
      virtualScrollY: true,
      buffer: 0,
      groupBy: ['dept', 'city'],
    });
    try {
      await flush();
      await new Promise((resolve) => setTimeout(resolve, 320));
      const scroller = wrapper.find('.clarity-xtable--body-wrapper');
      Object.defineProperty(scroller.element, 'clientHeight', { value: 90 });
      Object.defineProperty(scroller.element, 'clientWidth', { value: 600 });
      Object.defineProperty(scroller.element, 'scrollHeight', {
        get: () => 3000,
      });
      const scroll = async (index) => {
        scroller.element.scrollTop = index * 44;
        await scroller.trigger('scroll');
        await new Promise((resolve) => setTimeout(resolve, 25));
        await flush();
      };
      await scroll(3);
      expect(wrapper.find('.clarity-xtable--group-sticky').text()).toContain(
        'south',
      );
      await scroll(20);
      expect(wrapper.find('.clarity-xtable--group-sticky').text()).toContain(
        'north',
      );
      await scroll(38);
      expect(wrapper.find('.clarity-xtable--group-sticky').text()).toContain(
        'south',
      );
      await wrapper.setProps({
        groupBy: { keys: ['dept', 'city'], defaultExpandAll: false },
      });
      await scroll(1);
      expect(wrapper.find('.clarity-xtable--group-sticky').exists()).toBe(
        false,
      );
      await wrapper.setProps({ groupBy: null });
      await scroll(20);
      expect(wrapper.find('.clarity-xtable--group-sticky').exists()).toBe(
        false,
      );
      await scroll(0);
      expect(wrapper.find('.clarity-xtable--group-sticky').exists()).toBe(
        false,
      );
    } finally {
      wrapper.unmount();
    }
  });

  it('keeps merge owners and restores virtualization after spans are removed', async () => {
    const wrapper = mountTable({
      data: makeRows(100),
      columns: baseColumns,
      virtualized: true,
      spanMethod: () => [1, 1],
    });
    await flush();
    expect(wrapper.findAll('tbody tr').length).toBeLessThan(100);
    await wrapper.setProps({ spanMethod: null });
    await flush();
    expect(wrapper.findAll('tbody tr').length).toBeLessThan(100);
    await wrapper.setProps({ columns: [{ prop: 'name', rowSpan: 2 }] });
    await flush();
    expect(wrapper.findAll('tbody tr').length).toBeLessThan(100);
    await wrapper.setProps({ columns: [{ prop: 'name', colSpan: 2 }] });
    await flush();
    expect(wrapper.findAll('tbody tr').length).toBeLessThan(100);
    wrapper.unmount();
  });

  it('renders only a row window and restores all rows when virtualization is disabled', async () => {
    const rows = makeRows(100);
    const wrapper = mountTable({
      data: rows,
      columns: baseColumns,
      virtualScrollY: true,
      estimateRowHeight: 'fixed',
    });

    await flush();

    const rendered = wrapper.findAll('tbody tr');
    expect(rendered.length).toBeGreaterThan(0);
    expect(rendered.length).toBeLessThan(rows.length);
    expect(rendered.map((row) => row.attributes('data-v-row-key'))).toEqual(
      rows.slice(0, rendered.length).map((row) => row.id),
    );
    expect(wrapper.vm.getFilteredAndSortedData()).toHaveLength(100);
    await wrapper.setProps({ virtualScrollY: false });
    await flush();
    expect(wrapper.findAll('tbody tr')).toHaveLength(100);

    wrapper.unmount();
  });

  it('windows horizontal columns on first paint instead of mounting every column', async () => {
    const columns = Array.from({ length: 40 }, (_, index) => ({
      prop: 'name',
      key: `c${index}`,
      label: `c${index}`,
      width: 120,
    }));
    const wrapper = mountTable({
      data: makeRows(8),
      columns,
      virtualScrollX: true,
      columnBuffer: 1,
    });

    try {
      const headerCount = wrapper.findAll(
        'th.clarity-xtable--header-cell[data-v-col-key]',
      ).length;
      expect(headerCount).toBeGreaterThan(0);
      expect(headerCount).toBeLessThan(columns.length);
      await flush();
      expect(
        wrapper.findAll('th.clarity-xtable--header-cell[data-v-col-key]').length,
      ).toBeLessThan(columns.length);
    } finally {
      wrapper.unmount();
    }
  });
});
