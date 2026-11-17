import { defineComponent } from 'vue';
import { mount } from '@vue/test-utils';

const wrappers = new Set();

afterEach(() => {
  for (const wrapper of wrappers) wrapper.unmount();
  wrappers.clear();
});

/** 创建具备真实组件生命周期、并在用例失败时自动卸载的 Hook 宿主。 */
export function createHookScope() {
  let wrapper;

  return {
    run(setup) {
      wrapper = mount(
        defineComponent({
          setup() {
            setup();

            return () => null;
          },
        }),
      );
      wrappers.add(wrapper);
    },
    stop() {
      wrapper.unmount();
      wrappers.delete(wrapper);
    },
  };
}
