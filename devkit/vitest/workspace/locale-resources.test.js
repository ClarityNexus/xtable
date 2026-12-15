import sharedZh from '@claritynexus/shared/locales/zh-cn';
import sharedEn from '@claritynexus/shared/locales/en-us';
import sharedIt from '@claritynexus/shared/locales/it-it';
import tableZh from '@claritynexus/xtable/locales/zh-cn';
import tableEn from '@claritynexus/xtable/locales/en-us';
import tableIt from '@claritynexus/xtable/locales/it-it';
import pivotZh from '@claritynexus/plugin-pivot/locales/zh-cn';
import pivotEn from '@claritynexus/plugin-pivot/locales/en-us';
import pivotIt from '@claritynexus/plugin-pivot/locales/it-it';
import rangeZh from '@claritynexus/plugin-range/locales/zh-cn';
import rangeEn from '@claritynexus/plugin-range/locales/en-us';
import rangeIt from '@claritynexus/plugin-range/locales/it-it';
import findZh from '@claritynexus/plugin-find/locales/zh-cn';
import findEn from '@claritynexus/plugin-find/locales/en-us';
import findIt from '@claritynexus/plugin-find/locales/it-it';
import formatZh from '@claritynexus/plugin-format/locales/zh-cn';
import formatEn from '@claritynexus/plugin-format/locales/en-us';
import formatIt from '@claritynexus/plugin-format/locales/it-it';
import exportZh from '@claritynexus/plugin-export/locales/zh-cn';
import exportEn from '@claritynexus/plugin-export/locales/en-us';
import exportIt from '@claritynexus/plugin-export/locales/it-it';

/**
 * 将嵌套 locale 消息表展平为点分键路径。
 * @param {Record<string, unknown>} messages - 嵌套文案对象
 * @param {string} [prefix] - 当前键前缀
 * @returns {Record<string, string>} 扁平键到文案的映射
 */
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
