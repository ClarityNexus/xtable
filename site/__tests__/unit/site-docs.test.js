import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import SiteDocs from '../../src/components/site-docs.vue';
import SiteSearch from '../../src/components/site-search.vue';
import { docPages, resolveDocLink } from '../../src/docs';
import { searchDocPages } from '../../src/docs/search';

describe('documentation', () => {
  it('filters the sidebar catalog by chapter title', async () => {
    const wrapper = mount(SiteDocs);
    expect(wrapper.find('.docs-search input').attributes('aria-label')).toBe(
      '搜索文档章节',
    );
    expect(wrapper.find('nav[aria-label="文档目录"]').text()).toContain(
      '第一张表',
    );
    expect(wrapper.find('nav[aria-label="文档目录"]').text()).toContain(
      '核心表格与 API',
    );
    expect(wrapper.find('.docs-mode-switch').text()).toContain('指南');
    expect(wrapper.find('.docs-mode-switch').text()).toContain('API');
    expect(wrapper.findAll('.docs-mode-switch svg')).toHaveLength(2);
    await wrapper.setProps({ pageId: 'api/methods' });
    expect(wrapper.find('.docs-article h1').text()).toBe('实例方法');
    expect(wrapper.find('.docs-article').text()).toContain('resetColumnWidths');
    expect(wrapper.find('nav[aria-label="文档目录"]').text()).toContain(
      '配置项',
    );
    expect(wrapper.find('nav[aria-label="文档目录"]').text()).not.toContain(
      '第一张表',
    );
    expect(wrapper.find('.docs-pager').text()).toContain('列配置');
    await wrapper.setProps({ pageId: 'api/events' });
    expect(wrapper.find('.docs-article').text()).toContain(
      'data-change : (rows: R[]) => void',
    );
    await wrapper.setProps({ pageId: 'api/find' });
    expect(wrapper.find('.docs-article h2').text()).toBe('查找范围');
    expect(wrapper.find('.docs-article').text()).toContain('openFind');
    await wrapper.setProps({ pageId: 'overview' });
    await wrapper.find('.docs-search input').setValue('分页');
    expect(wrapper.find('nav[aria-label="文档目录"]').text()).toContain(
      '分页、排序与筛选',
    );
    expect(wrapper.find('nav[aria-label="文档目录"]').text()).not.toContain(
      '第一张表',
    );
    await wrapper.find('.docs-search input').setValue('无匹配章节xyz');
    expect(wrapper.find('.docs-empty').text()).toBe('没有匹配的章节。');
    wrapper.unmount();
  });

  it('orders guide groups along the reader journey', () => {
    const groups = [
      ...new Set(
        docPages
          .filter((item) => item.section === 'guide')
          .map((item) => item.group),
      ),
    ];

    expect(groups).toEqual([
      '开始使用',
      '入门教程',
      '数据管理',
      '列',
      '行',
      '单元格',
      '服务端数据',
      '菜单与辅助',
      '专业插件',
      '业务场景',
      '核心指南',
      '许可与商业',
      '更新日志',
    ]);
    expect(
      docPages
        .filter((item) => item.group === '入门教程')
        .map((item) => item.id),
    ).toEqual([
      'guide-start',
      'guide-pager',
      'guide-selection',
      'guide-edit',
      'guide-tree',
      'guide-virtual',
      'guide-remote',
      'guide-plugins',
    ]);
  });

  it('uses package sources, resolves internal links and rejects unsafe protocols', () => {
    expect(new Set(docPages.map((item) => item.id)).size).toBe(docPages.length);
    expect(
      decodeURI(
        resolveDocLink(
          '../shared/README.md#主要-api',
          'packages/xtable/README.md',
        ),
      ),
    ).toBe('/docs/shared#主要-api');
    expect(
      decodeURI(
        resolveDocLink(
          '../../README.md#-快速开始',
          'packages/xtable/README.md',
        ),
      ),
    ).toBe(
      'https://github.com/ClarityNexus/xtable/blob/main/README.md#-快速开始',
    );
    expect(
      resolveDocLink('javascript:alert(1)', 'packages/xtable/README.md'),
    ).toBeUndefined();
    expect(
      resolveDocLink(
        'mailto:claritynexus.dev@gmail.com',
        'site/src/docs/licensing.md',
      ),
    ).toBe('mailto:claritynexus.dev@gmail.com');
  });

  it('renders code as text, generates headings and lists documentation', async () => {
    const wrapper = mount(SiteDocs);
    expect(wrapper.find('.docs-article h1').text()).toBe('快速上手');
    expect(wrapper.find('.docs-code').exists()).toBe(true);
    expect(wrapper.find('.docs-article').text()).toContain(
      'app.use(uiAdapter)',
    );
    expect(
      decodeURI(
        wrapper.find('.docs-article a[href*="/docs/table"]').attributes('href'),
      ),
    ).toBe('/docs/table#快速开始');
    expect(
      wrapper.find('.docs-article a[href="/plugins"]').attributes('href'),
    ).toBe('/plugins');
    expect(
      wrapper.find('.docs-article a[href="/stackblitz"]').attributes('href'),
    ).toBe('/stackblitz');
    expect(wrapper.find('nav[aria-label="文档目录"]').text()).toContain(
      '包装分档与目录',
    );
    expect(wrapper.find('nav[aria-label="文档目录"]').text()).toContain(
      '第一张表',
    );
    expect(wrapper.find('[aria-label="本页章节"]').text()).toContain('安装');
    await wrapper.setProps({ pageId: 'licensing' });
    expect(
      wrapper
        .find('.docs-article a[href="mailto:claritynexus.dev@gmail.com"]')
        .attributes('href'),
    ).toBe('mailto:claritynexus.dev@gmail.com');
    await wrapper.setProps({ pageId: 'table' });
    expect(wrapper.find('.docs-article h1').text()).toBe(
      '@claritynexus/xtable',
    );
    expect(wrapper.find('.docs-article script').exists()).toBe(false);
    expect(wrapper.find('.docs-article').text()).toContain('<script setup>');
    const tables = wrapper.findAll('.docs-table');
    expect(tables.length).toBeGreaterThan(0);
    tables.forEach((table) => {
      expect(table.attributes('tabindex')).toBe('0');
      expect(table.findAll('col').length).toBe(
        table
          .findAll('th')
          .map((cell) => cell.text())
          .join('|') === '配置|默认值|说明'
          ? 3
          : 0,
      );
    });
    await wrapper.setProps({ pageId: 'manufacturing' });
    expect(wrapper.find('.docs-toc').exists()).toBe(false);
    await wrapper.setProps({ pageId: 'overview' });
    expect(wrapper.find('[aria-label="本页章节"]').text()).toContain('安装');
    await wrapper.setProps({
      pageId: 'table',
      anchor: 'api-resetcolumnwidths',
    });
    expect(wrapper.find('#api-resetcolumnwidths').exists()).toBe(true);
    wrapper.unmount();
  });

  it('copies original code and opens the matching example', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    const wrapper = mount(SiteDocs, { props: { pageId: 'range' } });
    const code = wrapper.find('.docs-code code').element.textContent;
    await wrapper.find('[data-copy-code]').trigger('click');
    await nextTick();
    expect(writeText).toHaveBeenCalledWith(code);
    expect(wrapper.find('[role="status"]').text()).toBe('代码已复制');
    expect(wrapper.find('[data-copy-code]').text()).toBe('');
    expect(wrapper.find('[data-copy-code]').attributes('data-copied')).toBe(
      'true',
    );
    expect(wrapper.find('[data-copy-code]').attributes('title')).toBe('已复制');
    expect(wrapper.find('.docs-code-feedback').text()).toBe('已复制');
    await wrapper.find('[data-copy-code]').trigger('click');
    await nextTick();
    expect(writeText).toHaveBeenCalledTimes(2);
    expect(wrapper.find('[role="status"]').text()).toBe('代码已复制');
    await wrapper.find('.docs-context button').trigger('click');
    expect(wrapper.emitted('open-example')[0]).toEqual(['range']);
    wrapper.unmount();
  });

  it('shows a useful message when copying fails', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('Denied')) },
    });
    const wrapper = mount(SiteDocs, { props: { pageId: 'table' } });
    await wrapper.find('[data-copy-code]').trigger('click');
    await nextTick();
    expect(wrapper.find('[role="status"]').text()).toContain('手动复制');
    expect(wrapper.find('.docs-code-feedback').text()).toBe('请手动复制');
    wrapper.unmount();
  });

  it('classifies search hits and opens the command palette suggestions', async () => {
    const apiHits = searchDocPages('resetColumnWidths', docPages);

    expect(apiHits[0]).toMatchObject({
      kind: 'api',
      href: '/docs/api/methods#resetcolumnwidths',
    });
    expect(
      apiHits
        .filter((item) => item.kind === 'content')
        .every(
          (item) =>
            item.excerpt.includes('resetColumnWidths') &&
            !/<\/?[a-z]|```/.test(item.excerpt) &&
            !item.excerpt.startsWith('etWidths'),
        ),
    ).toBe(true);
    expect(
      searchDocPages('核心表格与 API', docPages).some(
        (item) => item.kind === 'page' && item.href === '/docs/table',
      ),
    ).toBe(true);

    window.history.pushState(null, '', '/docs/overview');
    const wrapper = mount(SiteSearch, { props: { open: true } });
    await nextTick();
    expect(wrapper.find('.site-search-group h2').text()).toBe('快速入口');
    expect(wrapper.findAll('[role="option"]').length).toBeGreaterThan(1);
    await wrapper.find('input').trigger('keydown', { key: 'ArrowDown' });
    expect(wrapper.find('[aria-selected="true"]').text()).toContain('第一张表');
    await wrapper.find('input').setValue('resetColumnWidths');
    expect(wrapper.find('.site-search-group h2').text()).toBe('API');
    expect(wrapper.find('[aria-selected="true"]').attributes('href')).toBe(
      '/docs/api/methods#resetcolumnwidths',
    );
    await wrapper.find('input').trigger('keydown', { key: 'Enter' });
    expect(window.location.pathname).toBe('/docs/api/methods');
    expect(decodeURI(window.location.hash)).toBe('#resetcolumnwidths');
    wrapper.unmount();
    window.history.pushState(null, '', '/');
  });
});
