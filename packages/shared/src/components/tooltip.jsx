import { ref } from 'vue';
import Popper from './popper';

export default {
  name: 'Tooltip',
  inheritAttrs: false,
  props: {
    ...Popper.props,
    /** 提示浮层相对于参考元素的首选定位方向 */
    placement: { type: String, default: 'top' },
    /** 提示框使用的深色或浅色皮肤 */
    effect: {
      type: String,
      default: 'dark',
      validator: (value) => ['dark', 'light'].includes(value),
    },
    /** 提示浮层根元素的无障碍角色 */
    role: { type: String, default: 'tooltip' },
    /** 是否显示提示箭头 */
    showArrow: { type: Boolean, default: true },
    /** 最大宽度配置，true 限制为半个视口，false 不限制，字符串为 CSS 值 */
    maxWidth: { type: [Boolean, String], default: true },
  },
  emits: [
    /**
     * 转发提示可见状态更新请求
     * @param {boolean} visible - 期望的可见状态，true 表示显示，false 表示隐藏
     */
    'update:visible',
    /**
     * 转发非受控提示显示通知
     */
    'show',
    /**
     * 转发非受控提示隐藏通知
     */
    'hide',
  ],
  setup(props, { slots, attrs, emit, expose }) {
    const popperRef = ref(null);

    /**
     * 转发浮层可见性更新请求
     * @param {boolean} visible - 请求更新的可见状态
     */
    function handleVisibleChange(visible) {
      emit('update:visible', visible);
    }

    /**
     * 转发提示显示通知
     */
    function handleShow() {
      emit('show');
    }

    /**
     * 转发提示隐藏通知
     */
    function handleHide() {
      emit('hide');
    }

    expose({
      /**
       * 转发提示显示操作，底层方法忽略额外传入的参数
       * 无浮层实例时不执行操作
       * @param {...*} args - 额外透传参数，底层 show 不读取任何参数
       */
      show: (...args) => {
        popperRef.value?.show?.(...args);
      },
      /**
       * 转发提示隐藏操作，底层方法忽略额外传入的参数
       * 无浮层实例时不执行操作
       * @param {...*} args - 额外透传参数，底层 hide 不读取任何参数
       */
      hide: (...args) => {
        popperRef.value?.hide?.(...args);
      },
      /**
       * 转发提示可见性切换操作，底层方法忽略额外传入的参数
       * 无浮层实例时不执行操作
       * @param {...*} args - 额外透传参数，底层 toggle 不读取任何参数
       */
      toggle: (...args) => {
        popperRef.value?.toggle?.(...args);
      },
      /**
       * 转发提示定位更新操作，底层方法忽略额外传入的参数
       * @param {...*} args - 额外透传参数，底层 update 不读取任何参数
       */
      update: (...args) => {
        popperRef.value?.update?.(...args);
      },
      /**
       * 转发命令式提示打开入口，即底层 show 的别名，底层忽略额外参数
       * 无浮层实例时不执行操作
       * @param {...*} args - 额外透传参数，底层 onOpen 不读取任何参数
       */
      onOpen: (...args) => {
        popperRef.value?.onOpen?.(...args);
      },
    });

    return () => (
      <Popper
        ref={popperRef}
        {...props}
        {...attrs}
        onUpdate:visible={handleVisibleChange}
        onShow={handleShow}
        onHide={handleHide}
        v-slots={slots}
      />
    );
  },
};
