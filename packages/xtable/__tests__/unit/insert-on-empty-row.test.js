import { flush } from './helpers/async';
import { autoCleanupDom, baseColumns, mountTable } from './helpers/mount-table';

autoCleanupDom();

async function openMenuOnTr(tr) {
  await tr.find('td').trigger('contextmenu', { clientX: 24, clientY: 40 });
  await flush();
}

async function clickMenu(label) {
  const group = [
    ...document.querySelectorAll(
      '.clarity-xtable--context-menu-shell:not(.clarity-xtable--context-submenu) button',
    ),
  ].find(
    (button) =>
      button.getAttribute('aria-haspopup') === 'menu' &&
      button.textContent.includes('插入'),
  );

  expect(group).toBeTruthy();
  group.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
  group.click();
  await flush();

  const item = [
    ...document.querySelectorAll('.clarity-xtable--context-submenu button'),
  ].find((button) => button.textContent.includes(label));

  expect(item).toBeTruthy();
  item.click();
  await flush();
}

function bodyRows(wrapper) {
  return wrapper.findAll(
    '.clarity-xtable--body-table tbody tr.clarity-xtable--row[data-v-row-key]',
  );
}

function rowByKey(wrapper, key) {
  return bodyRows(wrapper).find(
    (row) => row.attributes('data-v-row-key') === key,
  );
}

describe('在新插入行上再插入', () => {
  it('对空行下方插入应紧挨该空行', async () => {
    const data = [
      { id: 1, name: 'n1' },
      { id: 2, name: 'n2' },
    ];
    const wrapper = mountTable({ data, columns: baseColumns, rowKey: 'id' });

    await flush();

    await openMenuOnTr(rowByKey(wrapper, '1'));
    await clickMenu('在上方插入行');

    const emptyTr = bodyRows(wrapper).find(
      (row) => row.attributes('data-v-index') === '0',
    );

    await openMenuOnTr(emptyTr);
    await clickMenu('在下方插入行');

    expect(wrapper.vm.getFilteredAndSortedData().map((row) => row.id)).toEqual(
      [undefined, undefined, 1, 2],
    );

    wrapper.unmount();
  });

  it('对空行上方插入应仍在该空行之前', async () => {
    const data = [
      { id: 1, name: 'n1' },
      { id: 2, name: 'n2' },
    ];
    const wrapper = mountTable({ data, columns: baseColumns, rowKey: 'id' });

    await flush();

    await openMenuOnTr(rowByKey(wrapper, '1'));
    await clickMenu('在上方插入行');

    const emptyTr = bodyRows(wrapper).find(
      (row) => row.attributes('data-v-index') === '0',
    );

    await openMenuOnTr(emptyTr);
    await clickMenu('在上方插入行');

    expect(wrapper.vm.getFilteredAndSortedData().map((row) => row.id)).toEqual(
      [undefined, undefined, 1, 2],
    );

    wrapper.unmount();
  });

  it('treeIndex 开启时插入后序号列重排', async () => {
    const columns = [
      { type: 'index', key: 'idx' },
      { prop: 'name', label: '名称', key: 'name' },
    ];
    const data = [
      { id: 1, name: 'n1' },
      { id: 2, name: 'n2' },
    ];
    const wrapper = mountTable({
      data,
      columns,
      rowKey: 'id',
      treeIndex: true,
    });

    await flush();

    expect(rowByKey(wrapper, '1').findAll('td')[0].text()).toBe('1');

    await openMenuOnTr(rowByKey(wrapper, '1'));
    await clickMenu('在上方插入行');

    expect(rowByKey(wrapper, '1').findAll('td')[0].text()).toBe('2');
    expect(rowByKey(wrapper, '2').findAll('td')[0].text()).toBe('3');
    expect(
      bodyRows(wrapper)
        .find((row) => row.attributes('data-v-index') === '0')
        .findAll('td')[0]
        .text(),
    ).toBe('1');

    wrapper.unmount();
  });
});
