/**
 * 适配器未提供 Loading 时的内置加载遮罩，包装默认插槽内容
 */
export default {
  name: 'ClarityUiLoading',
  inheritAttrs: false,
  props: {
    /** 是否显示加载遮罩 */
    loading: {
      type: Boolean,
      default: false,
    },
  },
  setup(props, { slots }) {
    return () => (
      <div
        class={[
          'clarity-ui-loading',
          'clarity-ui-loading-host',
          props.loading && 'is-loading',
        ]}
      >
        {slots.default?.()}
        {props.loading ? (
          <div
            class="clarity-ui-loading__mask"
            role="status"
          >
            <span class="clarity-ui-loading__spinner" />
          </div>
        ) : null}
      </div>
    );
  },
};
