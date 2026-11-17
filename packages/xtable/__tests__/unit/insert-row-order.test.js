import { flush } from './helpers/async';
import {
  autoCleanupDom,
  baseColumns,
  makeRows,
  mountTable,
} from './helpers/mount-table';

autoCleanupDom();

async function openMenuOnRow(wrapper, rowKey) {
  const row = wrapper.find(`tr[data-v-row-key="${rowKey}"]`);

  expect(row.exists()).toBe(true);
  await row.find('td').trigger('contextmenu', { clientX: 24, clientY: 40 });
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

describe('插入行顺序', () => {
  it.each([{ freeze: false }, { freeze: true }])(
    '先上方插入再对原第一行下方插入（freeze=$freeze）',
    async ({ freeze }) => {
      const data = makeRows(3);
      const wrapper = mountTable({ data, columns: baseColumns });

      await flush();

      if (freeze) {
        wrapper.vm.freezeRows(0);
        await flush();
      }

      await openMenuOnRow(wrapper, 'r0');
      await clickMenu('在上方插入行');

      let ids = wrapper.vm.getFilteredAndSortedData().map((row) => row.id);

      expect(ids[1]).toBe('r0');
      expect(ids[0]).not.toBe('r0');

      const aboveId = ids[0];

      await openMenuOnRow(wrapper, 'r0');
      await clickMenu('在下方插入行');

      ids = wrapper.vm.getFilteredAndSortedData().map((row) => row.id);
      const idx = ids.indexOf('r0');

      expect(idx).toBeGreaterThan(0);
      expect(ids[idx - 1]).toBe(aboveId);
      expect(ids[idx + 1]).not.toBe('r0');
      expect(ids[idx + 1]).not.toBe('r1');
      expect(ids.slice(0, 4)).toEqual([aboveId, 'r0', ids[idx + 1], 'r1']);

      wrapper.unmount();
    },
  );

  it('连续对同一行下方插入两次，均紧挨该行之后', async () => {
    const data = makeRows(2);
    const wrapper = mountTable({ data, columns: baseColumns });

    await flush();

    await openMenuOnRow(wrapper, 'r0');
    await clickMenu('在下方插入行');

    await openMenuOnRow(wrapper, 'r0');
    await clickMenu('在下方插入行');

    const ids = wrapper.vm.getFilteredAndSortedData().map((row) => row.id);

    expect(ids[0]).toBe('r0');
    expect(ids[3]).toBe('r1');
    expect(ids[1]).not.toBe('r0');
    expect(ids[2]).not.toBe('r0');
    expect(ids[1]).not.toBe('r1');
    expect(ids[2]).not.toBe('r1');

    wrapper.unmount();
  });

  it('数字业务 id 时：上方插入后再对原第一行下方插入', async () => {
    // 复现 uniqueId() 与 id:1/2/3 撞车导致 byKey / Vue key 错乱
    const data = [
      { id: 1, name: 'n1' },
      { id: 2, name: 'n2' },
      { id: 3, name: 'n3' },
    ];
    const wrapper = mountTable({ data, columns: baseColumns, rowKey: 'id' });

    await flush();

    await openMenuOnRow(wrapper, '1');
    await clickMenu('在上方插入行');

    const afterAbove = wrapper.vm.getFilteredAndSortedData();

    expect(afterAbove[1]?.id).toBe(1);
    expect(afterAbove[0]?.id).not.toBe(1);

    const keys = [
      ...wrapper.element.querySelectorAll('tr[data-v-row-key]'),
    ].map((el) => el.getAttribute('data-v-row-key'));

    expect(new Set(keys).size).toBe(keys.length);

    await openMenuOnRow(wrapper, '1');
    await clickMenu('在下方插入行');

    const ids = wrapper.vm.getFilteredAndSortedData().map((row) => row.id);
    const idx = ids.indexOf(1);

    expect(idx).toBeGreaterThan(0);
    expect(ids[idx - 1]).toBe(afterAbove[0].id);
    expect(ids[idx + 1]).not.toBe(1);
    expect(ids[idx + 1]).not.toBe(2);
    expect(ids.slice(0, 4)).toEqual([
      afterAbove[0].id,
      1,
      ids[idx + 1],
      2,
    ]);

    wrapper.unmount();
  });
});
