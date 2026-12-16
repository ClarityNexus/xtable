import { expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { mountTable } from './support/mount-table';

it('changes the visible rows when clicking the pager buttons', async ({
  onTestFinished,
}) => {
  mountTable(onTestFinished, {
    pager: true,
    pageSize: 2,
    pageSizes: [2],
    data: [
      { id: 'r1', name: 'Row 1' },
      { id: 'r2', name: 'Row 2' },
      { id: 'r3', name: 'Row 3' },
    ],
    columns: [{ prop: 'name', label: 'Name' }],
  });

  const table = page.getByRole('treegrid');
  const previous = page.getByRole('button', { name: '上一页' });
  const next = page.getByRole('button', { name: '下一页' });
  const firstRow = table.getByRole('gridcell', { name: 'Row 1' });
  const secondRow = table.getByRole('gridcell', { name: 'Row 2' });
  const thirdRow = table.getByRole('gridcell', { name: 'Row 3' });

  await expect.element(firstRow).toBeVisible();
  await expect.element(secondRow).toBeVisible();
  await expect.element(thirdRow).not.toBeInTheDocument();
  await expect.element(previous).toBeDisabled();

  await next.click();
  await expect.element(thirdRow).toBeVisible();
  await expect.element(firstRow).not.toBeInTheDocument();
  await expect.element(secondRow).not.toBeInTheDocument();
  await expect.element(next).toBeDisabled();

  await previous.click();
  await expect.element(firstRow).toBeVisible();
  await expect.element(secondRow).toBeVisible();
  await expect.element(thirdRow).not.toBeInTheDocument();
  await expect.element(previous).toBeDisabled();
});
