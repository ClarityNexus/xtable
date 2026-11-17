import { defineComponent, ref, h } from 'vue';
import { mount } from '@vue/test-utils';
import { useColumnResize } from '../../src/hooks/use-column-resize';

describe('column resize guide alignment', () => {
  it.each([0, 1, 3])(
    'aligns the guide with the handle inside a %spx border',
    async (borderWidth) => {
      const root = document.createElement('div');
      root.innerHTML = `<div class="clarity-xtable--col-resize-guide"></div><table><thead><tr><th data-v-col-key="name" style="border-right: ${borderWidth}px solid black"><button class="clarity-xtable--column-resize-handle"></button></th></tr></thead></table>`;
      const header = root.querySelector('thead');
      const th = root.querySelector('th');
      root.getBoundingClientRect = () => ({ left: 10 });
      th.getBoundingClientRect = () => ({ right: 110 });
      const wrapper = mount(
        defineComponent({
          setup() {
            useColumnResize({
              props: { columns: [] },
              emit: () => {},
              tableElRef: ref(root),
              headerRef: ref(header),
            });
            return () => h('div');
          },
        }),
      );
      try {
        header
          .querySelector('button')
          .dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
        expect(
          root.querySelector('.clarity-xtable--col-resize-guide').style
            .transform,
        ).toBe(`translateX(${100 - borderWidth}px) translateX(-100%)`);
      } finally {
        wrapper.unmount();
      }
    },
  );
});
