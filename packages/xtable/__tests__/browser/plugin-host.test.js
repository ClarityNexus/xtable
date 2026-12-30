import { describe, expect, it, vi } from 'vitest';
import { h, nextTick, onBeforeUnmount, watch } from 'vue';
import {
  pluginApiVersion,
  registerTablePlugins,
} from '@claritynexus/xtable/internal/plugins/plugin-bootstrap';
import {
  mountTable,
  mountTableWithApi,
} from '@claritynexus/devkit/helpers/browser/mount-table';

describe('表格插件宿主集成', () => {
  it.each(['', false, 0])('保留插件提供的单元格内容 %j', async (content) => {
    const screen = await mountTable({
      props: {
        rowKey: 'id',
        pager: false,
        plugins: [
          {
            name: 'demo.content',
            apiVersion: pluginApiVersion,
            setup(context) {
              context.hook('cell.requiresContent', () => true);
              context.hook('cell.displayContent', () => content);
            },
          },
        ],
        data: [{ id: 'a', name: '原内容' }],
        columns: [{ prop: 'name' }],
      },
    });

    await expect
      .poll(() => screen.container.querySelector('tbody td'))
      .not.toBeNull();
    expect(screen.container.querySelector('tbody td').textContent.trim()).toBe(
      content === 0 ? '0' : '',
    );
  });

  it('自定义插件可以组合渲染、状态和展开内容', async () => {
    const plugins = ['first', 'second'].map((name) => ({
      name: `demo.${name}`,
      apiVersion: pluginApiVersion,
      setup(context) {
        context.hook('header.affordance', ({ column }) =>
          name === 'first' && column.prop === 'name'
            ? h('span', { class: 'custom-header' }, 'HEADER')
            : null,
        );
        context.hook('cell.state', (state) => ({
          ...state,
          class: [state.class, `custom-${name}`],
          selected: true,
        }));
        context.hook('cell.decoration', (decoration) => ({
          ...decoration,
          style: {
            ...decoration?.style,
            [name === 'first' ? 'color' : 'backgroundColor']:
              name === 'first' ? 'red' : 'yellow',
          },
        }));
        context.hook('cell.requiresContent', () => true);
        context.hook('cell.displayContent', (content) => `${content}-${name}`);
        if (name === 'second') return;

        context.hook('row.expandedContent', ({ row }) =>
          h('span', { class: 'custom-detail' }, row.name),
        );
        context.hook('body.focusOverlay', () =>
          h('span', { class: 'custom-overlay' }, 'OVERLAY'),
        );
        context.hook('table.bind', ({ actions }) => {
          actions.custom = () => true;
        });
      },
    }));
    const screen = await mountTable({
      props: {
        plugins,
        rowKey: 'id',
        pager: false,
        data: [{ id: 'a', name: 'A' }],
        columns: [{ type: 'expand' }, { prop: 'name' }],
        defaultExpandedRowKeys: ['a'],
      },
    });

    await expect.element(screen.getByText('HEADER')).toBeVisible();
    await expect.element(screen.getByText('OVERLAY')).toBeInTheDocument();
    expect(screen.container.querySelector('.custom-detail').textContent).toBe(
      'A',
    );
    const cell = screen.container.querySelector('td[data-v-col-key="name"]');
    expect(cell.textContent.trim()).toBe('A-first-second');
    expect([...cell.classList]).toEqual(
      expect.arrayContaining(['custom-first', 'custom-second']),
    );
    expect(cell.getAttribute('aria-selected')).toBe('true');
    expect(cell.style.color).toBe('red');
    expect(cell.style.backgroundColor).toBe('yellow');
  });

  it('未安装扩展插件时不暴露扩展 API 或应用扩展样式', async () => {
    const screen = await mountTableWithApi({
      props: {
        rowKey: 'id',
        pager: false,
        plugins: [],
        data: [{ id: '1', name: 'Alice', amount: 10, trend: [1, 2, 3] }],
        columns: [
          { prop: 'name' },
          { prop: 'amount' },
          { prop: 'trend', sparkline: 'bar' },
        ],
        pivot: { rows: ['name'], values: [{ field: 'amount' }] },
        cellRange: true,
        find: true,
        cellRules: [
          {
            field: 'amount',
            type: '>',
            value: 0,
            style: { color: 'red' },
            className: 'rule-hit',
          },
        ],
        cellClassName: 'host-cell',
      },
    });

    await expect.element(screen.getByText('Alice')).toBeVisible();
    expect(screen.tableRef.value.getFilteredAndSortedData()[0].name).toBe(
      'Alice',
    );
    for (const name of [
      'getPivotChartData',
      'getPivotDrilldown',
      'downloadXlsx',
      'findNext',
      'getSelectionBox',
    ]) {
      expect(screen.tableRef.value[name]).toBeUndefined();
    }
    expect(
      screen.container.querySelector('.clarity-xtable-find-bar'),
    ).toBeNull();
    expect(screen.container.querySelector('.rule-hit')).toBeNull();
    expect(screen.container.querySelector('tbody svg')).toBeNull();
    expect(
      screen.container
        .querySelector('tbody td')
        .classList.contains('host-cell'),
    ).toBe(true);
  });

  it('自定义插件可以扩展表格渲染和公开方法', async () => {
    const plugin = {
      name: 'demo.banner',
      apiVersion: pluginApiVersion,
      setup({ hook, slot, expose }) {
        hook('table.connect', (pipeline) => {
          pipeline.extension.buildPublicApi.push(() => ({
            ping: () => 'pong',
          }));
          pipeline.emit('banner-ready', 'ok');
        });
        hook('table.bind', () => expose('bound', () => true));
        slot('chrome', () => '自定义插件');
      },
    };
    const onBannerReady = vi.fn();
    const screen = await mountTableWithApi({
      props: {
        rowKey: 'id',
        pager: false,
        plugins: [plugin],
        data: [{ id: '1', name: 'A' }],
        columns: [{ prop: 'name' }],
        onBannerReady,
      },
    });

    expect(screen.container.textContent).toContain('自定义插件');
    expect(screen.tableRef.value.ping()).toBe('pong');
    expect(screen.tableRef.value.bound()).toBe(true);
    expect(onBannerReady).toHaveBeenCalledWith('ok');
  });

  it('同一个插件定义在不同表格中保持状态隔离', async () => {
    const destroyed = vi.fn();
    const changed = vi.fn();
    const plugin = {
      name: 'demo.isolated',
      apiVersion: pluginApiVersion,
      setup({ hook, expose }) {
        hook('table.bind', ({ table }) => {
          const source = table.dataSource;
          watch(() => source.data, changed);
          onBeforeUnmount(destroyed);
          expose('readName', () => source.data[0].name);
        });
      },
    };
    const first = await mountTableWithApi({
      props: {
        rowKey: 'id',
        pager: false,
        plugins: [plugin],
        data: [{ id: '1', name: 'First' }],
        columns: [{ prop: 'name' }],
      },
    });
    const second = await mountTableWithApi({
      props: {
        rowKey: 'id',
        pager: false,
        plugins: [plugin],
        data: [{ id: '2', name: 'Second' }],
        columns: [{ prop: 'name' }],
      },
    });

    expect(first.tableRef.value.readName()).toBe('First');
    expect(second.tableRef.value.readName()).toBe('Second');
    changed.mockClear();
    first.state.data = [{ id: '1', name: 'Updated first' }];
    await nextTick();
    expect(changed).toHaveBeenCalledTimes(1);
    expect(second.tableRef.value.readName()).toBe('Second');

    await first.unmount();
    expect(destroyed).toHaveBeenCalledTimes(1);
    await second.unmount();
    expect(destroyed).toHaveBeenCalledTimes(2);
  });

  it('自定义插件可以通过通用事务写入数据并发送事件', async () => {
    const onInserted = vi.fn();
    const onPluginError = vi.fn();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const plugin = {
      name: 'demo.rows',
      apiVersion: pluginApiVersion,
      setup({ hook }) {
        hook('table.bind', (api) => {
          expect(api.exportOptions).toBeUndefined();
          expect(api.selectionOptions).toBeUndefined();
          expect(api.searchOptions).toBeUndefined();
          expect(api.sheetOptions).toBeUndefined();
          expect(api.table).not.toHaveProperty('runRowFillBatch');
          expect(api.table).not.toHaveProperty('chartOpen');
          api.expose('insertDemoRow', () => {
            api.table.runInsertRowsBatch([{ id: '2', name: 'B' }], () => true);
            api.emit('inserted', '2');
            api.emit('unobserved');
            api.reportError({ plugin: plugin.name, operation: 'demo' });
          });
        });
      },
    };

    try {
      const screen = await mountTableWithApi({
        props: {
          plugins: [plugin],
          rowKey: 'id',
          pager: false,
          data: [{ id: '1', name: 'A' }],
          columns: [{ prop: 'name' }],
          onInserted,
          onPluginError,
        },
      });
      screen.tableRef.value.insertDemoRow();
      await expect.element(screen.getByText('B')).toBeVisible();
      expect(onInserted).toHaveBeenCalledWith('2');
      expect(onPluginError).toHaveBeenCalledWith({
        plugin: 'demo.rows',
        operation: 'demo',
      });
      expect(warn).not.toHaveBeenCalled();
      expect(screen.tableRef.value.undo()).toBe(true);
      await expect.element(screen.getByText('B')).not.toBeInTheDocument();
      await screen.unmount();
    } finally {
      warn.mockRestore();
    }
  });

  it('默认插件可注册且空插件列表可以覆盖默认值', async () => {
    const plugin = {
      name: 'demo.default',
      apiVersion: pluginApiVersion,
      setup({ expose }) {
        expose('readDefault', () => 'ready');
      },
    };
    const withDefaults = {
      install(app) {
        registerTablePlugins(app, [plugin]);
      },
    };
    const props = {
      plugins: undefined,
      rowKey: 'id',
      pager: false,
      data: [{ id: '1', name: 'Alice' }],
      columns: [{ prop: 'name' }],
    };
    const defaults = await mountTableWithApi({
      props,
      global: { plugins: [withDefaults] },
    });
    const ordinary = await mountTableWithApi({ props });
    const override = await mountTableWithApi({
      props: { ...props, plugins: [] },
      global: { plugins: [withDefaults] },
    });

    expect(defaults.tableRef.value.readDefault()).toBe('ready');
    expect(ordinary.tableRef.value.readDefault).toBeUndefined();
    expect(override.tableRef.value.readDefault).toBeUndefined();
    await defaults.unmount();
    await ordinary.unmount();
    await override.unmount();
  });
});
