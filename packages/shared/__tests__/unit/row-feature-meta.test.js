import { reactive, isReactive } from 'vue';
import * as shared from '@claritynexus/shared';
import * as service from '@claritynexus/shared/services/row-feature-meta';
import {
  getRowFeatureMeta,
  setRowFeatureMeta,
} from '../../src/services/row-feature-meta';

describe('row feature metadata', () => {
  it('shares the same registry through the root and style-free service entries', () => {
    expect(service.getRowFeatureMeta).toBe(shared.getRowFeatureMeta);
    expect(service.setRowFeatureMeta).toBe(shared.setRowFeatureMeta);
    const row = {};
    const meta = {};
    service.setRowFeatureMeta(row, 'pivot', meta);
    expect(shared.getRowFeatureMeta(row, 'pivot')).toBe(meta);
  });

  it('shares proxy identity without changing row fields or reactivity', () => {
    const row = { amount: 12 };
    const proxy = reactive(row);
    const meta = { depth: 2 };

    setRowFeatureMeta(proxy, 'feature', meta);
    expect(getRowFeatureMeta(row, 'feature')).toBe(meta);
    expect(getRowFeatureMeta(proxy, 'feature')).toBe(meta);
    expect(Object.keys(row)).toEqual(['amount']);
    expect(isReactive(proxy)).toBe(true);
  });

  it('isolates rows and namespaces and replaces only the selected metadata', () => {
    const row = {};
    const other = {};
    const first = { id: 1 };
    const second = { id: 2 };

    setRowFeatureMeta(row, 'first', first);
    setRowFeatureMeta(row, 'second', second);
    setRowFeatureMeta(row, 'first', { id: 3 });
    expect(getRowFeatureMeta(row, 'first')).toEqual({ id: 3 });
    expect(getRowFeatureMeta(row, 'second')).toBe(second);
    expect(getRowFeatureMeta(other, 'first')).toBeUndefined();
  });

  it('ignores invalid rows without creating metadata', () => {
    for (const row of [null, undefined, false, 1, 'row']) {
      setRowFeatureMeta(row, 'feature', {});
      expect(getRowFeatureMeta(row, 'feature')).toBeUndefined();
    }
  });
});
