import { reactive, computed } from 'vue';
import { resolveMergedProps } from '../../src/plugins/plugin-props';

describe('merged props name conversion', () => {
  it('keeps live precedence and reactive reads after repeated accesses', () => {
    const attrs = reactive({ 'row-key': 'alias' });
    const raw = reactive({});
    const props = resolveMergedProps(
      attrs,
      { rowKey: { type: String } },
      {},
      raw,
    );
    const value = computed(() => props.rowKey);

    expect(value.value).toBe('alias');
    attrs['row-key'] = 'updated-alias';
    expect(value.value).toBe('updated-alias');
    attrs.rowKey = 'camel';
    expect(props.rowKey).toBe('camel');
    raw.rowKey = 'core';
    expect(props.rowKey).toBe('core');
    const coreValue = computed(() => props.rowKey);

    expect(coreValue.value).toBe('core');
    raw.rowKey = 'updated-core';
    expect(coreValue.value).toBe('updated-core');
    raw.rowKey = undefined;
    expect(coreValue.value).toBeUndefined();
    delete raw.rowKey;
    delete attrs.rowKey;
    attrs['row-key'] = 'changed';
    expect(props.rowKey).toBe('changed');
    expect('rowKey' in props).toBe(true);
  });

  it('preserves Boolean casting and calls default factories on each read', () => {
    const factory = vi.fn(() => ({ count: 1 }));
    const attrs = { 'range-selection': '' };
    const props = resolveMergedProps(
      attrs,
      {},
      {
        rangeSelection: { type: [Boolean, Object] },
        customOptions: { type: Object, default: factory },
      },
      {},
    );

    for (const value of ['', 'range-selection', 'rangeSelection']) {
      attrs['range-selection'] = value;
      expect(props.rangeSelection).toBe(true);
    }
    for (const value of [null, undefined, false]) {
      attrs['range-selection'] = value;
      expect(props.rangeSelection).toBe(false);
    }
    attrs['range-selection'] = { mode: 'single' };
    expect(props.rangeSelection).toBe(attrs['range-selection']);
    expect(props.customOptions).not.toBe(props.customOptions);
    expect(factory).toHaveBeenCalledTimes(2);
  });

  it('retains unknown attributes, special names, symbols and enumeration', () => {
    const attrs = { 'unknown-key': 1, 'to-string': 2 };
    const raw = {};
    const props = resolveMergedProps(
      attrs,
      { rowKey: { type: String } },
      {},
      raw,
    );

    expect(props.unknownKey).toBe(1);
    attrs['unknown-key'] = 3;
    expect(props.unknownKey).toBe(3);
    expect('unknownKey' in props).toBe(true);
    expect(props.toString).toBe(2);
    expect(props[Symbol('test')]).toBeUndefined();
    expect(Symbol('test') in props).toBe(false);
    expect(Reflect.ownKeys(props)).toEqual([
      'rowKey',
      'unknownKey',
      'toString',
    ]);
    raw.unknownKey = 4;
    expect(props.unknownKey).toBe(4);
    expect(Object.keys(props)).toContain('unknownKey');
    delete raw.unknownKey;
    delete attrs['unknown-key'];
    expect('unknownKey' in props).toBe(false);
  });

  it('reads values before mutable Boolean definitions without caching types', () => {
    const reads = [];
    let type = String;
    const def = {
      get type() {
        reads.push('type');
        return type;
      },
    };
    const raw = {
      get rangeSelection() {
        reads.push('raw');
        type = Boolean;
        return 'range-selection';
      },
    };
    const attrs = {
      get rangeSelection() {
        reads.push('attrs');
        type = String;
        return '';
      },
    };
    const props = resolveMergedProps(attrs, {}, { rangeSelection: def }, raw);

    expect(props.rangeSelection).toBe(true);
    expect(reads).toEqual(['raw', 'type']);
    delete raw.rangeSelection;
    reads.length = 0;
    expect(props.rangeSelection).toBe('');
    expect(reads).toEqual(['attrs', 'type']);
    type = [Boolean, String];
    delete attrs.rangeSelection;
    attrs['range-selection'] = 'rangeSelection';
    expect(props.rangeSelection).toBe(true);
  });
});
