import { mount } from '@vue/test-utils';
import {
  TypographyTitle,
  TypographyParagraph,
  TypographyLink,
  TypographyText,
} from '@claritynexus/shared';

describe('typography variant runtime parity', () => {
  it.each([
    [TypographyTitle, 'h3', { level: 3 }],
    [TypographyParagraph, 'div', {}],
    [TypographyLink, 'a', { href: '/example' }],
    [TypographyText, 'span', {}],
  ])(
    'preserves fixed tags, content, decoration and attributes for %s',
    async (component, tag, props) => {
      const wrapper = mount(component, {
        props: { ...props, type: 'success', content: 'Audit', strong: true },
        attrs: { 'data-audit': 'variant' },
      });
      try {
        expect(wrapper.element.tagName.toLowerCase()).toBe(tag);
        expect(wrapper.find('strong').text()).toBe('Audit');
        expect(wrapper.attributes('data-audit')).toBe('variant');
        if (tag === 'a') expect(wrapper.attributes('href')).toBe('/example');
        await wrapper.setProps({ content: 'Updated', strong: false });
        expect(wrapper.text()).toBe('Updated');
        expect(wrapper.find('strong').exists()).toBe(false);
      } finally {
        wrapper.unmount();
      }
    },
  );
});
