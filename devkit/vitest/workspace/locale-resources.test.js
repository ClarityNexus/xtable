import sharedZh from '@clarity/shared/locales/zh-cn';
import sharedEn from '@clarity/shared/locales/en-us';
import sharedIt from '@clarity/shared/locales/it-it';
import tableZh from '@clarity/xtable/locales/zh-cn';
import tableEn from '@clarity/xtable/locales/en-us';
import tableIt from '@clarity/xtable/locales/it-it';
import pivotZh from '@clarity/plugin-pivot/locales/zh-cn';
import pivotEn from '@clarity/plugin-pivot/locales/en-us';
import pivotIt from '@clarity/plugin-pivot/locales/it-it';
import rangeZh from '@clarity/plugin-range/locales/zh-cn';
import rangeEn from '@clarity/plugin-range/locales/en-us';
import rangeIt from '@clarity/plugin-range/locales/it-it';
import findZh from '@clarity/plugin-find/locales/zh-cn';
import findEn from '@clarity/plugin-find/locales/en-us';
import findIt from '@clarity/plugin-find/locales/it-it';
import formatZh from '@clarity/plugin-format/locales/zh-cn';
import formatEn from '@clarity/plugin-format/locales/en-us';
import formatIt from '@clarity/plugin-format/locales/it-it';
import exportZh from '@clarity/plugin-export/locales/zh-cn';
import exportEn from '@clarity/plugin-export/locales/en-us';
import exportIt from '@clarity/plugin-export/locales/it-it';

function flatten(messages, prefix = '') {
  return Object.fromEntries(
    Object.entries(messages).flatMap(([key, value]) => {
      const id = prefix ? `${prefix}.${key}` : key;
      return typeof value === 'string'
        ? [[id, value]]
        : Object.entries(flatten(value, id));
    }),
  );
}

describe('workspace package locale resources', () => {
  it.each([
    [sharedZh, sharedEn, sharedIt],
    [tableZh, tableEn, tableIt],
    [pivotZh, pivotEn, pivotIt],
    [rangeZh, rangeEn, rangeIt],
    [findZh, findEn, findIt],
    [formatZh, formatEn, formatIt],
    [exportZh, exportEn, exportIt],
  ])(
    'keeps all languages and interpolation variables aligned',
    (zh, en, it) => {
      const reference = flatten(zh);
      for (const messages of [flatten(en), flatten(it)]) {
        expect(Object.keys(messages).sort()).toEqual(
          Object.keys(reference).sort(),
        );
        for (const [key, value] of Object.entries(reference)) {
          expect((messages[key].match(/\{\w+\}/g) || []).sort()).toEqual(
            (value.match(/\{\w+\}/g) || []).sort(),
          );
        }
      }
    },
  );

  it('does not make shared or core own plugin resources', () => {
    expect(Object.keys(sharedZh)).toEqual(['clarity']);
    expect(sharedZh.clarity).toHaveProperty('typography');
    expect(sharedZh.clarity.xtable).not.toHaveProperty('pivot');
    expect(sharedZh.clarity).not.toHaveProperty('pager');
    for (const key of ['pivot', 'find', 'range', 'status'])
      expect(tableZh.clarity.xtable).not.toHaveProperty(key);
    expect(pivotZh.clarity.xtable.pivot).not.toHaveProperty('format');
    expect(formatZh.clarity.xtable.pivot.format).toBeDefined();
    for (const messages of [tableZh, tableEn, tableIt]) {
      expect(messages.clarity.xtable.contextMenu).not.toHaveProperty('chart');
      expect(messages.clarity.xtable.contextMenu).not.toHaveProperty('find');
      expect(messages.clarity.xtable.contextMenu).not.toHaveProperty(
        'exportXlsx',
      );
      expect(messages.clarity.xtable.contextMenu).not.toHaveProperty(
        'importXlsx',
      );
    }
    for (const messages of [rangeZh, rangeEn, rangeIt])
      expect(messages.clarity.xtable).not.toHaveProperty('find');
  });
});
