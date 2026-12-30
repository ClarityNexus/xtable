import { h } from 'vue';
import {
  createPluginHost,
  installPlugins,
  pluginApiVersion,
} from '@claritynexus/xtable/internal/plugins/plugin-bootstrap';
import { bindMenuActions } from '@claritynexus/xtable/internal/hooks/create-menu-actions';

describe('表格插件宿主', () => {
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
});
