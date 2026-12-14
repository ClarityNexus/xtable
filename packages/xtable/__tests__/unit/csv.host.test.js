import { ExportPlugin } from '@claritynexus/plugin-export';
import { saveBlob } from '@claritynexus/plugin-export/internal/utils/download';
import { flush } from './helpers/async';
import {
  makeRows,
  baseColumns,
  mountTable,
  autoCleanupDom,
} from './helpers/mount-table';

vi.mock('@claritynexus/plugin-export/internal/utils/download', () => ({
  saveBlob: vi.fn().mockResolvedValue(undefined),
}));

function readBlob(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

describe('CSV 导出（组件级）', () => {
  autoCleanupDom();

  beforeEach(() => vi.clearAllMocks());

  it('downloads actual default CSV content with the requested file name', async () => {
    const wrapper = mountTable({
      plugins: [ExportPlugin],
      data: makeRows(2),
      columns: baseColumns,
    });

    await flush();

    await wrapper.vm.downloadCsv({ fileName: 'records' });
    expect(saveBlob).toHaveBeenCalledOnce();
    const download = saveBlob.mock.calls[0][0];
    expect(download).toMatchObject({
      fileName: 'records',
      extension: 'csv',
      mime: 'text/csv',
    });
    expect(download.blob.type).toBe('text/csv;charset=utf-8;');
    expect(await readBlob(download.blob)).toBe(
      '"名称","ID"\n"n0","r0"\n"n1","r1"',
    );

    wrapper.unmount();
  });

  it('getCsvCell / getCsvHeader 自定义时 downloadCsv 使用自定义回调', async () => {
    const getCsvCell = vi.fn((v) => String(v).toUpperCase());
    const getCsvHeader = vi.fn((col) => `Export ${col.prop}`);

    const wrapper = mountTable({
      plugins: [ExportPlugin],
      data: makeRows(2),
      columns: baseColumns,
      getCsvCell,
      getCsvHeader,
    });

    await flush();

    await wrapper.vm.downloadCsv();
    expect(getCsvCell).toHaveBeenCalledTimes(4);
    expect(getCsvHeader).toHaveBeenCalledTimes(2);
    expect(getCsvCell.mock.calls[0]).toEqual([
      'n0',
      expect.objectContaining({ id: 'r0' }),
      expect.objectContaining({ prop: 'name' }),
    ]);
    expect(await readBlob(saveBlob.mock.calls[0][0].blob)).toBe(
      '"Export name","Export id"\n"N0","R0"\n"N1","R1"',
    );

    wrapper.unmount();
  });
});
