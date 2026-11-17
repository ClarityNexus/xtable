import { ref } from 'vue';
import {
  createExpandHighlightActions,
  createEditActions,
  createDebugExportActions,
} from '../../src/hooks/handlers/actions';

describe('shared playground actions', () => {
  it('uses the current source for expansion, highlighting and editing after replacements', () => {
    const row = { id: 501, children: [{ id: 'child-501' }] };
    const api = {
      dataSource: { data: [row] },
      setCurrentRow: vi.fn(),
      setCurrentEditingRow: vi.fn(),
    };
    const state = {
      tableRef: ref(api),
      tableData: ref([{ id: 'stale' }]),
      rowKey: ref((record) => `fn-${record.id}`),
      expandedRowKeys: ref([]),
      defaultExpandAll: ref(false),
    };
    const actions = createExpandHighlightActions(state, vi.fn());
    actions.handleExpandAll();
    expect(state.expandedRowKeys.value).toEqual(['fn-501', 'fn-child-501']);
    actions.handleSetCurrentRow();
    expect(api.setCurrentRow).toHaveBeenCalledWith(row);
    createEditActions(state, vi.fn()).handleSetCurrentEditingRow();
    expect(api.setCurrentEditingRow).toHaveBeenCalledWith(row);
    api.dataSource.data = [];
    actions.handleSetCurrentRow();
    createEditActions(state, vi.fn()).handleSetCurrentEditingRow();
    expect(api.setCurrentRow).toHaveBeenCalledTimes(1);
    expect(api.setCurrentEditingRow).toHaveBeenCalledTimes(1);
    actions.handleCollapseAll();
    expect(state.expandedRowKeys.value).toEqual([]);
    expect(state.defaultExpandAll.value).toBe(false);
  });

  it('toggles cascade selection using the configured row key rather than id', () => {
    const row = { id: 501 };
    const api = {
      dataSource: { data: [row] },
      toggleCascadeSelection: vi.fn(),
    };
    const state = {
      tableRef: ref(api),
      rowKey: ref((record) => `fn-${record.id}`),
      checkedRowKeys: ref(['fn-501']),
    };
    const actions = createDebugExportActions(state, vi.fn());
    actions.handleToggleCascadeSelection();
    expect(api.toggleCascadeSelection).toHaveBeenLastCalledWith(row, false);
    state.checkedRowKeys.value = [];
    actions.handleToggleCascadeSelection();
    expect(api.toggleCascadeSelection).toHaveBeenLastCalledWith(row, true);
  });

  it('reports successful validation and does not silently swallow validation failures', async () => {
    const api = { validate: vi.fn().mockResolvedValue([]) };
    const log = vi.fn();
    const actions = createEditActions({ tableRef: ref(api) }, log);
    await actions.handleValidate();
    expect(log).toHaveBeenLastCalledWith('validate: 全部通过');
    api.validate.mockResolvedValue([{ prop: 'name', message: 'required' }]);
    await actions.handleValidate();
    expect(log).toHaveBeenLastCalledWith(
      'validate: [{"prop":"name","message":"required"}]',
    );
    api.validate.mockRejectedValue(new Error('unavailable'));
    await actions.handleValidate();
    expect(log).toHaveBeenLastCalledWith('validate failed: unavailable');
  });
});
