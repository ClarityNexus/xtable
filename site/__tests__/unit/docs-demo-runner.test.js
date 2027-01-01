import { mount, flushPromises } from '@vue/test-utils';
import { nextTick } from 'vue';
import MarkdownIt from 'markdown-it';
import { UI_ADAPTER_KEY } from '@claritynexus/shared';
import { testUiAdapter } from '@claritynexus/xtable/testing/helpers/stubs';
import DocsDemoRunner from '../../src/components/docs-demo-runner.vue';
import {
  collectDemoBlocks,
  createDemoFenceRule,
} from '../../src/docs/demo-blocks';
import SiteDocs from '../../src/components/site-docs.vue';

const siteParser = (source) =>
  new MarkdownIt({ html: false, linkify: true }).parse(source, {});

const code = `<script setup>
import { ref } from 'vue';
import { XTable } from '@claritynexus/xtable';
const rows = ref([{ id: 1, name: '设备 A', amount: 120 }]);
const columns = [{ prop: 'name', label: '名称' }, { prop: 'amount', label: '金额' }];
</script>
<template>
  <div class="sample-demo"><XTable :data="rows" :columns="columns" row-key="id" :pager="false" :height="240" /></div>
</template>`;

describe('documentation inline demo', () => {
  it('identifies demo fences and maps them by token index', () => {
    const source = `介绍\n\n\`\`\`:::demo vue\n${code}\n\`\`\`\n\n\`\`\`bash\npnpm add x\n\`\`\`\n`;
    const tokens = siteParser(source);

    const demos = collectDemoBlocks(tokens);
    expect(Object.keys(demos)).toHaveLength(1);
    expect(Object.values(demos)[0]).toMatchObject({ language: 'vue' });
    expect(Object.values(demos)[0].code).toContain('XTable');

    const fence = createDemoFenceRule(() => '<pre></pre>');
    const index = tokens.findIndex((token) => token.type === 'fence');
    expect(fence(tokens, index, {}, [])).toContain('data-demo-slot');
  });

  it('compiles Vue SFC code into a live table with a source toggle', async () => {
    const wrapper = mount(DocsDemoRunner, {
      props: { code, language: 'vue' },
      global: { provide: { [UI_ADAPTER_KEY]: testUiAdapter } },
    });

    await flushPromises();
    await nextTick();
    await vi.waitFor(
      () => {
        expect(wrapper.find('.docs-demo-error').exists()).toBe(false);
        expect(wrapper.find('.sample-demo').exists()).toBe(true);
      },
      { timeout: 5000 },
    );

    expect(wrapper.find('.docs-demo-toggle').text()).toContain('查看源码');
    await wrapper.find('.docs-demo-toggle').trigger('click');
    expect(wrapper.find('.docs-demo-toggle').text()).toContain('收起源码');
    expect(wrapper.find('.docs-demo-source').text()).toContain('设备 A');
    wrapper.unmount();
  });

  it('renders a live example on a feature documentation page', async () => {
    const wrapper = mount(SiteDocs, {
      props: { pageId: 'column-headers' },
      global: { provide: { [UI_ADAPTER_KEY]: testUiAdapter } },
    });

    await nextTick();
    await flushPromises();
    await vi.waitFor(
      () => {
        expect(wrapper.find('.docs-demo-toggle').exists()).toBe(true);
      },
      { timeout: 5000 },
    );
    expect(wrapper.find('.docs-article h1').text()).toBe('列标题');
    expect(wrapper.find('nav[aria-label="文档目录"]').text()).toContain('列宽');
    wrapper.unmount();
  });
});
