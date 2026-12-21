import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { FindPlugin } from '@claritynexus/plugin-find';
import { RangePlugin } from '@claritynexus/plugin-range';
import '@claritynexus/plugin-find/theme/index.css';
import '@claritynexus/plugin-range/theme/index.css';
import { mountTableWithApi } from './helpers/mount-table';

describe('查找和替换', () => {
  it('按 Ctrl/Command+F 查找，再替换当前项和全部匹配项', async () => {
    const screen = await mountTableWithApi({
      props: {
        plugins: [FindPlugin],
        find: true,
        data: [
          { id: 'a', name: 'Alpha' },
          { id: 'b', name: 'alpha beta' },
        ],
        columns: [{ prop: 'name', label: '名称' }],
      },
    });
    const cell = screen.getByRole('gridcell', { name: 'Alpha' });

    await cell.click();
    await userEvent.keyboard('{ControlOrMeta>}f{/ControlOrMeta}');

    const query = screen.getByRole('textbox', { name: '查找' });
    const queryInput = screen.container.querySelector(
      '.clarity-xtable--find-input',
    );
    const count = screen.container.querySelector('.clarity-xtable--find-count');

    await expect.poll(() => document.activeElement).toBe(queryInput);
    await query.fill('alpha');
    await expect.poll(() => count.textContent).toBe('1 / 2');

    await screen.getByRole('button', { name: '下一条' }).click();
    await expect.poll(() => count.textContent).toBe('2 / 2');
    await screen.getByRole('button', { name: '上一条' }).click();
    await expect.poll(() => count.textContent).toBe('1 / 2');

    await userEvent.keyboard('{ControlOrMeta>}h{/ControlOrMeta}');
    const replacement = screen.getByRole('textbox', { name: '替换为' });
    const replacementInput = screen.container.querySelectorAll(
      '.clarity-xtable--find-input',
    )[1];

    await expect.poll(() => document.activeElement).toBe(replacementInput);
    await replacement.fill('Omega');
    const replaceButton = screen.getByRole('button', { name: '替换' });
    await replacement.click();
    await replaceButton.click();
    await expect
      .poll(() => screen.tableRef.value.dataSource.data[0].name)
      .toBe('Omega');

    await screen.getByRole('button', { name: '全部替换' }).click();
    await expect
      .poll(() => screen.tableRef.value.dataSource.data[1].name)
      .toBe('Omega beta');

    await screen.getByRole('button', { name: '关闭' }).click();
    await expect
      .element(screen.container.querySelector('.clarity-xtable--find'))
      .not.toBeInTheDocument();
  });

  it('框选两行后可以切换只查找选区', async () => {
    const screen = await mountTableWithApi({
      props: {
        plugins: [RangePlugin, FindPlugin],
        rangeSelection: true,
        find: true,
        data: [
          { id: 'a', name: 'Alpha' },
          { id: 'b', name: 'Beta' },
          { id: 'c', name: 'Alpha' },
        ],
        columns: [{ prop: 'name', label: '名称' }],
      },
    });
    const cells = screen.container.querySelectorAll(
      'tbody td[data-v-col-key="name"]',
    );

    await userEvent.pointer({ target: cells[0], keys: '[MouseLeft>]' });
    await userEvent.pointer({ target: cells[1] });
    await userEvent.pointer('[/MouseLeft]');
    await cells[0].focus();
    await userEvent.keyboard('{ControlOrMeta>}f{/ControlOrMeta}');
    await userEvent.keyboard('{ControlOrMeta>}h{/ControlOrMeta}');

    const scope = screen.getByRole('button', { name: '在选区中查找' });
    const count = screen.container.querySelector('.clarity-xtable--find-count');

    await expect.element(scope).toHaveAttribute('aria-pressed', 'true');
    const query = screen.getByRole('textbox', { name: '查找' });
    await query.fill('alpha');
    await expect.poll(() => count.textContent).toBe('1 / 1');

    await scope.click();
    await expect.element(scope).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(() => count.textContent).toBe('1 / 2');
  });
});
