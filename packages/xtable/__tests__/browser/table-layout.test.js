import { expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountTable } from './support/mount-table';

it('synchronizes the XTable header with horizontal wheel scrolling in the body', async ({
  onTestFinished,
}) => {
  const host = mountTable(
    onTestFinished,
    {
      pager: false,
      height: 200,
      data: [{ id: 'r1', name: 'Row 1' }],
      columns: [
        { type: 'selection', width: 48 },
        { prop: 'name', label: 'Name', width: 400 },
        { prop: 'id', label: 'ID', width: 400 },
      ],
    },
    { width: '640px' },
  );

  const table = host.querySelector('.clarity-xtable');
  const header = host.querySelector('.clarity-xtable--header-wrapper');
  const body = host.querySelector('.clarity-xtable--body-wrapper');

  expect(table).not.toBeNull();
  expect(header).not.toBeNull();
  expect(body).not.toBeNull();
  await expect
    .poll(() => header.querySelector('input[type="checkbox"]'))
    .toBeInTheDocument();
  await expect
    .poll(() => body.querySelector('input[type="checkbox"]'))
    .toBeInTheDocument();
  await expect
    .poll(() => table.getBoundingClientRect())
    .toMatchObject({
      width: 640,
      height: 200,
    });
  expect(body.clientWidth).toBeGreaterThan(0);
  await expect
    .poll(() => body.scrollWidth - body.clientWidth)
    .toBeGreaterThanOrEqual(120);
  expect(header.scrollLeft).toBe(0);
  expect(body.scrollLeft).toBe(0);

  await userEvent.wheel(body, { delta: { x: 120 } });
  await expect
    .poll(() => [body.scrollLeft, header.scrollLeft])
    .toEqual([120, 120]);
});
