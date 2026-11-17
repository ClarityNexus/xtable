/** 按指定原生标签渲染节点并透传属性与插槽的包装组件 */
const A11yTag = {
  name: 'A11yTag',
  inheritAttrs: false,
  props: {
    /** 用于渲染包装节点的原生标签名 */
    tag: {
      type: String,
      default: 'span',
    },
  },
  setup(props, { attrs, slots }) {
    return () => (
      <props.tag
        {...attrs}
        v-slots={slots}
      />
    );
  },
};

export default A11yTag;
