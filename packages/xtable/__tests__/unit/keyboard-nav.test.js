import { flush } from './helpers/async';
import {
  makeRows,
  baseColumns,
  selColumns,
  mountTable,
  autoCleanupDom,
} from './helpers/mount-table';

function cell(wrapper, row, col) {
  return wrapper.findAll('tbody tr')[row].findAll('td')[col];
}

describe('键盘导航', () => {
  autoCleanupDom();

  it('方向键、Home 和 End 在单元格之间移动焦点', async () => {
    const wrapper = mountTable({
      plugins: [],
      data: makeRows(3),
      columns: baseColumns,
      cellFocus: true,
    });

    await flush();

    await cell(wrapper, 0, 0).trigger('keydown', { key: 'ArrowRight' });
    await flush();

    expect(cell(wrapper, 0, 1).classes()).toContain(
      'clarity-xtable--body-cell-focused',
    );

    await cell(wrapper, 0, 1).trigger('keydown', { key: 'ArrowDown' });
    await flush();

    expect(cell(wrapper, 1, 1).classes()).toContain(
      'clarity-xtable--body-cell-focused',
    );

    await cell(wrapper, 1, 1).trigger('keydown', { key: 'Home' });
    await flush();

    expect(cell(wrapper, 1, 0).classes()).toContain(
      'clarity-xtable--body-cell-focused',
    );

    await cell(wrapper, 1, 0).trigger('keydown', { key: 'End' });
    await flush();

    expect(cell(wrapper, 1, 1).classes()).toContain(
      'clarity-xtable--body-cell-focused',
    );

    wrapper.unmount();
  });

  it('Tab 到行尾后换到下一行行首', async () => {
    const wrapper = mountTable({
      data: makeRows(2),
      columns: baseColumns,
      cellFocus: true,
    });

    await flush();

    await cell(wrapper, 0, 0).trigger('keydown', { key: 'ArrowRight' });
    await cell(wrapper, 0, 1).trigger('keydown', { key: 'Tab' });
    await flush();

    expect(cell(wrapper, 1, 0).classes()).toContain(
      'clarity-xtable--body-cell-focused',
    );

    wrapper.unmount();
  });

  it('非虚拟表格的键盘定位将目标行滚入视口并可返回顶部', async () => {
    const wrapper = mountTable({
      data: makeRows(3),
      columns: baseColumns,
      cellFocus: true,
      virtualized: false,
    });

    await flush();
    const scroller = wrapper.find('.clarity-xtable--body-wrapper').element;
    Object.defineProperty(scroller, 'clientHeight', { value: 100 });
    vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue({ top: 0 });
    vi.spyOn(
      cell(wrapper, 2, 1).element,
      'getBoundingClientRect',
    ).mockReturnValue({
      top: 160,
      bottom: 200,
    });

    await cell(wrapper, 0, 0).trigger('keydown', { key: 'End', ctrlKey: true });
    await flush();
    expect(scroller.scrollTop).toBe(100);

    vi.spyOn(
      cell(wrapper, 0, 0).element,
      'getBoundingClientRect',
    ).mockReturnValue({
      top: -100,
      bottom: -60,
    });
    await cell(wrapper, 2, 1).trigger('keydown', {
      key: 'Home',
      ctrlKey: true,
    });
    await flush();
    expect(scroller.scrollTop).toBe(0);

    wrapper.unmount();
  });

  it('Enter 让当前行进入编辑', async () => {
    const wrapper = mountTable({
      data: makeRows(2),
      columns: baseColumns,
      editable: 'CLICK',
    });

    await flush();

    await cell(wrapper, 0, 0).trigger('keydown', { key: 'Enter' });
    await flush();

    expect(wrapper.findAll('tbody tr')[0].classes()).toContain(
      'clarity-xtable--row-editable',
    );

    wrapper.unmount();
  });

  it('空格勾选当前行', async () => {
    const wrapper = mountTable({
      data: makeRows(2),
      columns: selColumns,
      rowSelection: true,
    });

    await flush();

    const nameCell = wrapper
      .findAll('tbody tr')[0]
      .findAll('td')
      .find((td) => td.attributes('data-v-col-key') === 'name');

    await nameCell.trigger('keydown', { key: ' ' });
    await flush();

    const selected = wrapper.emitted('selection-change');

    expect(selected?.at(-1)?.[0]).toEqual([
      expect.objectContaining({ id: 'r0' }),
    ]);

    wrapper.unmount();
  });

  it('keyboard 为 false 时方向键不移动焦点', async () => {
    const wrapper = mountTable({
      data: makeRows(2),
      columns: baseColumns,
      keyboard: false,
      cellFocus: true,
    });

    await flush();

    expect(cell(wrapper, 0, 0).attributes('tabindex')).toBeUndefined();
    const activeElement = document.activeElement;

    await cell(wrapper, 0, 0).trigger('keydown', { key: 'ArrowRight' });
    await flush();

    expect(wrapper.find('.clarity-xtable--body-cell-focused').exists()).toBe(
      false,
    );
    expect(document.activeElement).toBe(activeElement);

    wrapper.unmount();
  });
});
