import {
  computed,
  defineComponent,
  h,
  nextTick,
  reactive,
  ref,
  shallowRef,
} from 'vue';
import { userEvent } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-vue';
import {
  createGroupFooterRow,
  createGroupRow,
  setGroupAggregates,
} from '@claritynexus/shared';
import { useValidate } from '../../src/hooks/use-validate';
import { ERROR_KEY_SEP } from '../../src/utils/row';
import { mountTableWithApi } from '@claritynexus/devkit/helpers/browser/mount-table';

const baseColumns = [
  { prop: 'name', label: '名称', key: 'name' },
  { prop: 'id', label: 'ID', key: 'id' },
];

function makeRows(count) {
  return Array.from({ length: count }, (_, index) => ({
    id: `r${index}`,
    name: `产品${index}`,
  }));
}

const flush = async () => {
  await nextTick();
  await nextTick();
};

const drainTimers = async () => {
  await new Promise((resolve) => setTimeout(resolve, 0));
};

async function mountEditorTable(props) {
  return mountTableWithApi({ props: { rowKey: 'id', ...props } });
}

function getEditor(screen) {
  return screen.getByRole('textbox', { name: '编辑输入框' });
}

function hasNode(screen, selector) {
  return screen.container.querySelector(selector) !== null;
}

async function blurEditor(screen) {
  // 点测试夹具中的按钮让编辑器收到真实 blur 和 focusout 事件
  let focusTarget = screen.container.querySelector(
    '[data-editor-focus-target]',
  );
  if (!focusTarget) {
    focusTarget = screen.container.ownerDocument.createElement('button');
    focusTarget.type = 'button';
    focusTarget.tabIndex = 0;
    focusTarget.dataset.editorFocusTarget = '';
    focusTarget.textContent = '结束编辑';
    screen.container.append(focusTarget);
    focusTarget = screen.container.querySelector('[data-editor-focus-target]');
  }

  const editor = getEditor(screen).nth(0);
  await userEvent.click(editor);
  await expect.element(editor).toHaveFocus();
  await userEvent.click(focusTarget);
  await expect.element(editor).not.toHaveFocus();
  focusTarget.remove();
  await flush();
}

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
          'aria-label': '编辑输入框',
          value: props.modelValue ?? '',
          disabled: props.disabled,
          onInput: (event) => emit('update:modelValue', event.target.value),
          onBlur: (event) => attrs.onBlur?.(event),
          onFocusout: (event) => attrs.onFocusout?.(event),
        });
    },
  });
}

/**
 * 挂载仅使用 useValidate 的夹具，便于隔离异步取消与错误映射场景
 * @param {object} options - useValidate 入参
 * @returns {{ screen: object, validation: ReturnType<typeof useValidate> }}
 * 浏览器渲染结果与校验 API
 */
async function mountValidate(options) {
  let validation;

  const screen = await render(
    defineComponent({
      setup() {
        validation = useValidate(options);

        return () => h('div');
      },
    }),
  );

  return { screen, validation };
}

describe('编辑与校验场景', () => {
  it('双击单元格后输入名称并按 Enter 保存', async () => {
    const screen = await mountEditorTable({
      editable: 'DBLCLICK_ALL',
      data: [{ id: 'a', name: '原来的名称' }],
      columns: [
        { prop: 'name', label: '名称', key: 'name', component: createEditor },
      ],
    });

    await screen.getByRole('gridcell', { name: '原来的名称' }).dblClick();
    const editor = getEditor(screen);
    await editor.fill('修改后的名称');
    await expect.element(editor).toHaveValue('修改后的名称');
    await userEvent.keyboard('{Enter}');
    await expect
      .poll(() => screen.tableRef.value.dataSource.data[0].name)
      .toBe('修改后的名称');
    screen.unmount();
  });

  it('保存后可用快捷键撤销和重做', async () => {
    const screen = await mountEditorTable({
      editable: 'DBLCLICK_ALL',
      cellFocus: true,
      data: [
        { id: 'a', name: '原来的名称', model: 'M-1000' },
        { id: 'b', name: '第二个产品', model: 'M-2000' },
      ],
      columns: [
        { prop: 'name', label: '名称', component: createEditor },
        { prop: 'model', label: '型号' },
      ],
    });
    const name = screen.getByRole('gridcell', { name: '原来的名称' });

    await name.dblClick();
    const editor = getEditor(screen);
    await editor.fill('修改后的名称');
    await userEvent.keyboard('{Enter}');
    await expect
      .poll(() => screen.tableRef.value.dataSource.data[0].name)
      .toBe('修改后的名称');

    await screen.getByRole('gridcell', { name: 'M-1000' }).click();
    await userEvent.keyboard('{ControlOrMeta>}z{/ControlOrMeta}');
    await expect
      .poll(() => screen.tableRef.value.dataSource.data[0].name)
      .toBe('原来的名称');
    await userEvent.keyboard(
      '{ControlOrMeta>}{Shift>}z{/Shift}{/ControlOrMeta}',
    );
    await expect
      .poll(() => screen.tableRef.value.dataSource.data[0].name)
      .toBe('修改后的名称');
    screen.unmount();
  });

  it('校验失败后保留编辑框并允许修正内容', async () => {
    const screen = await mountEditorTable({
      editable: 'DBLCLICK_ALL',
      data: [{ id: 'a', name: '原来的名称' }],
      columns: [
        {
          prop: 'name',
          label: '名称',
          component: createEditor,
          required: true,
        },
      ],
    });

    await screen.getByRole('gridcell', { name: '原来的名称' }).dblClick();
    const editor = getEditor(screen);
    await editor.fill('');
    await expect(screen.tableRef.value.validate()).rejects.toBeTruthy();
    await expect.element(editor).toBeVisible();
    await expect.element(editor).toHaveValue('');

    screen.tableRef.value.clearValidate();
    await editor.fill('修正后的名称');
    await expect(screen.tableRef.value.validate()).resolves.toBeDefined();
    await expect.element(editor).toHaveValue('修正后的名称');
    screen.unmount();
  });

  describe('trim 与失焦提交', () => {
    it('默认字段校验在失焦去空格提交后重新执行', async () => {
      const editor = createEditor();

      const screen = await mountEditorTable({
        data: [{ id: 'a', name: 'initial' }],
        editable: 'ALL',
        columns: [
          { prop: 'name', component: () => editor, trim: true, required: true },
        ],
      });

      await flush();
      await getEditor(screen).fill('   ');
      await flush();
      expect(hasNode(screen, '.clarity-xtable--cell-editor-error')).toBe(false);
      await blurEditor(screen);
      await flush();
      expect(screen.tableRef.value.dataSource.data[0].name).toBe('');
      expect(hasNode(screen, '.clarity-xtable--cell-editor-error')).toBe(true);
      screen.unmount();
    });

    it('列级 trim 在表级关闭时仍可去空格', async () => {
      const editor = createEditor();

      const screen = await mountEditorTable({
        data: [{ id: 'a', name: '  x  ' }],
        editable: 'ALL',
        trim: false,
        columns: [{ prop: 'name', component: () => editor, trim: true }],
      });

      await flush();
      await blurEditor(screen);
      await flush();
      expect(screen.tableRef.value.dataSource.data[0].name).toBe('x');
      screen.unmount();
    });

    it('表级 trim 在列未配置时生效', async () => {
      const editor = createEditor();

      const screen = await mountEditorTable({
        data: [{ id: 'a', name: '  y  ' }],
        editable: 'ALL',
        trim: true,
        columns: [{ prop: 'name', component: () => editor }],
      });

      await flush();
      await blurEditor(screen);
      await flush();
      expect(screen.tableRef.value.dataSource.data[0].name).toBe('y');
      screen.unmount();
    });

    it('只读列失焦不提交 trim', async () => {
      const editor = createEditor();

      const screen = await mountEditorTable({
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
      await expect.element(getEditor(screen)).toBeDisabled();
      expect(screen.tableRef.value.dataSource.data[0].name).toBe('  z  ');
      screen.unmount();
    });
  });

  describe('trigger 与即时校验', () => {
    it('未配置 trigger 时每次输入都会校验', async () => {
      const editor = createEditor();

      const screen = await mountEditorTable({
        data: [{ id: 'a', name: 'ok' }],
        editable: 'ALL',
        columns: [{ prop: 'name', component: () => editor, required: true }],
      });

      await flush();
      await getEditor(screen).fill('');
      await flush();
      expect(hasNode(screen, '.clarity-xtable--cell-editor-error')).toBe(true);
      await getEditor(screen).fill('filled');
      await flush();
      expect(hasNode(screen, '.clarity-xtable--cell-editor-error')).toBe(false);
      screen.unmount();
    });

    it('配置 trigger=blur 时仅失焦校验且输入过程不标错', async () => {
      const editor = createEditor();

      const screen = await mountEditorTable({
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
      await getEditor(screen).fill('');
      await flush();
      expect(hasNode(screen, '.clarity-xtable--cell-editor-error')).toBe(false);
      await blurEditor(screen);
      await flush();
      expect(hasNode(screen, '.clarity-xtable--cell-editor-error')).toBe(true);
      screen.unmount();
    });

    it('rules.trigger=blur 时与列级 trigger 等价，仅失焦校验', async () => {
      const editor = createEditor();

      const screen = await mountEditorTable({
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
      await getEditor(screen).fill('');
      await flush();
      expect(hasNode(screen, '.clarity-xtable--cell-editor-error')).toBe(false);
      await blurEditor(screen);
      await flush();
      expect(hasNode(screen, '.clarity-xtable--cell-editor-error')).toBe(true);
      expect(
        screen.container.querySelector('.clarity-xtable--cell-editor-msg')
          .textContent,
      ).toBe('name required');
      screen.unmount();
    });

    it('rules 含 trigger 时 number 必填仍能通过有效数字', async () => {
      const rows = shallowRef([{ id: 'a', qty: 9311 }]);

      const { screen, validation } = await mountValidate({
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
      screen.unmount();
    });

    it('trigger 存在时 tbody focusout 只 trim 不顺带校验', async () => {
      const editor = createEditor();

      const screen = await mountEditorTable({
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
      await blurEditor(screen);
      await flush();
      expect(screen.tableRef.value.dataSource.data[0].name).toBe('');
      expect(hasNode(screen, '.clarity-xtable--cell-editor-error')).toBe(false);
      screen.unmount();
    });
  });

  describe('错误展示', () => {
    it('校验失败时使用 help 作为 title，showMessage=false 时回退 extra', async () => {
      const editor = createEditor();

      const withHelp = await mountEditorTable({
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
      await getEditor(withHelp).fill('x');
      await getEditor(withHelp).fill('');
      await flush();
      expect(
        withHelp.container
          .querySelector('.clarity-xtable--cell-editor')
          .getAttribute('title'),
      ).toBe('必填说明');
      withHelp.unmount();

      const hidden = await mountEditorTable({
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
      await getEditor(hidden).fill('x');
      await getEditor(hidden).fill('');
      await flush();
      expect(hasNode(hidden, '.clarity-xtable--cell-editor-error')).toBe(true);
      expect(
        hidden.container
          .querySelector('.clarity-xtable--cell-editor')
          .getAttribute('title'),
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

      const { screen, validation } = await mountValidate({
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
      screen.unmount();
    });

    it('同字段旧异步校验不能覆盖已完成后重新启动的任务', async () => {
      const row = { id: 'a', name: '' };

      const pending = [];

      const { screen, validation } = await mountValidate({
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
      screen.unmount();
    });

    it.each(['remove', 'replace', 'clear'])(
      '%s 后异步单元格校验不写入过期错误且不取消其他字段',
      async (operation) => {
        const row = { id: 'a', name: '', other: '' };

        const rows = shallowRef([row]);

        const byKey = shallowRef(new Map([['a', row]]));

        const index = computed(() => ({ byKey: byKey.value }));

        const pending = {};

        const { screen, validation } = await mountValidate({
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
        expect(
          validation.validateErrorMap.value[errKey('a', 'name')],
        ).toBeUndefined();
        screen.unmount();
      },
    );

    it('整表 validate 会使进行中的 validateCell 失效', async () => {
      const row = { id: 'a', name: '' };

      const pending = [];

      const { screen, validation } = await mountValidate({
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
      expect(
        validation.validateErrorMap.value[errKey('a', 'name')],
      ).toBeUndefined();
      screen.unmount();
    });

    it('卸载后迟到的异步校验结果不写入错误映射', async () => {
      const row = { id: 'a', name: '' };

      let resolveValidator;

      const { screen, validation } = await mountValidate({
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

      screen.unmount();
      resolveValidator(new Error('late'));
      await task;
      expect(validation.validateErrorMap.value).toEqual({});
    });

    it('无规则字段的 validateCell 直接通过', async () => {
      const row = { id: 'a', name: 'x' };

      const { screen, validation } = await mountValidate({
        props: { rowKey: 'id', editable: 'ALL' },
        tableColumns: ref([{ prop: 'name' }]),
        filteredData: shallowRef([row]),
        rowIndex: { index: shallowRef({ byKey: new Map([['a', row]]) }) },
      });

      await expect(validation.validateCell(row, 'name')).resolves.toBe(true);
      expect(validation.validateErrorMap.value).toEqual({});
      screen.unmount();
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

      const { screen, validation } = await mountValidate({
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
      screen.unmount();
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

      const { screen, validation } = await mountValidate({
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
      expect(
        validation.validateErrorMap.value[errKey('c', 'name')],
      ).toBeTruthy();
      expect(scrolled).toEqual([]);
      raf.mockRestore();
      screen.unmount();
    });

    it('树表整表校验只覆盖 viewRows，折叠子行不参与；展开后纳入', async () => {
      const child = { id: 'c', name: '' };

      const root = { id: 'r', name: 'ok', children: [child] };

      const flatRows = shallowRef([root, child]);

      const viewRows = shallowRef([root]);

      const filteredData = shallowRef([root]);

      const { screen, validation } = await mountValidate({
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
      expect(
        validation.validateErrorMap.value[errKey('r', 'name')],
      ).toBeUndefined();
      screen.unmount();
    });

    it('指定折叠行仍可按行校验，整表范围仍不含该行', async () => {
      const child = { id: 'c', name: '' };

      const root = { id: 'r', name: 'ok', children: [child] };

      const viewRows = shallowRef([root]);

      const { screen, validation } = await mountValidate({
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
      expect(
        validation.validateErrorMap.value[errKey('c', 'name')],
      ).toBeTruthy();

      validation.clearValidate();
      await expect(
        validation.validate(undefined, undefined, false),
      ).resolves.toEqual([root]);
      expect(validation.validateErrorMap.value).toEqual({});
      screen.unmount();
    });

    it('树表存活行按 viewRows 差量清理，不依赖源序 flatRows', async () => {
      const a = { id: 'a', name: '' };

      const b = { id: 'b', name: '' };

      const flatRows = shallowRef([a, b]);

      const viewRows = shallowRef([a, b]);

      const filteredData = shallowRef([a, b]);

      const { screen, validation } = await mountValidate({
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
      expect(
        validation.validateErrorMap.value[errKey('a', 'name')],
      ).toBeTruthy();
      expect(
        validation.validateErrorMap.value[errKey('b', 'name')],
      ).toBeTruthy();

      // 折叠 / 筛选后 b 离开视图；源序 flatRows 仍含 b，alive 必须以 viewRows 为准
      viewRows.value = [a];
      await flush();
      expect(
        validation.validateErrorMap.value[errKey('a', 'name')],
      ).toBeTruthy();
      expect(
        validation.validateErrorMap.value[errKey('b', 'name')],
      ).toBeUndefined();
      screen.unmount();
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

      const { screen, validation } = await mountValidate({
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
      screen.unmount();
    });

    it('updateRow 后 currentRow 与行身份同步', async () => {
      const onCurrentChange = vi.fn();
      const screen = await mountEditorTable({
        data: [{ id: 'a', name: 'old' }],
        columns: baseColumns,
        highlightCurrentRow: true,
        onCurrentChange,
      });

      await flush();
      const before = screen.tableRef.value.dataSource.data[0];

      screen.tableRef.value.setCurrentRow(before);
      await flush();
      screen.tableRef.value.updateRow(before, { name: 'new' });
      await flush();

      const after = screen.tableRef.value.dataSource.data[0];

      expect(after).not.toBe(before);
      expect(after.name).toBe('new');
      expect(hasNode(screen, '.clarity-xtable--row-current')).toBe(true);

      const emittedBefore = onCurrentChange.mock.calls.length;

      screen.tableRef.value.setCurrentRow(after);
      await flush();
      expect(onCurrentChange.mock.calls.length).toBe(emittedBefore);
      screen.unmount();
    });

    it('动态 required 按当前行求值而不是将函数视为必填', async () => {
      const screen = await mountEditorTable({
        data: [{ id: 'a', name: '', mandatory: false }],
        columns: [{ prop: 'name', required: (row) => row.mandatory }],
      });

      await flush();
      await expect(screen.tableRef.value.validate()).resolves.toBeDefined();
      screen.tableRef.value.updateRow(
        screen.tableRef.value.dataSource.data[0],
        { mandatory: true },
      );
      await flush();
      await expect(
        screen.tableRef.value.validate(undefined, undefined, false),
      ).rejects.toThrow();
      screen.unmount();
    });

    it('rules 内 required 函数按行求值', async () => {
      const screen = await mountEditorTable({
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
        screen.tableRef.value.validate(
          screen.tableRef.value.dataSource.data[0],
          undefined,
          false,
        ),
      ).resolves.toBeDefined();
      await screen.tableRef.value
        .validate(screen.tableRef.value.dataSource.data[1], undefined, false)
        .then(
          () => {
            throw new Error('expected validation failure');
          },
          (error) => {
            expect(error.errors?.[0]?.message).toBe('need name');
          },
        );
      screen.unmount();
    });
  });

  describe('删除行关联状态', () => {
    it('引擎删除行时清理其选择与当前行', async () => {
      const onSelectionChange = vi.fn();
      const screen = await mountEditorTable({
        data: makeRows(2),
        columns: [{ type: 'selection' }, ...baseColumns],
        highlightCurrentRow: true,
        onSelectionChange,
      });

      await flush();
      const row = screen.tableRef.value.dataSource.data[0];

      screen.tableRef.value.toggleRowSelection(row, true);
      screen.tableRef.value.setCurrentRow(row);
      await flush();
      expect(hasNode(screen, '.clarity-xtable--row-current')).toBe(true);
      screen.tableRef.value.removeRow(row);
      await flush();
      expect(screen.tableRef.value.getSelectionRows()).toEqual([]);
      expect(onSelectionChange.mock.lastCall?.[0]).toEqual([]);
      expect(hasNode(screen, '.clarity-xtable--row-current')).toBe(false);
      screen.unmount();
    });

    it('清空全部数据时清理选择状态', async () => {
      const screen = await mountEditorTable({
        data: makeRows(2),
        columns: [{ type: 'selection' }, ...baseColumns],
      });

      await flush();
      screen.tableRef.value.toggleRowSelection(
        screen.tableRef.value.dataSource.data[0],
        true,
      );
      screen.tableRef.value.toggleRowSelection(
        screen.tableRef.value.dataSource.data[1],
        true,
      );
      screen.tableRef.value.removeRow();
      await flush();
      expect(screen.tableRef.value.dataSource.data).toEqual([]);
      expect(screen.tableRef.value.getSelectionRows()).toEqual([]);
      screen.unmount();
    });

    it('删除树父行时清理子树展开键', async () => {
      const onUpdateExpandedRowKeys = vi.fn();
      const data = [
        {
          id: 'p',
          name: 'parent',
          children: [{ id: 'c', name: 'child' }],
        },
        { id: 'q', name: 'keep' },
      ];

      const screen = await mountEditorTable({
        data,
        columns: [{ prop: 'name' }],
        treeProps: { children: 'children' },
        'onUpdate:expandedRowKeys': onUpdateExpandedRowKeys,
      });

      await flush();
      await screen.tableRef.value.toggleRowExpansion(
        screen.tableRef.value.dataSource.data[0],
        true,
      );
      await flush();
      expect(
        screen.container.querySelectorAll('.clarity-xtable--row').length,
      ).toBeGreaterThan(2);
      screen.tableRef.value.removeRow(screen.tableRef.value.dataSource.data[0]);
      await flush();
      const expanded = onUpdateExpandedRowKeys.mock.lastCall?.[0];

      expect(
        screen.tableRef.value.dataSource.data.map((row) => row.id),
      ).toEqual(['q']);
      expect(expanded).toEqual([]);
      screen.unmount();
    });
  });

  describe('编辑事件', () => {
    it('编辑提交时派发 data-change 与 values-change', async () => {
      const editor = createEditor();
      const onValuesChange = vi.fn();
      const onDataChange = vi.fn();

      const screen = await mountEditorTable({
        data: [{ id: 'a', name: 'old' }],
        editable: 'ALL',
        columns: [{ prop: 'name', component: () => editor }],
        onValuesChange,
        onDataChange,
      });

      await flush();
      await getEditor(screen).fill('new');
      await flush();
      expect(onValuesChange).toHaveBeenCalled();
      expect(onDataChange.mock.lastCall?.[0]?.[0]?.name).toBe('new');
      screen.unmount();
    });

    it('按键已派发后失焦 flush 不重复 values-change / data-change', async () => {
      const editor = createEditor();
      const onValuesChange = vi.fn();
      const onDataChange = vi.fn();

      const screen = await mountEditorTable({
        data: [{ id: 'a', name: 'old' }],
        editable: 'ALL',
        columns: [{ prop: 'name', component: () => editor }],
        onValuesChange,
        onDataChange,
      });

      await flush();
      await getEditor(screen).fill('new');
      await flush();

      const valuesAfterDraft = onValuesChange.mock.calls.length;

      const dataAfterDraft = onDataChange.mock.calls.length;

      expect(valuesAfterDraft).toBeGreaterThan(0);
      await blurEditor(screen);
      await flush();
      expect(onValuesChange.mock.calls.length).toBe(valuesAfterDraft);
      expect(onDataChange.mock.calls.length).toBe(dataAfterDraft);
      expect(screen.tableRef.value.dataSource.data[0].name).toBe('new');
      screen.unmount();
    });

    it('trigger=blur 时 trim 改变值才额外派发，仅身份 flush 不重复', async () => {
      const editor = createEditor();
      const onValuesChange = vi.fn();

      const screen = await mountEditorTable({
        data: [{ id: 'a', name: 'old' }],
        editable: 'ALL',
        trim: true,
        columns: [{ prop: 'name', component: () => editor, trigger: 'blur' }],
        onValuesChange,
      });

      await flush();
      await getEditor(screen).fill('new');
      await flush();

      const valuesAfterDraft = onValuesChange.mock.calls.length;

      await blurEditor(screen);
      await flush();
      expect(onValuesChange.mock.calls.length).toBe(valuesAfterDraft);
      expect(screen.tableRef.value.dataSource.data[0].name).toBe('new');

      await getEditor(screen).fill('pad ');
      await flush();

      const valuesBeforeTrim = onValuesChange.mock.calls.length;

      await blurEditor(screen);
      await flush();
      expect(onValuesChange.mock.calls.length).toBe(valuesBeforeTrim + 1);
      expect(screen.tableRef.value.dataSource.data[0].name).toBe('pad');
      screen.unmount();
    });

    it('同格连续按键合并为一条历史，失焦后一次 undo 还原', async () => {
      const editor = createEditor();

      const screen = await mountEditorTable({
        data: [{ id: 'a', name: 'old' }],
        editable: 'ALL',
        columns: [{ prop: 'name', component: () => editor }],
      });

      await flush();
      await getEditor(screen).fill('n');
      await getEditor(screen).fill('ne');
      await getEditor(screen).fill('new');
      await flush();
      await blurEditor(screen);
      await flush();
      expect(screen.tableRef.value.dataSource.data[0].name).toBe('new');
      expect(screen.tableRef.value.undo()).toBe(true);
      await flush();
      expect(screen.tableRef.value.dataSource.data[0].name).toBe('old');
      expect(screen.tableRef.value.undo()).toBe(false);
      screen.unmount();
    });

    it('未失焦切换编辑行时仍 flush 延迟编辑并支持 undo', async () => {
      const editor = createEditor();

      const screen = await mountEditorTable({
        data: [
          { id: 'a', name: 'old' },
          { id: 'b', name: 'keep' },
        ],
        editable: 'CLICK',
        columns: [{ prop: 'name', component: () => editor }],
      });

      await flush();
      await screen.getByRole('gridcell', { name: 'old' }).click();
      await flush();
      await getEditor(screen).fill('typed');
      await flush();
      await screen.getByRole('gridcell', { name: 'keep' }).click();
      await flush();
      expect(
        screen.tableRef.value.dataSource.data.map((row) => row.name),
      ).toEqual(['typed', 'keep']);
      expect(screen.tableRef.value.undo()).toBe(true);
      await flush();
      expect(
        screen.tableRef.value.dataSource.data.map((row) => row.name),
      ).toEqual(['old', 'keep']);
      screen.unmount();
    });

    it('编辑中 updateRow 会先 flush 延迟编辑并支持 undo', async () => {
      const editor = createEditor();

      const screen = await mountEditorTable({
        data: [{ id: 'a', name: 'old' }],
        editable: 'ALL',
        columns: [{ prop: 'name', component: () => editor }],
      });

      await flush();
      await getEditor(screen).fill('typed');
      await flush();
      screen.tableRef.value.updateRow(
        screen.tableRef.value.dataSource.data[0],
        { name: 'patched' },
      );
      await flush();
      expect(screen.tableRef.value.dataSource.data[0].name).toBe('patched');
      expect(screen.tableRef.value.undo()).toBe(true);
      await flush();
      expect(screen.tableRef.value.dataSource.data[0].name).toBe('old');
      screen.unmount();
    });
  });

  describe('编辑模式开关', () => {
    it('editable 为 CLICK 模式时，点击后仅当前行可编辑', async () => {
      const screen = await mountEditorTable({
        data: makeRows(3),
        columns: [
          { prop: 'name', label: '名称', key: 'name', component: createEditor },
          { prop: 'id', label: 'ID', key: 'id' },
        ],
        editable: 'CLICK',
      });

      await flush();

      expect(hasNode(screen, '.clarity-xtable--row-editable')).toBe(false);

      await screen.getByRole('gridcell', { name: '产品1' }).click();
      await flush();

      const editableRows = screen.container.querySelectorAll(
        '.clarity-xtable--row-editable',
      );

      expect(editableRows).toHaveLength(1);
      expect(editableRows[0].getAttribute('data-v-row-key')).toBe('r1');

      screen.unmount();
    });

    it('editable 未设置时行不添加 editable class', async () => {
      const screen = await mountEditorTable({
        data: makeRows(2),
        columns: baseColumns,
      });

      await flush();

      expect(hasNode(screen, '.clarity-xtable--row-editable')).toBe(false);

      screen.unmount();
    });

    it('readonly=true 时行不可编辑', async () => {
      const screen = await mountEditorTable({
        data: makeRows(2),
        columns: [
          { prop: 'name', label: '名称', key: 'name', component: createEditor },
        ],
        editable: 'CLICK',
        readonly: true,
      });

      await flush();

      await screen.getByRole('gridcell', { name: '产品0' }).click();
      await flush();

      expect(hasNode(screen, '.clarity-xtable--row-editable')).toBe(false);

      screen.unmount();
    });
  });

  describe('选择列与展开作用域', () => {
    it('selection 自定义 render 包在 cell-selection 容器内', async () => {
      const screen = await mountEditorTable({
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
      const cell = screen.container.querySelector(
        'tbody .clarity-xtable--cell-selection',
      );

      expect(cell).not.toBeNull();
      expect(cell.querySelector('.sel-custom').textContent).toBe('r0');
      screen.unmount();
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

        const screen = await mountEditorTable({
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
        await expect.element(getEditor(screen).nth(0)).toBeVisible();
        expect(hasNode(screen, '.clarity-xtable--row-editable')).toBe(false);

        await blurEditor(screen);
        expect(screen.tableRef.value.dataSource.data[0].name).toBe('x');
        if (_label === '函数') {
          expect(
            screen.container.querySelectorAll('tr[data-v-row-key="b"] td input')
              .length,
          ).toBe(0);
        }

        screen.unmount();
      },
    );

    it('列 editable=false 在 CLICK 未进编辑时不渲染编辑器', async () => {
      const editor = createEditor();

      const screen = await mountEditorTable({
        data: [{ id: 'a', name: 'n' }],
        editable: 'CLICK',
        columns: [{ prop: 'name', component: () => editor, editable: false }],
      });

      await flush();
      expect(hasNode(screen, 'td input')).toBe(false);
      screen.unmount();
    });
  });
});
