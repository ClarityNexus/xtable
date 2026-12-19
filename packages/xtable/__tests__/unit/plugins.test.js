import { h, watch, onBeforeUnmount } from 'vue';
import {
  installPlugins,
  createPluginHost,
  registerTablePlugins,
  pluginApiVersion,
} from '../../src/plugins/plugin-bootstrap';
import { ExportPlugin } from '@claritynexus/plugin-export';
import { PivotPlugin } from '@claritynexus/plugin-pivot';
import { RangePlugin } from '@claritynexus/plugin-range';
import { FindPlugin } from '@claritynexus/plugin-find';
import { ConditionalFormatPlugin } from '@claritynexus/plugin-format';
import { SparklinePlugin } from '@claritynexus/plugin-sparkline';
import { mountTable, autoCleanupDom } from './helpers/mount-table';
import { flush } from './helpers/async';
import { globalConfig, testUiAdapter } from './helpers/stubs';
import { UI_ADAPTER_KEY } from '@claritynexus/shared';
import { bindMenuActions } from '../../src/hooks/create-menu-actions';

const globalWithAdapter = {
  ...globalConfig,
  provide: { [UI_ADAPTER_KEY]: testUiAdapter },
};

describe('table plugin host (plug-and-play)', () => {
  autoCleanupDom();

  it.each([false, 0, ''])(
    'short-circuits on non-nullish result %j',
    (value) => {
      const host = createPluginHost();
      const last = vi.fn();
      const handler = vi.fn(() => value);
      host.hook('lookup', () => null);
      host.hook('lookup', () => undefined);
      host.hook('lookup', handler);
      host.hook('lookup', last);
      expect(host.runFirst('lookup', 'input')).toBe(value);
      expect(handler).toHaveBeenCalledWith('input');
      expect(last).not.toHaveBeenCalled();
      expect(host.runFirst('missing')).toBeUndefined();
    },
  );

  it('passes waterfall outputs including undefined and preserves void callback order', () => {
    const host = createPluginHost();
    const input = {};
    const first = vi.fn(() => undefined);
    const second = vi.fn((value, extra) => [value, extra]);
    host.hook('transform', first);
    host.hook('transform', second);
    expect(host.run('transform', input, 'extra')).toEqual([undefined, 'extra']);
    expect(first).toHaveBeenCalledWith(input, 'extra');
    expect(second).toHaveBeenCalledWith(undefined, 'extra');
    expect(host.run('missing', input)).toBe(input);
    first.mockClear();
    second.mockClear();
    expect(host.runVoid('transform', input, 'extra')).toBeUndefined();
    expect(second).toHaveBeenCalledWith(input, 'extra');
    expect(first.mock.invocationCallOrder[0]).toBeLessThan(
      second.mock.invocationCallOrder[0],
    );
  });

  it.each(['register', 'hook', 'slot', 'expose'])(
    'validates %s registrations without corrupting existing handlers',
    (method) => {
      const host = createPluginHost();
      for (const [name, handler] of [
        ['', () => {}],
        [null, () => {}],
        ['valid', null],
      ]) {
        expect(() => host[method](name, handler)).toThrow();
      }
      const handler = vi.fn(() => 'result');
      host[method]('valid', handler);
      if (method === 'register' || method === 'expose') {
        expect(() => host[method]('valid', () => 'replacement')).toThrow();
      }
      if (method === 'register') {
        expect(host.has('valid')).toBe(true);
        expect(host.call('valid', 1)).toBe('result');
        expect(handler).toHaveBeenCalledWith(1);
        expect(host.call('missing')).toBeUndefined();
      } else if (method === 'expose') {
        const methods = host.getMethods();
        expect(Object.getPrototypeOf(methods)).toBeNull();
        host.expose('later', handler);
        expect(methods.later()).toBe('result');
        expect(methods.valid()).toBe('result');
      } else if (method === 'hook') {
        expect(host.run('valid', 1)).toBe('result');
      } else {
        expect(host.renderSlots('valid')).toEqual(['result']);
      }
    },
  );

  it('preserves provided falsey values and ordered slot nodes', () => {
    const host = createPluginHost();
    for (const value of [undefined, null, false, 0, '']) {
      host.provide('value', value);
      expect(host.inject('value', 'fallback')).toBe(value);
    }
    expect(host.inject('missing', 'fallback')).toBe('fallback');
    const props = { id: 1 };
    const first = h('span', 'first');
    const second = h('span', 'second');
    const render = vi.fn(() => [first, null, false, second]);
    host.slot('chrome', render);
    host.slot('chrome', () => null);
    host.slot('chrome', () => 'last');
    expect(host.renderSlots('chrome', props)).toEqual([first, second, 'last']);
    expect(render).toHaveBeenCalledWith(props);
    expect(host.renderSlots('missing')).toEqual([]);
  });

  it.each([
    null,
    { name: 'invalid', apiVersion: 2, setup() {} },
    { name: 'invalid', apiVersion: pluginApiVersion },
  ])(
    'validates the entire list before context creation or setup: %j',
    (invalid) => {
      const setup = vi.fn();
      const context = vi.fn();
      expect(() =>
        installPlugins(
          [{ name: 'valid', apiVersion: pluginApiVersion, setup }, invalid],
          context,
        ),
      ).toThrow('Invalid table plugin');
      expect(context).not.toHaveBeenCalled();
      expect(setup).not.toHaveBeenCalled();
    },
  );

  it.each(['', false, 0])(
    'preserves plugin display content %j',
    async (content) => {
      const wrapper = mountTable({
        plugins: [
          {
            name: 'demo.content',
            apiVersion: pluginApiVersion,
            setup(ctx) {
              ctx.hook('cell.requiresContent', () => true);
              ctx.hook('cell.displayContent', () => content);
            },
          },
        ],
        data: [{ id: 'a', name: 'original' }],
        columns: [{ prop: 'name' }],
      });
      await flush();
      expect(wrapper.find('tbody td').text()).toBe(content === 0 ? '0' : '');
      wrapper.unmount();
    },
  );

  it('composes menu actions without replacing previously registered actions', () => {
    const paste = vi.fn();
    const custom = vi.fn();
    const wrapper = vi.fn();
    const target = { paste, custom };
    const host = {
      run(name, actions) {
        expect(name).toBe('menu.actions');
        expect(actions.paste).toBe(paste);
        expect(actions.custom).toBe(custom);
        return { ...actions, paste: wrapper };
      },
    };
    expect(bindMenuActions(target, { host })).toBe(target);
    expect(target.paste).toBe(wrapper);
    expect(target.custom).toBe(custom);
    expect(typeof target.clear).toBe('function');
  });

  it('resolves nested plugin menu defaults and removes empty groups', async () => {
    const action = vi.fn();
    const wrapper = mountTable({
      plugins: [
        {
          name: 'demo.menu',
          apiVersion: pluginApiVersion,
          setup(ctx) {
            ctx.hook('menu.items', (items) => [
              ...items,
              {
                key: 'group',
                label: 'GROUP',
                children: [{ key: 'nested', label: 'NESTED', onClick: action }],
              },
            ]);
          },
        },
      ],
      data: [{ id: 'a', name: 'A' }],
      columns: [{ prop: 'name' }],
      contextMenu: [
        { key: 'nested' },
        {
          key: 'empty',
          label: 'EMPTY',
          children: [{ key: 'missing', requiresAction: true }],
        },
      ],
    });
    await flush();
    await wrapper.find('tbody td').trigger('contextmenu');
    await flush();
    const buttons = [
      ...document.querySelectorAll('.clarity-xtable--context-menu button'),
    ];
    expect(buttons.map((button) => button.textContent)).toEqual(['NESTED']);
    buttons[0].click();
    expect(action).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });

  it('custom rendering, state, expansion and menus work without commercial plugins', async () => {
    const action = vi.fn();
    const plugins = ['first', 'second'].map((name) => ({
      name: `demo.${name}`,
      apiVersion: pluginApiVersion,
      setup(ctx) {
        ctx.hook('header.affordance', ({ column }) =>
          name === 'first' && column.prop === 'name'
            ? h('span', { class: 'custom-header' }, 'HEADER')
            : null,
        );
        ctx.hook('cell.state', (state) => ({
          ...state,
          class: [state.class, `custom-${name}`],
          selected: true,
        }));
        ctx.hook('cell.decoration', (decoration) => ({
          ...decoration,
          style: {
            ...decoration?.style,
            [name === 'first' ? 'color' : 'backgroundColor']:
              name === 'first' ? 'red' : 'yellow',
          },
        }));
        ctx.hook('cell.requiresContent', () => true);
        ctx.hook('cell.displayContent', (content) => `${content}-${name}`);
        if (name === 'second') return;

        ctx.hook('row.expandedContent', ({ row }) =>
          h('span', { class: 'custom-detail' }, row.name),
        );
        ctx.hook('body.focusOverlay', () =>
          h('span', { class: 'custom-overlay' }, 'OVERLAY'),
        );
        ctx.hook('table.bind', ({ actions }) => {
          actions.custom = action;
        });
        ctx.hook('menu.items', (items) => [
          ...items,
          { key: 'custom', label: 'CUSTOM', requiresAction: true },
          { key: 'missing', label: 'MISSING', requiresAction: true },
        ]);
      },
    }));
    const wrapper = mountTable({
      plugins,
      data: [{ id: 'a', name: 'A' }],
      columns: [{ type: 'expand' }, { prop: 'name' }],
      defaultExpandedRowKeys: ['a'],
    });
    await flush();
    expect(wrapper.find('.custom-header').exists()).toBe(true);
    expect(wrapper.find('.custom-detail').text()).toBe('A');
    expect(wrapper.find('.custom-overlay').exists()).toBe(true);
    const cell = wrapper.find('td[data-v-col-key="name"]');
    expect(cell.text()).toBe('A-first-second');
    expect(cell.classes()).toEqual(
      expect.arrayContaining(['custom-first', 'custom-second']),
    );
    expect(cell.attributes('aria-selected')).toBe('true');
    expect(cell.element.style.color).toBe('red');
    expect(cell.element.style.backgroundColor).toBe('yellow');
    await cell.trigger('contextmenu');
    await flush();
    const buttons = [
      ...document.querySelectorAll('.clarity-xtable--context-menu button'),
    ];
    expect(buttons.some((button) => button.textContent === 'MISSING')).toBe(
      false,
    );
    buttons.find((button) => button.textContent === 'CUSTOM').click();
    expect(action).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });

  it.each([
    ['pivot', [PivotPlugin]],
    ['export', [ExportPlugin]],
    ['rendering', [ConditionalFormatPlugin, SparklinePlugin]],
  ])(
    'installs the %s domain without implicit unrelated ports',
    async (domain, plugins) => {
      const wrapper = mountTable({
        plugins,
        data: [{ id: 'a', name: 'A', amount: 2 }],
        columns: [{ prop: 'name' }, { prop: 'amount' }],
        pivot: {
          rows: ['name'],
          values: [{ id: 'sales', field: 'amount' }],
          totals: false,
        },
      });
      await flush();
      expect(typeof wrapper.vm.getPivotChartData).toBe(
        domain === 'pivot' ? 'function' : 'undefined',
      );
      expect(typeof wrapper.vm.downloadXlsx).toBe(
        domain === 'export' ? 'function' : 'undefined',
      );
      expect(wrapper.vm.getSelectionBox).toBeUndefined();
      expect(wrapper.vm.findNext).toBeUndefined();
      expect(wrapper.text()).toContain('A');
      wrapper.unmount();
    },
  );

  it('rejects duplicate ports across plugins at setup', () => {
    const setup = vi.fn((ctx) => {
      ctx.register('pivot.connect', () => ({}));
    });
    const plugins = ['first', 'second'].map((name) => ({
      name,
      apiVersion: pluginApiVersion,
      setup,
    }));
    expect(() => installPlugins(plugins, {})).toThrow('Duplicate plugin port');
  });

  it('renders and updates ordinary conditional formatting through cellRules', async () => {
    const wrapper = mountTable({
      plugins: [ConditionalFormatPlugin],
      data: [
        { id: 'a', amount: 0 },
        { id: 'b', amount: 50 },
        { id: 'c', amount: 100 },
      ],
      columns: [{ prop: 'amount' }],
      cellRules: [
        { field: 'amount', type: 'colorScale', scheme: 'greenYellowRed' },
        { field: 'amount', type: 'dataBar', color: '#409eff' },
        { field: 'amount', type: 'iconSet', icons: 'arrows' },
      ],
    });

    await flush();

    const cells = wrapper.findAll('tbody td');

    expect(cells.map((cell) => cell.element.style.backgroundColor)).toEqual([
      'rgb(103, 194, 58)',
      'rgb(230, 162, 60)',
      'rgb(245, 108, 108)',
    ]);
    expect(
      wrapper
        .findAll('.clarity-xtable--data-bar-fill')
        .map((bar) => bar.element.style.width),
    ).toEqual(['0%', '50%', '100%']);
    expect(cells.map((cell) => cell.text())).toEqual(['↓ 0', '→ 50', '↑ 100']);

    await wrapper.setProps({ cellRules: [] });
    await flush();

    expect(wrapper.find('.clarity-xtable--data-bar-fill').exists()).toBe(false);
    expect(wrapper.find('tbody td').element.style.backgroundColor).toBe('');
    wrapper.unmount();
  });

  it('rejects unsupported apiVersion before setup', () => {
    const setup = vi.fn();
    expect(() =>
      installPlugins([{ name: 'x', apiVersion: 2, setup }], {}),
    ).toThrow('Invalid table plugin or unsupported API version');
    expect(setup).not.toHaveBeenCalled();
  });

  it('updates sparkline type, target column, height and visibility', async () => {
    const wrapper = mountTable({
      plugins: [SparklinePlugin],
      data: [{ id: 'a', trend: [1, 3, 2], monthlySales: [10, 30, 20] }],
      columns: [{ prop: 'trend', sparkline: 'bar' }, { prop: 'monthlySales' }],
    });

    await flush();

    expect(wrapper.findAll('.clarity-xtable--sparkline')).toHaveLength(1);
    expect(wrapper.findAll('tbody td')[0].findAll('rect')).toHaveLength(3);

    await wrapper.setProps({
      columns: [
        { prop: 'trend' },
        { prop: 'monthlySales', sparkline: { variant: 'line', height: 36 } },
      ],
    });
    await flush();

    const cells = wrapper.findAll('tbody td');

    expect(cells[0].find('svg').exists()).toBe(false);
    expect(cells[1].find('svg').attributes('height')).toBe('36');
    expect(cells[1].find('path').exists()).toBe(true);
    expect(cells[1].find('rect').exists()).toBe(false);

    await wrapper.setProps({
      columns: [{ prop: 'trend' }, { prop: 'monthlySales' }],
    });
    await flush();

    expect(wrapper.find('.clarity-xtable--sparkline').exists()).toBe(false);
    expect(wrapper.findAll('tbody td')[1].text()).toContain('10');
    wrapper.unmount();
  });

  it('core-only tables ignore every commercial opt-in and expose no commercial APIs', async () => {
    const wrapper = mountTable({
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
    });
    await flush();
    expect(wrapper.vm.getFilteredAndSortedData()[0].name).toBe('Alice');
    for (const name of [
      'getPivotChartData',
      'getPivotDrilldown',
      'downloadXlsx',
      'findNext',
      'getSelectionBox',
    ])
      expect(wrapper.vm[name]).toBeUndefined();
    expect(wrapper.find('.clarity-xtable-find-bar').exists()).toBe(false);
    expect(wrapper.find('.rule-hit').exists()).toBe(false);
    expect(wrapper.find('tbody svg').exists()).toBe(false);
    expect(wrapper.find('tbody td').classes()).toContain('host-cell');
    wrapper.unmount();
  });

  it('all commercial plugins compose independent of installation order', async () => {
    const plugins = [
      ExportPlugin,
      PivotPlugin,
      RangePlugin,
      FindPlugin,
      ConditionalFormatPlugin,
      SparklinePlugin,
    ];
    const props = {
      data: [
        { id: '1', name: 'A', amount: 2 },
        { id: '2', name: 'A', amount: 3 },
      ],
      columns: [{ prop: 'name' }, { prop: 'amount' }],
      pivot: {
        rows: ['name'],
        values: [{ id: 'sales', field: 'amount' }],
        totals: false,
      },
    };
    const forward = mountTable({ ...props, plugins });
    const reverse = mountTable({ ...props, plugins: [...plugins].reverse() });
    await flush();
    expect(
      reverse.vm.getPivotChartData().points.map((point) => point.value),
    ).toEqual([5]);
    expect(reverse.vm.getFilteredAndSortedData()).toEqual(
      forward.vm.getFilteredAndSortedData(),
    );
    expect(typeof reverse.vm.downloadXlsx).toBe('function');
    forward.unmount();
    reverse.unmount();
  });

  it('rejects duplicate names before setup', () => {
    const setup = vi.fn();
    const plugin = { name: 'example', apiVersion: pluginApiVersion, setup };

    expect(() => installPlugins([plugin, plugin], {})).toThrow(
      'Duplicate table plugin',
    );
    expect(setup).not.toHaveBeenCalled();
  });

  it('rejects duplicate public methods', () => {
    expect(() =>
      installPlugins(
        [
          {
            name: 'example',
            apiVersion: pluginApiVersion,
            setup: ({ expose }) => {
              expose('method', () => {});
              expose('method', () => {});
            },
          },
        ],
        {},
      ),
    ).toThrow('duplicate plugin method');
  });

  it('community tables render without export methods or export menu items', async () => {
    const wrapper = mountTable({
      plugins: [],
      data: [{ id: '1', name: 'Alice' }],
      columns: [{ prop: 'name', label: 'Name' }],
    });

    await flush();
    expect(wrapper.text()).toContain('Alice');
    expect(wrapper.vm.downloadXlsx).toBeUndefined();
    await wrapper.find('tbody td').trigger('contextmenu');
    expect(document.body.textContent).not.toContain('导出 Excel');
    expect(document.body.textContent).not.toContain('导入 Excel');
    wrapper.unmount();
  });

  it('the same plugin definition installs isolated state for each table', async () => {
    const destroyed = vi.fn();
    const changed = vi.fn();
    const plugin = {
      name: 'example',
      apiVersion: pluginApiVersion,
      setup: ({ hook, expose }) => {
        hook('table.bind', ({ table }) => {
          const source = table.dataSource;

          watch(() => source.data, changed);
          onBeforeUnmount(destroyed);
          expose('readName', () => source.data[0].name);
        });
      },
    };
    const first = mountTable({
      plugins: [plugin],
      data: [{ id: '1', name: 'First' }],
      columns: [{ prop: 'name' }],
    });
    const second = mountTable({
      plugins: [plugin],
      data: [{ id: '2', name: 'Second' }],
      columns: [{ prop: 'name' }],
    });

    await flush();
    expect(first.vm.readName()).toBe('First');
    expect(second.vm.readName()).toBe('Second');
    changed.mockClear();
    await first.setProps({ data: [{ id: '1', name: 'Updated first' }] });
    await flush();
    expect(changed).toHaveBeenCalledTimes(1);
    expect(first.vm.readName()).toBe('Updated first');
    expect(second.vm.readName()).toBe('Second');
    first.unmount();
    expect(destroyed).toHaveBeenCalledTimes(1);
    changed.mockClear();
    await second.setProps({ data: [{ id: '2', name: 'Updated second' }] });
    await flush();
    expect(changed).toHaveBeenCalledTimes(1);
    expect(second.vm.readName()).toBe('Updated second');
    second.unmount();
    expect(destroyed).toHaveBeenCalledTimes(2);
  });

  it('shared export definitions create independent instance methods', async () => {
    const first = mountTable({
      plugins: [ExportPlugin],
      data: [{ id: '1', name: 'First' }],
      columns: [{ prop: 'name' }],
    });
    const second = mountTable({
      plugins: [ExportPlugin],
      data: [{ id: '2', name: 'Second' }],
      columns: [{ prop: 'name' }],
    });
    await flush();
    expect(first.vm.downloadCsv).not.toBe(second.vm.downloadCsv);
    expect(first.vm.getFilteredAndSortedData()[0].name).toBe('First');
    expect(second.vm.getFilteredAndSortedData()[0].name).toBe('Second');
    first.unmount();
    expect(second.vm.getFilteredAndSortedData()[0].name).toBe('Second');
    second.unmount();
  });

  it('custom plugins extend the table via generic hooks without core changes', async () => {
    const custom = {
      name: 'demo.banner',
      apiVersion: pluginApiVersion,
      setup: ({ hook, slot, expose }) => {
        hook('table.connect', (pipeline) => {
          pipeline.extension.buildPublicApi.push(() => ({
            ping: () => 'pong',
          }));
          pipeline.emit('banner-ready', 'ok');
        });
        hook('table.bind', () => {
          expose('bound', () => true);
        });
        slot('chrome', () => 'CUSTOM-BANNER');
      },
    };
    const onBannerReady = vi.fn();
    const wrapper = mountTable({
      plugins: [custom],
      data: [{ id: '1', name: 'A' }],
      columns: [{ prop: 'name' }],
      onBannerReady,
    });
    await flush();
    expect(wrapper.text()).toContain('CUSTOM-BANNER');
    expect(wrapper.vm.ping()).toBe('pong');
    expect(wrapper.vm.bound()).toBe(true);
    expect(onBannerReady).toHaveBeenCalledWith('ok');
    wrapper.unmount();
  });

  it('custom plugins use generic transactions and report their own events without domain options', async () => {
    const onInserted = vi.fn();
    const onPluginError = vi.fn();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const plugin = {
      name: 'demo.rows',
      apiVersion: pluginApiVersion,
      setup: ({ hook }) => {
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
    const wrapper = mountTable({
      plugins: [plugin],
      data: [{ id: '1', name: 'A' }],
      columns: [{ prop: 'name' }],
      onInserted,
      onPluginError,
    });
    try {
      await flush();
      wrapper.vm.insertDemoRow();
      await flush();
      expect(wrapper.text()).toContain('B');
      expect(onInserted).toHaveBeenCalledWith('2');
      expect(onPluginError).toHaveBeenCalledWith({
        plugin: 'demo.rows',
        operation: 'demo',
      });
      expect(warn).not.toHaveBeenCalled();
      expect(wrapper.vm.undo()).toBe(true);
      await flush();
      expect(wrapper.text()).not.toContain('B');
    } finally {
      wrapper.unmount();
      warn.mockRestore();
    }
  });

  it('application defaults are isolated and explicit empty lists override them', async () => {
    const plugin = ExportPlugin;
    const registered = [plugin];
    const withDefaults = {
      install(app) {
        registerTablePlugins(app, registered);
        registered.length = 0;
      },
    };
    const props = {
      plugins: undefined,
      data: [{ id: '1', name: 'Alice' }],
      columns: [{ prop: 'name' }],
    };
    const defaults = mountTable(props, {
      global: { ...globalWithAdapter, plugins: [withDefaults] },
    });
    const ordinary = mountTable(props);
    const override = mountTable(
      { ...props, plugins: [] },
      { global: { ...globalWithAdapter, plugins: [withDefaults] } },
    );

    await flush();
    expect(typeof defaults.vm.downloadXlsx).toBe('function');
    expect(ordinary.vm.downloadXlsx).toBeUndefined();
    expect(override.vm.downloadXlsx).toBeUndefined();
    defaults.unmount();
    ordinary.unmount();
    override.unmount();
  });
});
