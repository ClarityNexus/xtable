import { createVNode, render } from 'vue';
import Tooltip from '../components/tooltip';

/**
 * 使用应用上下文挂载并打开命令式浮层，滚动时关闭并卸载
 * @param {object} options - 浮层创建配置
 * @param {{
 *   placement?: string,
 *   effect?: string,
 *   offset?: number|Array<number>,
 *   popperClass?: string|Array<string|Record<string, boolean>>|Record<string, boolean>,
 *   popperOptions?: Partial<import('@popperjs/core').Options>|null
 * }} [options.props] - 传递给浮层组件的属性，默认 top、dark 与十二像素间距，其他属性原样透传
 * @param {Element|import('@popperjs/core').VirtualElement} options.trigger - 参考元素或虚拟参考对象
 * @param {import('vue').Component} [options.component] - 浮层组件，默认为 Tooltip
 * @param {(vm: import('vue').VNode) => void} [options.openPopper] - 挂载后打开组件的函数
 * @param {(vm: import('vue').VNode) => void} [options.destroyPopper] - 卸载前关闭组件的函数
 * @param {Record<string, () => import('vue').VNodeChild>} [options.slots] - 组件插槽，名称由调用方组件定义
 * @param {Element} [options.scrollContainer] - 触发清理的滚动容器
 * @param {{appContext: import('vue').AppContext}} options.app - 提供 appContext 的应用上下文对象
 * @returns {() => void} 幂等关闭并卸载浮层的清理函数
 */
export function createPopper({
  props = {},
  trigger,
  component = Tooltip,
  /**
   * 调用浮层组件暴露的显示方法
   * @param {import('vue').VNode} vm - 浮层虚拟节点
   */
  openPopper = (vm) => {
    vm?.component?.exposed?.show?.();
  },
  /**
   * 调用浮层组件暴露的隐藏方法
   * @param {import('vue').VNode} vm - 浮层虚拟节点
   */
  destroyPopper = (vm) => {
    vm?.component?.exposed?.hide?.();
  },
  slots,
  scrollContainer,
  app,
}) {
  const {
    placement = 'top',
    effect = 'dark',
    offset = 12,
    popperClass = '',
    popperOptions = null,
    ...rest
  } = props;

  const vm = createVNode(
    component,
    {
      ...rest,
      placement,
      effect,
      offset,
      popperClass,
      popperOptions: {
        strategy: 'fixed',
        ...popperOptions,
      },
      virtualRef: trigger,
      trigger: 'hover',
      enterable: true,
      showArrow: true,
      maxWidth: true,
    },
    slots,
  );

  vm.appContext = app.appContext;

  const container = document.createElement('div');

  render(vm, container);
  openPopper(vm);

  let cleaned = false;

  /**
   * 幂等关闭浮层、卸载虚拟节点并移除滚动清理监听
   */
  function cleanup() {
    if (cleaned) return;

    cleaned = true;
    destroyPopper(vm);
    render(null, container);
    scrollContainer?.removeEventListener('scroll', cleanup);
  }

  scrollContainer?.addEventListener('scroll', cleanup);

  return cleanup;
}
