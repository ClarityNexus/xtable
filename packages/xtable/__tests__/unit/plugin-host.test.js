import { h, onBeforeUnmount, watch } from 'vue';
import {
  createPluginHost,
  installPlugins,
  pluginApiVersion,
  registerTablePlugins,
} from '@claritynexus/xtable/internal/plugins/plugin-bootstrap';
import { bindMenuActions } from '@claritynexus/xtable/internal/hooks/create-menu-actions';
import {
  autoCleanupDom,
  mountTable,
} from '@claritynexus/devkit/helpers/unit/mount-table';
import { flush } from '@claritynexus/devkit/helpers/unit/async';
import {
  globalConfig,
  testUiAdapter,
} from '@claritynexus/devkit/helpers/unit/ui-adapter';
import { UI_ADAPTER_KEY } from '@claritynexus/shared';

const globalWithAdapter = {
  ...globalConfig,
  provide: { [UI_ADAPTER_KEY]: testUiAdapter },
};

describe('表格插件宿主', () => {
  autoCleanupDom();

  it.each([false, 0, ''])('遇到非空值 %j 时停止继续查找 hook', (value) => {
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
  });

  it('按顺序传递 hook 结果并保留 void 调用顺序', () => {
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
    expect(first.mock.invocationCallOrder[0]).toBeLessThan(
      second.mock.invocationCallOrder[0],
    );
  });

  it.each(['register', 'hook', 'slot', 'expose'])(
    '%s 拒绝无效注册且保留已有内容',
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
      } else if (method === 'expose') {
        const methods = host.getMethods();
        expect(Object.getPrototypeOf(methods)).toBeNull();
        host.expose('later', handler);
        expect(methods.later()).toBe('result');
      } else if (method === 'hook') {
        expect(host.run('valid', 1)).toBe('result');
      } else {
        expect(host.renderSlots('valid')).toEqual(['result']);
      }
    },
  );

  it('保留 provide 的空值并按顺序渲染 slot', () => {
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
  });

  it('先验证全部插件再执行 setup', () => {
    const setup = vi.fn();
    const context = vi.fn();

    expect(() =>
      installPlugins(
        [{ name: 'valid', apiVersion: pluginApiVersion, setup }, null],
        context,
      ),
    ).toThrow('Invalid table plugin');
    expect(context).not.toHaveBeenCalled();
    expect(setup).not.toHaveBeenCalled();
  });

  it('组合菜单 action 时保留已有 action', () => {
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

  it.each(['', false, 0])('保留插件提供的单元格内容 %j', async (content) => {
    const wrapper = mountTable(
      {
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
      { global: globalWithAdapter },
    );

    await flush();
    expect(wrapper.find('tbody td').text()).toBe(content === 0 ? '0' : '');
    wrapper.unmount();
  });

  it('渲染插件菜单默认项并移除空菜单组', async () => {
    const action = vi.fn();
    const wrapper = mountTable(
      {
        plugins: [
          {
            name: 'demo.menu',
            apiVersion: pluginApiVersion,
            setup(context) {
              context.hook('menu.items', (items) => [
                ...items,
                {
                  key: 'group',
                  label: '分组',
                  children: [
                    { key: 'nested', label: '插件菜单', onClick: action },
                  ],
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
            label: '空分组',
            children: [{ key: 'missing', requiresAction: true }],
          },
        ],
      },
      { global: globalWithAdapter },
    );

    await flush();
    await wrapper.find('tbody td').trigger('contextmenu');
    await flush();
    const buttons = [
      ...document.querySelectorAll('.clarity-xtable--context-menu button'),
    ];
    expect(buttons.map((button) => button.textContent)).toEqual(['插件菜单']);
    buttons[0].click();
    expect(action).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });

  it('自定义插件可以组合渲染、状态、展开内容和菜单', async () => {
    const action = vi.fn();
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
          actions.custom = action;
        });
        context.hook('menu.items', (items) => [
          ...items,
          { key: 'custom', label: 'CUSTOM', requiresAction: true },
          { key: 'missing', label: 'MISSING', requiresAction: true },
        ]);
      },
    }));
    const wrapper = mountTable(
      {
        plugins,
        data: [{ id: 'a', name: 'A' }],
        columns: [{ type: 'expand' }, { prop: 'name' }],
        defaultExpandedRowKeys: ['a'],
      },
      { global: globalWithAdapter },
    );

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

  it('未安装扩展插件时不暴露扩展 API 或应用扩展样式', async () => {
    const wrapper = mountTable(
      {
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
      { global: globalWithAdapter },
    );

    await flush();
    expect(wrapper.vm.getFilteredAndSortedData()[0].name).toBe('Alice');
    for (const name of [
      'getPivotChartData',
      'getPivotDrilldown',
      'downloadXlsx',
      'findNext',
      'getSelectionBox',
    ]) {
      expect(wrapper.vm[name]).toBeUndefined();
    }
    expect(wrapper.find('.clarity-xtable-find-bar').exists()).toBe(false);
    expect(wrapper.find('.rule-hit').exists()).toBe(false);
    expect(wrapper.find('tbody svg').exists()).toBe(false);
    expect(wrapper.find('tbody td').classes()).toContain('host-cell');
    wrapper.unmount();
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
    const wrapper = mountTable(
      {
        plugins: [plugin],
        data: [{ id: '1', name: 'A' }],
        columns: [{ prop: 'name' }],
        onBannerReady,
      },
      { global: globalWithAdapter },
    );

    await flush();
    expect(wrapper.text()).toContain('自定义插件');
    expect(wrapper.vm.ping()).toBe('pong');
    expect(wrapper.vm.bound()).toBe(true);
    expect(onBannerReady).toHaveBeenCalledWith('ok');
    wrapper.unmount();
  });

  it('重复插件名称、端口和公开方法会被拒绝', () => {
    const setup = vi.fn((context) => {
      context.register('example.port', () => ({}));
    });
    const plugin = { name: 'example', apiVersion: pluginApiVersion, setup };

    expect(() => installPlugins([plugin, plugin], {})).toThrow(
      'Duplicate table plugin',
    );
    expect(() =>
      installPlugins([plugin, { ...plugin, name: 'other' }], {}),
    ).toThrow('Duplicate plugin port');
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

  it('不支持的 apiVersion 会在 setup 前被拒绝', () => {
    const setup = vi.fn();

    expect(() =>
      installPlugins([{ name: 'example', apiVersion: 2, setup }], {}),
    ).toThrow('Invalid table plugin or unsupported API version');
    expect(setup).not.toHaveBeenCalled();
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
    const first = mountTable(
      {
        plugins: [plugin],
        data: [{ id: '1', name: 'First' }],
        columns: [{ prop: 'name' }],
      },
      { global: globalWithAdapter },
    );
    const second = mountTable(
      {
        plugins: [plugin],
        data: [{ id: '2', name: 'Second' }],
        columns: [{ prop: 'name' }],
      },
      { global: globalWithAdapter },
    );

    await flush();
    expect(first.vm.readName()).toBe('First');
    expect(second.vm.readName()).toBe('Second');
    changed.mockClear();
    await first.setProps({ data: [{ id: '1', name: 'Updated first' }] });
    await flush();
    expect(changed).toHaveBeenCalledTimes(1);
    expect(second.vm.readName()).toBe('Second');

    first.unmount();
    expect(destroyed).toHaveBeenCalledTimes(1);
    second.unmount();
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
    const wrapper = mountTable(
      {
        plugins: [plugin],
        data: [{ id: '1', name: 'A' }],
        columns: [{ prop: 'name' }],
        onInserted,
        onPluginError,
      },
      { global: globalWithAdapter },
    );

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
      data: [{ id: '1', name: 'Alice' }],
      columns: [{ prop: 'name' }],
    };
    const defaults = mountTable(props, {
      global: { ...globalWithAdapter, plugins: [withDefaults] },
    });
    const ordinary = mountTable(props, { global: globalWithAdapter });
    const override = mountTable(
      { ...props, plugins: [] },
      { global: { ...globalWithAdapter, plugins: [withDefaults] } },
    );

    await flush();
    expect(defaults.vm.readDefault()).toBe('ready');
    expect(ordinary.vm.readDefault).toBeUndefined();
    expect(override.vm.readDefault).toBeUndefined();
    defaults.unmount();
    ordinary.unmount();
    override.unmount();
  });
});
