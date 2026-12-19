import { flush } from './helpers/async';
import {
  makeRows,
  baseColumns,
  mountTable,
  autoCleanupDom,
} from './helpers/mount-table';

describe('功能：layoutProps', () => {
  describe('行为（组件级）', () => {
    autoCleanupDom();

    it('size 使用根节点尺寸 class，不生成尺寸属性', async () => {
      const small = mountTable({
        data: makeRows(1),
        columns: baseColumns,
        size: 'small',
      });

      await flush();
      expect(small.classes()).toContain('clarity-xtable--small');
      small.unmount();

      const large = mountTable({
        data: makeRows(1),
        columns: baseColumns,
        size: 'large',
      });

      await flush();
      expect(large.classes()).toContain('clarity-xtable--large');
      large.unmount();
    });

    it('height 为数字时换算为 px 设置根节点 style', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: baseColumns,
        height: 300,
      });

      await flush();

      const tableEl = wrapper.find('.clarity-xtable--grid');

      expect(tableEl.attributes('style')).toContain('height: 300px');

      wrapper.unmount();
    });

    it('maxHeight / minHeight 设置对应 style', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: baseColumns,
        maxHeight: 400,
        minHeight: 100,
      });

      await flush();

      const tableEl = wrapper.find('.clarity-xtable--grid');

      expect(tableEl.attributes('style')).toContain('max-height: 400px');
      expect(tableEl.attributes('style')).toContain('min-height: 100px');

      wrapper.unmount();
    });

    it('flexHeight 为 true 时根节点渲染 flex-height class 且高度 100%', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: baseColumns,
        flexHeight: true,
      });

      await flush();

      expect(wrapper.find('.clarity-xtable--flex-height').exists()).toBe(true);

      const tableEl = wrapper.find('.clarity-xtable--grid');

      expect(tableEl.attributes('style')).toContain('height: 100%');

      wrapper.unmount();
    });

    it('showHeader 为 false 时不渲染表头', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: baseColumns,
        showHeader: false,
      });

      await flush();

      expect(wrapper.find('thead').exists()).toBe(false);

      wrapper.unmount();
    });

    it('showHeader 为 true（默认）时渲染表头', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: baseColumns,
      });

      await flush();

      expect(wrapper.find('thead').exists()).toBe(true);

      wrapper.unmount();
    });

    it('scrollbarAlwaysOn 为 true 时根节点渲染常显滚动条 class', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: baseColumns,
        scrollbarAlwaysOn: true,
      });

      await flush();

      expect(
        wrapper.find('.clarity-xtable--scrollbar-always-on').exists(),
      ).toBe(true);

      wrapper.unmount();
    });

    it('reverseHorizontalScrollbar 为 true 时根节点把横向滚动条置顶', async () => {
      const wrapper = mountTable({
        data: makeRows(2),
        columns: baseColumns,
        reverseHorizontalScrollbar: true,
      });

      await flush();

      expect(wrapper.find('.clarity-xtable--scrollbar-x-top').exists()).toBe(
        true,
      );

      wrapper.unmount();
    });
  });
});
