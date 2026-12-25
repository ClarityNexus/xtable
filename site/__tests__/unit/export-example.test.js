import { nextTick, h } from 'vue';
import { shallowMount } from '@vue/test-utils';
import ExportExample from '../../src/components/export.vue';

const api = vi.hoisted(() => ({
  downloadCsv: vi.fn(),
  downloadXlsx: vi.fn(),
  importXlsx: vi.fn(),
  print: vi.fn(),
}));

vi.mock('../../src/hooks/site-key', async () => {
  const { reactive, ref } = await import('vue');
  const context = reactive({ tableRef: ref(api) });
  return { useSiteContext: () => context };
});

function mountExample() {
  return shallowMount(ExportExample, {
    global: {
      components: {
        'ui-input': { render: () => h('input') },
        'ui-button': { render: () => h('button') },
      },
      stubs: {
        Layout: true,
        UiSelectV2: true,
      },
    },
  });
}

describe('export site controls', () => {
  beforeEach(() => vi.resetAllMocks());

  it('calls the unwrapped table API with every export and print option', async () => {
    const example = mountExample();
    const state = example.vm;
    state.keepOriginalData = true;
    state.csvFileName = 'csv-example';
    state.xlsxFileName = 'xlsx-example';
    state.xlsxSheetName = 'Sales';
    state.printTitle = 'Report';
    await state.downloadCsv();
    expect(api.downloadCsv).toHaveBeenCalledWith({
      fileName: 'csv-example',
      keepOriginalData: true,
    });
    await state.downloadXlsx();
    expect(api.downloadXlsx).toHaveBeenCalledWith({
      fileName: 'xlsx-example',
      sheetName: 'Sales',
      keepOriginalData: true,
      worker: 'auto',
    });
    await state.printTable();
    expect(api.print).toHaveBeenCalledWith({
      title: 'Report',
      keepOriginalData: true,
    });
    expect(state.actionMessage).toContain('以打印窗口为准');
    example.unmount();
  });

  it('keeps imports pending until settlement and permits selecting the same file again', async () => {
    const example = mountExample();
    const state = example.vm;
    let resolveImport;
    api.importXlsx.mockReturnValue(
      new Promise((resolve) => {
        resolveImport = resolve;
      }),
    );
    const file = new File(['workbook'], 'test.xlsx');
    const input = { files: [file], value: 'test.xlsx' };
    const importing = state.importXlsx({ target: input });
    await nextTick();
    expect(api.importXlsx).toHaveBeenCalledWith(file, { worker: 'auto' });
    expect(state.pendingAction).toBe('importXlsx');
    expect(input.value).toBe('test.xlsx');
    await state.downloadCsv();
    expect(api.downloadCsv).not.toHaveBeenCalled();
    resolveImport({ rows: [{ id: 1 }], sheetName: 'Sales' });
    await importing;
    expect(input.value).toBe('');
    expect(state.pendingAction).toBe('');
    expect(state.actionMessage).toContain('导入 1 行');
    expect(state.actionMessage).toContain('原表格数据已替换');
    example.unmount();
  });

  it('reports asynchronous and synchronous failures and resets failed imports', async () => {
    const example = mountExample();
    const state = example.vm;
    api.downloadCsv.mockRejectedValue(new Error('CSV failed'));
    api.downloadXlsx.mockRejectedValue(new Error('XLSX failed'));
    api.importXlsx.mockRejectedValue(new Error('Invalid workbook'));
    api.print.mockImplementation(() => {
      throw new Error('Print failed');
    });
    await state.downloadCsv();
    expect(state.actionMessage).toBe('操作失败：CSV failed');
    await state.downloadXlsx();
    expect(state.actionMessage).toBe('操作失败：XLSX failed');
    const input = { files: [new File([], 'bad.xlsx')], value: 'bad.xlsx' };
    await state.importXlsx({ target: input });
    expect(input.value).toBe('');
    expect(state.actionMessage).toBe('操作失败：Invalid workbook');
    await state.printTable();
    expect(state.actionMessage).toBe('操作失败：Print failed');
    expect(state.pendingAction).toBe('');
    example.unmount();
  });

  it('reports unavailable APIs rather than silently ignoring a click', async () => {
    const example = mountExample();
    const state = example.vm;
    state.pg.tableRef = null;
    await state.downloadCsv();
    expect(state.actionMessage).toContain('表格尚未就绪');
    state.pg.tableRef = api;
    example.unmount();
  });
});
