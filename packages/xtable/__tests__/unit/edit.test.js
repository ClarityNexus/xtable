import { defineComponent, ref, shallowRef, reactive, computed, h } from 'vue';
import { mount } from '@vue/test-utils';
import { vi } from 'vitest';
import {
  createGroupFooterRow,
  createGroupRow,
  setGroupAggregates,
} from '@claritynexus/shared';
import { useValidate } from '../../src/hooks/use-validate';
import { ERROR_KEY_SEP } from '../../src/utils/row';
import { flush, drainTimers } from './helpers/async';
import {
  makeRows,
  baseColumns,
  mountTable,
  autoCleanupDom,
} from './helpers/mount-table';

/**
 * 组装校验错误映射键
 * @param {string} rowId - 行标识
 * @param {string} prop - 字段名
 * @returns {string} 错误键
 */
function errKey(rowId, prop) {
  return `${rowId}${ERROR_KEY_SEP}${prop}`;
}

/**
 * 可捕获 update / blur 的最小编辑器，供 trim、trigger、校验场景复用
 * @returns {import('vue').Component} 输入组件
 */
function createEditor() {
  return defineComponent({
    inheritAttrs: false,
    props: ['modelValue', 'disabled'],
    emits: ['update:modelValue'],
    setup(props, { emit, attrs }) {
      return () =>
        h('input', {
          value: props.modelValue ?? '',
          disabled: props.disabled,
          onInput: (event) => emit('update:modelValue', event.target.value),
          onBlur: (event) => attrs.onBlur?.(event),
        });
    },
  });
}

/**
 * 挂载仅使用 useValidate 的夹具，便于隔离异步取消与错误映射场景
 * @param {object} options - useValidate 入参
 * @returns {{
 *   wrapper: import('@vue/test-utils').VueWrapper,
 *   validation: ReturnType<typeof useValidate>
 * }} 包装器与校验 API
 */
function mountValidate(options) {
  let validation;

  const wrapper = mount(
    defineComponent({
      setup() {
        validation = useValidate(options);

        return () => null;
      },
    }),
  );

  return { wrapper, validation };
}

describe('编辑与校验场景', () => {
  autoCleanupDom();

  describe('trim 与失焦提交', () => {
    it('默认字段校验在失焦去空格提交后重新执行', async () => {
      const editor = createEditor();

      const wrapper = mountTable({
        data: [{ id: 'a', name: 'initial' }],
        editable: 'ALL',
        columns: [
          { prop: 'name', component: () => editor, trim: true, required: true },
        ],
      });

      await flush();
      await wrapper.find('input').setValue('   ');
      await flush();
      expect(wrapper.find('.clarity-xtable--cell-editor-error').exists()).toBe(
        false,
      );
      await wrapper.find('input').trigger('focusout');
      await flush();
      expect(wrapper.vm.dataSource.data[0].name).toBe('');
      expect(wrapper.find('.clarity-xtable--cell-editor-error').exists()).toBe(
        true,
      );
      wrapper.unmount();
    });

    it('列级 trim 在表级关闭时仍可去空格', async () => {
      const editor = createEditor();

      const wrapper = mountTable({
        data: [{ id: 'a', name: '  x  ' }],
        editable: 'ALL',
        trim: false,
        columns: [{ prop: 'name', component: () => editor, trim: true }],
      });

      await flush();
      await wrapper.find('input').trigger('focusout');
      await flush();
      expect(wrapper.vm.dataSource.data[0].name).toBe('x');
      wrapper.unmount();
    });

    it('表级 trim 在列未配置时生效', async () => {
      const editor = createEditor();

      const wrapper = mountTable({
        data: [{ id: 'a', name: '  y  ' }],
        editable: 'ALL',
        trim: true,
        columns: [{ prop: 'name', component: () => editor }],
      });

      await flush();
      await wrapper.find('input').trigger('focusout');
      await flush();
      expect(wrapper.vm.dataSource.data[0].name).toBe('y');
      wrapper.unmount();
    });

    it('只读列失焦不提交 trim', async () => {
      const editor = createEditor();

      const wrapper = mountTable({
        data: [{ id: 'a', name: '  z  ' }],
        editable: 'ALL',
        columns: [
          {
            prop: 'name',
            component: () => editor,
            trim: true,
            readonly: true,
          },
        ],
      });

      await flush();
      await wrapper.find('input').trigger('focusout');
      await flush();
      expect(wrapper.vm.dataSource.data[0].name).toBe('  z  ');
      wrapper.unmount();
    });
  });

  describe('trigger 与即时校验', () => {
    it('未配置 trigger 时每次输入都会校验', async () => {
      const editor = createEditor();

      const wrapper = mountTable({
        data: [{ id: 'a', name: 'ok' }],
        editable: 'ALL',
        columns: [{ prop: 'name', component: () => editor, required: true }],
      });

      await flush();
      await wrapper.find('input').setValue('');
      await flush();
      expect(wrapper.find('.clarity-xtable--cell-editor-error').exists()).toBe(
        true,
      );
      await wrapper.find('input').setValue('filled');
      await flush();
      expect(wrapper.find('.clarity-xtable--cell-editor-error').exists()).toBe(
        false,
      );
      wrapper.unmount();
    });

    it('配置 trigger=blur 时仅失焦校验且输入过程不标错', async () => {
      const editor = createEditor();

      const wrapper = mountTable({
        data: [{ id: 'a', name: 'ok' }],
        editable: 'ALL',
        columns: [
          {
            prop: 'name',
            component: () => editor,
            required: true,
            trigger: 'blur',
          },
        ],
      });

      await flush();
      await wrapper.find('input').setValue('');
      await flush();
      expect(wrapper.find('.clarity-xtable--cell-editor-error').exists()).toBe(
        false,
      );
      await wrapper.find('input').trigger('blur');
      await flush();
      expect(wrapper.find('.clarity-xtable--cell-editor-error').exists()).toBe(
        true,
      );
      wrapper.unmount();
    });

    it('rules.trigger=blur 时与列级 trigger 等价，仅失焦校验', async () => {
      const editor = createEditor();

      const wrapper = mountTable({
        data: [{ id: 'a', name: 'ok' }],
        editable: 'ALL',
        columns: [
          {
            prop: 'name',
            component: () => editor,
            rules: [
              { required: true, message: 'name required', trigger: 'blur' },
            ],
          },
        ],
      });

      await flush();
      await wrapper.find('input').setValue('');
      await flush();
      expect(wrapper.find('.clarity-xtable--cell-editor-error').exists()).toBe(
        false,
      );
      await wrapper.find('input').trigger('blur');
      await flush();
      expect(wrapper.find('.clarity-xtable--cell-editor-error').exists()).toBe(
        true,
      );
      expect(wrapper.find('.clarity-xtable--cell-editor-msg').text()).toBe(
        'name required',
      );
      wrapper.unmount();
    });

    it('rules 含 trigger 时 number 必填仍能通过有效数字', async () => {
      const rows = shallowRef([{ id: 'a', qty: 9311 }]);

      const { wrapper, validation } = mountValidate({
        props: { rowKey: 'id' },
        tableColumns: ref([
          {
            prop: 'qty',
            rules: [
              {
                type: 'number',
                required: true,
                message: 'qty required',
                trigger: 'blur',
              },
            ],
          },
        ]),
        filteredData: rows,
        rowIndex: { index: computed(() => ({ flatRows: rows.value })) },
      });

      await flush();
      await expect(
        validation.validate(undefined, undefined, false),
      ).resolves.toEqual(rows.value);

      rows.value = [{ id: 'a', qty: null }];
      await flush();
      await expect(
        validation.validate(undefined, undefined, false),
      ).rejects.toThrow();
      expect(validation.validateErrorMap.value).toEqual({
        [errKey('a', 'qty')]: 'qty required',
      });
      wrapper.unmount();
    });

    it('trigger 存在时 tbody focusout 只 trim 不顺带校验', async () => {
      const editor = createEditor();

      const wrapper = mountTable({
        data: [{ id: 'a', name: '  ' }],
        editable: 'ALL',
        columns: [
          {
            prop: 'name',
            component: () => editor,
            trim: true,
            required: true,
            trigger: 'change',
          },
        ],
      });

      await flush();
      await wrapper.find('input').trigger('focusout');
      await flush();
      expect(wrapper.vm.dataSource.data[0].name).toBe('');
      expect(wrapper.find('.clarity-xtable--cell-editor-error').exists()).toBe(
        false,
      );
      wrapper.unmount();
    });
  });

  describe('错误展示', () => {
    it('校验失败时使用 help 作为 title，showMessage=false 时回退 extra', async () => {
      const editor = createEditor();

      const withHelp = mountTable({
        data: [{ id: 'a', name: '' }],
        editable: 'ALL',
        columns: [
          {
            prop: 'name',
            component: () => editor,
            required: true,
            help: '必填说明',
            extra: '补充',
          },
        ],
      });

      await flush();
      await withHelp.find('input').setValue('x');
      await withHelp.find('input').setValue('');
      await flush();
      expect(
        withHelp.find('.clarity-xtable--cell-editor').attributes('title'),
      ).toBe('必填说明');
      withHelp.unmount();

      const hidden = mountTable({
        data: [{ id: 'a', name: '' }],
        editable: 'ALL',
        columns: [
          {
            prop: 'name',
            component: () => editor,
            required: true,
            showMessage: false,
            help: '必填说明',
            extra: '补充',
          },
        ],
      });

      await flush();
      await hidden.find('input').setValue('x');
      await hidden.find('input').setValue('');
      await flush();
      expect(hidden.find('.clarity-xtable--cell-editor-error').exists()).toBe(
        true,
      );
      expect(
        hidden.find('.clarity-xtable--cell-editor').attributes('title'),
      ).toBe('补充');
      hidden.unmount();
    });
  });

  describe('校验生命周期', () => {
    it('删除行清理其校验错误但保留其他行错误与定位', async () => {
      const raf = vi
        .spyOn(globalThis, 'requestAnimationFrame')
        .mockImplementation((cb) => setTimeout(() => cb(0), 0));

      const rows = shallowRef([
        { id: 'a', name: '' },
        { id: 'b', name: '' },
      ]);

      const scrolled = [];

      const { wrapper, validation } = mountValidate({
        props: { rowKey: 'id', editable: 'ALL' },
        tableColumns: ref([{ prop: 'name', required: true }]),
        filteredData: rows,
        rowIndex: { index: computed(() => ({ flatRows: rows.value })) },
        scrollToCell: (rowIndex, columnIndex) => {
          scrolled.push([rowIndex, columnIndex]);
        },
      });

      await flush();
      await expect(
        validation.validate(undefined, undefined, false),
      ).rejects.toThrow();
      rows.value = [rows.value[1]];
      await flush();
      expect(validation.validateErrorMap.value).toEqual({
        [errKey('b', 'name')]: 'name is required',
      });
      validation.locateNextError();
      await drainTimers();
      await flush();
      expect(scrolled.at(-1)).toEqual(['b', 'name']);
      raf.mockRestore();
      wrapper.unmount();
    });

    it('同字段旧异步校验不能覆盖已完成后重新启动的任务', async () => {
      const row = { id: 'a', name: '' };

      const pending = [];

      const { wrapper, validation } = mountValidate({
        props: { rowKey: 'id', editable: 'ALL' },
        tableColumns: ref([
          {
            prop: 'name',
            rules: {
              validator: (_rule, _value, callback) => {
                pending.push(callback);
              },
            },
          },
        ]),
        filteredData: shallowRef([row]),
        rowIndex: { index: shallowRef({ byKey: new Map([['a', row]]) }) },
      });

      const first = validation.validateCell(row, 'name');

      const second = validation.validateCell(row, 'name');

      pending[1]();
      await second;
      const third = validation.validateCell(row, 'name');

      pending[0](new Error('stale'));
      await first;
      expect(validation.validateErrorMap.value).toEqual({});
      pending[2](new Error('current'));
      await third;
      expect(validation.validateErrorMap.value).toEqual({
        [errKey('a', 'name')]: 'current',
      });
      wrapper.unmount();
    });

    it.each(['remove', 'replace', 'clear'])(
      '%s 后异步单元格校验不写入过期错误且不取消其他字段',
      async (operation) => {
        const row = { id: 'a', name: '', other: '' };

        const rows = shallowRef([row]);

        const byKey = shallowRef(new Map([['a', row]]));

        const index = computed(() => ({ byKey: byKey.value }));

        const pending = {};

        const { wrapper, validation } = mountValidate({
          props: { rowKey: 'id', editable: 'ALL' },
          tableColumns: ref(
            ['name', 'other'].map((prop) => ({
              prop,
              rules: {
                validator: (_rule, _value, callback) => {
                  pending[prop] = callback;
                },
              },
            })),
          ),
          filteredData: rows,
          rowIndex: { index },
        });

        const nameTask = validation.validateCell(row, 'name');

        const otherTask = validation.validateCell(row, 'other');

        pending.other(new Error('other error'));
        await otherTask;
        expect(validation.validateErrorMap.value[errKey('a', 'other')]).toBe(
          'other error',
        );
        if (operation === 'clear') validation.clearValidate();
        else
          byKey.value =
            operation === 'remove' ? new Map() : new Map([['a', { ...row }]]);

        pending.name(new Error('stale'));
        await nameTask;
        expect(validation.validateErrorMap.value[errKey('a', 'name')]).toBeUndefined();
        wrapper.unmount();
      },
    );

    it('整表 validate 会使进行中的 validateCell 失效', async () => {
      const row = { id: 'a', name: '' };

      const pending = [];

      const { wrapper, validation } = mountValidate({
        props: { rowKey: 'id', editable: 'ALL' },
        tableColumns: ref([
          {
            prop: 'name',
            rules: {
              validator: (_rule, _value, callback) => {
                pending.push(callback);
              },
            },
          },
        ]),
        filteredData: shallowRef([row]),
        rowIndex: { index: shallowRef({ byKey: new Map([['a', row]]) }) },
      });

      const cellTask = validation.validateCell(row, 'name');

      const tableTask = validation.validate(undefined, undefined, false);

      pending[0]();
      pending[1]?.();
      await expect(tableTask).resolves.toBeDefined();
      await cellTask;
      expect(validation.validateErrorMap.value[errKey('a', 'name')]).toBeUndefined();
      wrapper.unmount();
    });

    it('卸载后迟到的异步校验结果不写入错误映射', async () => {
      const row = { id: 'a', name: '' };

      let resolveValidator;

      const { wrapper, validation } = mountValidate({
        props: { rowKey: 'id', editable: 'ALL' },
        tableColumns: ref([
          {
            prop: 'name',
            rules: {
              validator: (_rule, _value, callback) => {
                resolveValidator = callback;
              },
            },
          },
        ]),
        filteredData: shallowRef([row]),
        rowIndex: { index: shallowRef({ byKey: new Map([['a', row]]) }) },
      });

      const task = validation.validateCell(row, 'name');

      wrapper.unmount();
      resolveValidator(new Error('late'));
      await task;
      expect(validation.validateErrorMap.value).toEqual({});
    });

    it('无规则字段的 validateCell 直接通过', async () => {
      const row = { id: 'a', name: 'x' };

      const { wrapper, validation } = mountValidate({
        props: { rowKey: 'id', editable: 'ALL' },
        tableColumns: ref([{ prop: 'name' }]),
        filteredData: shallowRef([row]),
        rowIndex: { index: shallowRef({ byKey: new Map([['a', row]]) }) },
      });

      await expect(validation.validateCell(row, 'name')).resolves.toBe(true);
      expect(validation.validateErrorMap.value).toEqual({});
      wrapper.unmount();
    });

    it('分组标题与尾行不参与整表校验，仅校验业务叶子', async () => {
      const leaf = { id: 'leaf', name: 'ok' };

      const group = createGroupRow({
        key: 'g1',
        field: 'dept',
        value: '华东',
        count: 1,
        level: 0,
        children: [leaf],
      });

      setGroupAggregates(group, { name: '' });

      const footer = createGroupFooterRow(group);

      const viewRows = shallowRef([group, leaf, footer]);

      const { wrapper, validation } = mountValidate({
        props: { rowKey: 'id', editable: 'ALL' },
        tableColumns: ref([{ prop: 'name', required: true }]),
        filteredData: shallowRef([leaf]),
        viewRows,
      });

      await flush();
      await expect(
        validation.validate(undefined, undefined, false),
      ).resolves.toEqual([leaf]);
      expect(validation.validateErrorMap.value).toEqual({});
      wrapper.unmount();
    });

    it('折叠行 validate 写入错误但不滚动（不在 viewRows）', async () => {
      const raf = vi
        .spyOn(globalThis, 'requestAnimationFrame')
        .mockImplementation((cb) => {
          // 异步调度，避免 sync rAF 在滚动结束检测中递归爆栈
          return setTimeout(() => cb(0), 0);
        });

      const child = { id: 'c', name: '' };

      const root = { id: 'r', name: 'ok', children: [child] };

      const scrolled = [];

      const { wrapper, validation } = mountValidate({
        props: {
          rowKey: 'id',
          editable: 'ALL',
          treeProps: { children: 'children' },
        },
        tableColumns: ref([{ prop: 'name', required: true }]),
        filteredData: shallowRef([root]),
        viewRows: shallowRef([root]),
        rowIndex: {
          index: shallowRef({
            flatRows: [root, child],
            byKey: new Map([
              ['r', root],
              ['c', child],
            ]),
            rootSpans: new Map([['r', { start: 0, end: 2 }]]),
          }),
        },
        scrollToCell: (rowOrId, columnOrProp) => {
          scrolled.push([rowOrId, columnOrProp]);
        },
      });

      await flush();
      await expect(
        validation.validate(child, undefined, true),
      ).rejects.toThrow();
      expect(validation.validateErrorMap.value[errKey('c', 'name')]).toBeTruthy();
      expect(scrolled).toEqual([]);
      raf.mockRestore();
      wrapper.unmount();
    });

    it('树表整表校验只覆盖 viewRows，折叠子行不参与；展开后纳入', async () => {
      const child = { id: 'c', name: '' };

      const root = { id: 'r', name: 'ok', children: [child] };

      const flatRows = shallowRef([root, child]);

      const viewRows = shallowRef([root]);

      const filteredData = shallowRef([root]);

      const { wrapper, validation } = mountValidate({
        props: {
          rowKey: 'id',
          editable: 'ALL',
          treeProps: { children: 'children' },
        },
        tableColumns: ref([{ prop: 'name', required: true }]),
        filteredData,
        viewRows,
        rowIndex: {
          index: computed(() => ({
            flatRows: flatRows.value,
            byKey: new Map([
              ['r', root],
              ['c', child],
            ]),
            rootSpans: new Map([['r', { start: 0, end: 2 }]]),
          })),
        },
      });

      await flush();
      await expect(
        validation.validate(undefined, undefined, false),
      ).resolves.toEqual([root]);
      expect(validation.validateErrorMap.value).toEqual({});

      viewRows.value = [root, child];
      await flush();
      await expect(
        validation.validate(undefined, undefined, false),
      ).rejects.toThrow();
      expect(validation.validateErrorMap.value).toEqual({
        [errKey('c', 'name')]: 'name is required',
      });
      expect(validation.validateErrorMap.value[errKey('r', 'name')]).toBeUndefined();
      wrapper.unmount();
    });

    it('指定折叠行仍可按行校验，整表范围仍不含该行', async () => {
      const child = { id: 'c', name: '' };

      const root = { id: 'r', name: 'ok', children: [child] };

      const viewRows = shallowRef([root]);

      const { wrapper, validation } = mountValidate({
        props: {
          rowKey: 'id',
          editable: 'ALL',
          treeProps: { children: 'children' },
        },
        tableColumns: ref([{ prop: 'name', required: true }]),
        filteredData: shallowRef([root]),
        viewRows,
        rowIndex: {
          index: shallowRef({
            flatRows: [root, child],
            byKey: new Map([
              ['r', root],
              ['c', child],
            ]),
            rootSpans: new Map([['r', { start: 0, end: 2 }]]),
          }),
        },
      });

      await flush();
      await expect(
        validation.validate(child, undefined, false),
      ).rejects.toThrow();
      expect(validation.validateErrorMap.value[errKey('c', 'name')]).toBeTruthy();

      validation.clearValidate();
      await expect(
        validation.validate(undefined, undefined, false),
      ).resolves.toEqual([root]);
      expect(validation.validateErrorMap.value).toEqual({});
      wrapper.unmount();
    });

    it('树表存活行按 viewRows 差量清理，不依赖源序 flatRows', async () => {
      const a = { id: 'a', name: '' };

      const b = { id: 'b', name: '' };

      const flatRows = shallowRef([a, b]);

      const viewRows = shallowRef([a, b]);

      const filteredData = shallowRef([a, b]);

      const { wrapper, validation } = mountValidate({
        props: {
          rowKey: 'id',
          editable: 'ALL',
          treeProps: { children: 'children' },
        },
        tableColumns: ref([{ prop: 'name', required: true }]),
        filteredData,
        viewRows,
        rowIndex: {
          index: computed(() => ({
            flatRows: flatRows.value,
            byKey: new Map([
              ['a', a],
              ['b', b],
            ]),
            rootSpans: new Map([
              ['a', { start: 0, end: 1 }],
              ['b', { start: 1, end: 2 }],
            ]),
          })),
        },
      });

      await flush();
      await expect(
        validation.validate(undefined, undefined, false),
      ).rejects.toThrow();
      expect(validation.validateErrorMap.value[errKey('a', 'name')]).toBeTruthy();
      expect(validation.validateErrorMap.value[errKey('b', 'name')]).toBeTruthy();

      // 折叠 / 筛选后 b 离开视图；源序 flatRows 仍含 b，alive 必须以 viewRows 为准
      viewRows.value = [a];
      await flush();
      expect(validation.validateErrorMap.value[errKey('a', 'name')]).toBeTruthy();
      expect(validation.validateErrorMap.value[errKey('b', 'name')]).toBeUndefined();
      wrapper.unmount();
    });

    it('分页下 validate 先切页再按 rowKey/prop 定位', async () => {
      const raf = vi
        .spyOn(globalThis, 'requestAnimationFrame')
        .mockImplementation((cb) => setTimeout(() => cb(0), 0));

      const rows = shallowRef([
        { id: 'a', name: 'ok' },
        { id: 'b', name: 'ok' },
        { id: 'c', name: '' },
      ]);

      const pagination = reactive({ pageNo: 1, pageSize: 2 });

      const scrolled = [];

      const pages = [];

      const { wrapper, validation } = mountValidate({
        props: {
          rowKey: 'id',
          editable: 'ALL',
          pager: true,
          fields: { pageNo: 'pageNo', pageSize: 'pageSize' },
        },
        tableColumns: ref([{ prop: 'name', required: true }]),
        filteredData: rows,
        viewRows: rows,
        pagination,
        setPageNo: (page) => {
          pages.push(page);
          pagination.pageNo = page;
        },
        scrollToCell: (rowOrId, columnOrProp) => {
          scrolled.push([rowOrId, columnOrProp]);
        },
      });

      await flush();
      await expect(validation.validate()).rejects.toThrow();
      await drainTimers();
      await flush();
      expect(pages.at(-1)).toBe(2);
      expect(pagination.pageNo).toBe(2);
      expect(scrolled.at(-1)).toEqual(['c', 'name']);
      raf.mockRestore();
      wrapper.unmount();
    });

    it('updateRow 后 currentRow 与行身份同步', async () => {
      const wrapper = mountTable({
        data: [{ id: 'a', name: 'old' }],
        columns: baseColumns,
        highlightCurrentRow: true,
      });

      await flush();
      const before = wrapper.vm.dataSource.data[0];

      wrapper.vm.setCurrentRow(before);
      await flush();
      wrapper.vm.updateRow(before, { name: 'new' });
      await flush();

      const after = wrapper.vm.dataSource.data[0];

      expect(after).not.toBe(before);
      expect(after.name).toBe('new');
      expect(wrapper.find('.clarity-xtable--row-current').exists()).toBe(true);

      const emittedBefore = wrapper.emitted('current-change')?.length ?? 0;

      wrapper.vm.setCurrentRow(after);
      await flush();
      expect(wrapper.emitted('current-change')?.length ?? 0).toBe(
        emittedBefore,
      );
      wrapper.unmount();
    });

    it('动态 required 按当前行求值而不是将函数视为必填', async () => {
      const wrapper = mountTable({
        data: [{ id: 'a', name: '', mandatory: false }],
        columns: [{ prop: 'name', required: (row) => row.mandatory }],
      });

      await flush();
      await expect(wrapper.vm.validate()).resolves.toBeDefined();
      wrapper.vm.updateRow(wrapper.vm.dataSource.data[0], { mandatory: true });
      await flush();
      await expect(
        wrapper.vm.validate(undefined, undefined, false),
      ).rejects.toThrow();
      wrapper.unmount();
    });

    it('rules 内 required 函数按行求值', async () => {
      const wrapper = mountTable({
        data: [
          { id: 'a', name: '', need: false },
          { id: 'b', name: '', need: true },
        ],
        columns: [
          {
            prop: 'name',
            rules: [{ required: (row) => row.need, message: 'need name' }],
          },
        ],
      });

      await flush();
      await expect(
        wrapper.vm.validate(wrapper.vm.dataSource.data[0], undefined, false),
      ).resolves.toBeDefined();
      await wrapper.vm
        .validate(wrapper.vm.dataSource.data[1], undefined, false)
        .then(
          () => {
            throw new Error('expected validation failure');
          },
          (error) => {
            expect(error.errors?.[0]?.message).toBe('need name');
          },
        );
      wrapper.unmount();
    });
  });

  describe('删除行关联状态', () => {
    it('引擎删除行时清理其选择与当前行', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: [{ type: 'selection' }, ...baseColumns],
        highlightCurrentRow: true,
      });

      await flush();
      const row = wrapper.vm.dataSource.data[0];

      wrapper.vm.toggleRowSelection(row, true);
      wrapper.vm.setCurrentRow(row);
      await flush();
      expect(wrapper.find('.clarity-xtable--row-current').exists()).toBe(true);
      wrapper.vm.removeRow(row);
      await flush();
      expect(wrapper.vm.getSelectionRows()).toEqual([]);
      expect(wrapper.emitted('selection-change').at(-1)[0]).toEqual([]);
      expect(wrapper.find('.clarity-xtable--row-current').exists()).toBe(false);
      wrapper.unmount();
    });

    it('清空全部数据时清理选择状态', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: [{ type: 'selection' }, ...baseColumns],
      });

      await flush();
      wrapper.vm.toggleRowSelection(wrapper.vm.dataSource.data[0], true);
      wrapper.vm.toggleRowSelection(wrapper.vm.dataSource.data[1], true);
      wrapper.vm.removeRow();
      await flush();
      expect(wrapper.vm.dataSource.data).toEqual([]);
      expect(wrapper.vm.getSelectionRows()).toEqual([]);
      wrapper.unmount();
    });

    it('删除树父行时清理子树展开键', async () => {
      const data = [
        {
          id: 'p',
          name: 'parent',
          children: [{ id: 'c', name: 'child' }],
        },
        { id: 'q', name: 'keep' },
      ];

      const wrapper = mountTable({
        data,
        columns: [{ prop: 'name' }],
        treeProps: { children: 'children' },
      });

      await flush();
      await wrapper.vm.toggleRowExpansion(wrapper.vm.dataSource.data[0], true);
      await flush();
      expect(wrapper.findAll('.clarity-xtable--row').length).toBeGreaterThan(2);
      wrapper.vm.removeRow(wrapper.vm.dataSource.data[0]);
      await flush();
      const expanded = wrapper.emitted('update:expandedRowKeys')?.at(-1)?.[0];

      expect(wrapper.vm.dataSource.data.map((row) => row.id)).toEqual(['q']);
      expect(expanded).toEqual([]);
      wrapper.unmount();
    });
  });

  describe('编辑事件', () => {
    it('编辑提交时派发 data-change 与 values-change', async () => {
      const editor = createEditor();

      const wrapper = mountTable({
        data: [{ id: 'a', name: 'old' }],
        editable: 'ALL',
        columns: [{ prop: 'name', component: () => editor }],
      });

      await flush();
      await wrapper.find('input').setValue('new');
      await flush();
      expect(wrapper.emitted('values-change')?.length).toBeGreaterThan(0);
      expect(wrapper.emitted('data-change')?.at(-1)?.[0]?.[0]?.name).toBe(
        'new',
      );
      wrapper.unmount();
    });

    it('按键已派发后失焦 flush 不重复 values-change / data-change', async () => {
      const editor = createEditor();

      const wrapper = mountTable({
        data: [{ id: 'a', name: 'old' }],
        editable: 'ALL',
        columns: [{ prop: 'name', component: () => editor }],
      });

      await flush();
      await wrapper.find('input').setValue('new');
      await flush();

      const valuesAfterDraft = wrapper.emitted('values-change')?.length ?? 0;

      const dataAfterDraft = wrapper.emitted('data-change')?.length ?? 0;

      expect(valuesAfterDraft).toBeGreaterThan(0);
      await wrapper.find('input').trigger('blur');
      await flush();
      expect(wrapper.emitted('values-change')?.length).toBe(valuesAfterDraft);
      expect(wrapper.emitted('data-change')?.length).toBe(dataAfterDraft);
      expect(wrapper.vm.dataSource.data[0].name).toBe('new');
      wrapper.unmount();
    });

    it('trigger=blur 时 trim 改变值才额外派发，仅身份 flush 不重复', async () => {
      const editor = createEditor();

      const wrapper = mountTable({
        data: [{ id: 'a', name: 'old' }],
        editable: 'ALL',
        trim: true,
        columns: [{ prop: 'name', component: () => editor, trigger: 'blur' }],
      });

      await flush();
      await wrapper.find('input').setValue('new');
      await flush();

      const valuesAfterDraft = wrapper.emitted('values-change')?.length ?? 0;

      await wrapper.find('input').trigger('blur');
      await flush();
      expect(wrapper.emitted('values-change')?.length).toBe(valuesAfterDraft);
      expect(wrapper.vm.dataSource.data[0].name).toBe('new');

      await wrapper.find('input').setValue('pad ');
      await flush();

      const valuesBeforeTrim = wrapper.emitted('values-change')?.length ?? 0;

      await wrapper.find('input').trigger('blur');
      await flush();
      expect(wrapper.emitted('values-change')?.length).toBe(
        valuesBeforeTrim + 1,
      );
      expect(wrapper.vm.dataSource.data[0].name).toBe('pad');
      wrapper.unmount();
    });

    it('同格连续按键合并为一条历史，失焦后一次 undo 还原', async () => {
      const editor = createEditor();

      const wrapper = mountTable({
        data: [{ id: 'a', name: 'old' }],
        editable: 'ALL',
        columns: [{ prop: 'name', component: () => editor }],
      });

      await flush();
      await wrapper.find('input').setValue('n');
      await wrapper.find('input').setValue('ne');
      await wrapper.find('input').setValue('new');
      await flush();
      await wrapper.find('input').trigger('blur');
      await flush();
      expect(wrapper.vm.dataSource.data[0].name).toBe('new');
      expect(wrapper.vm.undo()).toBe(true);
      await flush();
      expect(wrapper.vm.dataSource.data[0].name).toBe('old');
      expect(wrapper.vm.undo()).toBe(false);
      wrapper.unmount();
    });

    it('未失焦切换编辑行时仍 flush 延迟编辑并支持 undo', async () => {
      const editor = createEditor();

      const wrapper = mountTable({
        data: [
          { id: 'a', name: 'old' },
          { id: 'b', name: 'keep' },
        ],
        editable: 'CLICK',
        columns: [{ prop: 'name', component: () => editor }],
      });

      await flush();
      await wrapper.findAll('tbody tr')[0].find('td').trigger('click');
      await flush();
      await wrapper.find('input').setValue('typed');
      await flush();
      await wrapper.findAll('tbody tr')[1].find('td').trigger('click');
      await flush();
      expect(wrapper.vm.dataSource.data.map((row) => row.name)).toEqual([
        'typed',
        'keep',
      ]);
      expect(wrapper.vm.undo()).toBe(true);
      await flush();
      expect(wrapper.vm.dataSource.data.map((row) => row.name)).toEqual([
        'old',
        'keep',
      ]);
      wrapper.unmount();
    });

    it('编辑中 updateRow 会先 flush 延迟编辑并支持 undo', async () => {
      const editor = createEditor();

      const wrapper = mountTable({
        data: [{ id: 'a', name: 'old' }],
        editable: 'ALL',
        columns: [{ prop: 'name', component: () => editor }],
      });

      await flush();
      await wrapper.find('input').setValue('typed');
      await flush();
      wrapper.vm.updateRow(wrapper.vm.dataSource.data[0], { name: 'patched' });
      await flush();
      expect(wrapper.vm.dataSource.data[0].name).toBe('patched');
      expect(wrapper.vm.undo()).toBe(true);
      await flush();
      expect(wrapper.vm.dataSource.data[0].name).toBe('old');
      wrapper.unmount();
    });
  });

  describe('编辑模式开关', () => {
    it('editable 为 CLICK 模式时，点击后仅当前行可编辑', async () => {
      const wrapper = mountTable({
        data: makeRows(3),
        columns: [
          { prop: 'name', label: '名称', key: 'name', component: createEditor },
          { prop: 'id', label: 'ID', key: 'id' },
        ],
        editable: 'CLICK',
      });

      await flush();

      expect(wrapper.find('.clarity-xtable--row-editable').exists()).toBe(
        false,
      );

      await wrapper.findAll('tbody tr')[1].find('td').trigger('click');
      await flush();

      const editableRows = wrapper.findAll('.clarity-xtable--row-editable');

      expect(editableRows).toHaveLength(1);
      expect(editableRows[0].attributes('data-v-row-key')).toBe('r1');

      wrapper.unmount();
    });

    it('editable 未设置时行不添加 editable class', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: baseColumns,
      });

      await flush();

      expect(wrapper.find('.clarity-xtable--row-editable').exists()).toBe(
        false,
      );

      wrapper.unmount();
    });

    it('readonly=true 时行不可编辑', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: [
          { prop: 'name', label: '名称', key: 'name', component: createEditor },
        ],
        editable: 'CLICK',
        readonly: true,
      });

      await flush();

      await wrapper.find('tbody tr').find('td').trigger('click');
      await flush();

      expect(wrapper.find('.clarity-xtable--row-editable').exists()).toBe(
        false,
      );

      wrapper.unmount();
    });
  });

  describe('选择列与展开作用域', () => {
    it('selection 自定义 render 包在 cell-selection 容器内', async () => {
      const wrapper = mountTable({
        data: makeRows(1),
        columns: [
          {
            type: 'selection',
            render: ({ row }) => h('span', { class: 'sel-custom' }, row.id),
          },
          { prop: 'name' },
        ],
      });

      await flush();
      const cell = wrapper.find('tbody .clarity-xtable--cell-selection');

      expect(cell.exists()).toBe(true);
      expect(cell.find('.sel-custom').text()).toBe('r0');
      wrapper.unmount();
    });
  });

  describe('列级始终可编', () => {
    it.each([
      ['ALL', 'ALL'],
      ['true', true],
      ['函数', (row) => row.id === 'a'],
    ])(
      '表级 CLICK 时列 editable=%s 无需点行即可编辑并 trim',
      async (_label, editable) => {
        const editor = createEditor();

        const wrapper = mountTable({
          data: [
            { id: 'a', name: '  x  ' },
            { id: 'b', name: '  y  ' },
          ],
          editable: 'CLICK',
          trim: true,
          columns: [
            { prop: 'name', component: () => editor, editable },
            { prop: 'id' },
          ],
        });

        await flush();
        expect(wrapper.findAll('td input').length).toBeGreaterThan(0);
        expect(wrapper.find('.clarity-xtable--row-editable').exists()).toBe(
          false,
        );

        const input = wrapper.find('td input');

        await input.trigger('focusout');
        await flush();
        expect(wrapper.vm.dataSource.data[0].name).toBe('x');
        if (_label === '函数') {
          expect(
            wrapper.findAll('tr[data-v-row-key="b"] td input').length,
          ).toBe(0);
        }

        wrapper.unmount();
      },
    );

    it('列 editable=false 在 CLICK 未进编辑时不渲染编辑器', async () => {
      const editor = createEditor();

      const wrapper = mountTable({
        data: [{ id: 'a', name: 'n' }],
        editable: 'CLICK',
        columns: [{ prop: 'name', component: () => editor, editable: false }],
      });

      await flush();
      expect(wrapper.find('td input').exists()).toBe(false);
      wrapper.unmount();
    });
  });
});
