import { ref, shallowRef, computed } from 'vue';
import { createPluginEmit } from '../plugins/create-plugin-emit';
import {
  bootTablePlugins,
  resolveTablePlugins,
} from '../plugins/plugin-bootstrap';
import { createPipelineExtension } from './create-pipeline-extension';

/**
 * 组装插件宿主、DOM 引用、管线扩展与覆盖层代理
 * @param {object} options - 表格初始化上下文
 * @param {Record<string, *>} options.props - 合并后的核心与插件属性
 * @param {Record<string, *>} [options.attrs] - 透传属性与插件事件监听器
 * @param {(event: string, ...args: Array<*>) => void} options.emit - 表格事件发送
 * @param {Array<object>|null|undefined} [options.plugins] - 宿主已 resolve 的插件列表
 * @param {Array<string>|null} [options.emits] - 事件名列表（插件 emit 校验）
 * @returns {{
 *   host: object,
 *   actions: object,
 *   selectionBridge: { current: () => null|* },
 *   pluginEmit: (event: string, ...args: Array<*>) => void,
 *   wrapperRef: import('vue').Ref<HTMLElement|null>,
 *   bodyWrapperRef: import('vue').Ref<HTMLElement|null>,
 *   headerRef: import('vue').Ref<HTMLElement|null>,
 *   tableElRef: import('vue').Ref<HTMLElement|null>,
 *   dataSourceBox: import('vue').ShallowRef<{
 *     data: Array<object>,
 *     total: number
 *   }|null>,
 *   extension: ReturnType<typeof createPipelineExtension>,
 *   pipeline: object,
 *   overlayResult: import('vue').ComputedRef<*>,
 *   overlayInteractions: object
 * }} 宿主与共享箱
 */
export function useTablePipelineHost({
  props,
  attrs = {},
  emit,
  plugins: pluginsOption,
  emits = null,
}) {
  // --- 状态 ---
  // 优先使用宿主已 resolve 的列表，避免 main + pipeline 各 resolve 一次
  const plugins = pluginsOption ?? resolveTablePlugins(props.plugins);

  const actions = {};

  /** 选择能力连接前返回空状态的桥接容器 */
  const selectionBridge = {
    /**
     * 在选择能力连接前提供空选择状态
     * @returns {null} 尚未连接的选择状态
     */
    current: () => null,
  };

  const pluginEmit = createPluginEmit(emit, attrs, emits);

  const host = bootTablePlugins(plugins, {
    props,
    attrs,
    emit: pluginEmit,
    actions,
    /**
     * 将插件初始化错误转发为表格事件
     * @param {*} error - 插件错误信息
     */
    reportError: (error) => {
      emit('plugin-error', error);
    },
  });

  // --- DOM 引用 ---
  const wrapperRef = ref(null);

  const bodyWrapperRef = ref(null);

  const headerRef = ref(null);

  const tableElRef = ref(null);

  // dataSource 稍后创建；用真实 shallowRef，避免普通对象伪 .value
  const dataSourceBox = shallowRef(null);

  const extension = createPipelineExtension();

  const pipeline = {
    props,
    attrs,
    emit: pluginEmit,
    host,
    actions,
    boxes: { dataSourceBox, selectionBridge },
    refs: { wrapperRef, bodyWrapperRef, headerRef, tableElRef },
    extension,
  };

  host.runVoid('table.connect', pipeline);

  const overlayResult = computed(
    () => extension.overlay?.result?.value ?? null,
  );

  const overlayInteractions = new Proxy(
    {},
    {
      /**
       * 延迟读取当前覆盖层交互能力
       * @param {object} _ - 代理目标占位参数
       * @param {string|symbol} key - 请求的能力名称
       * @returns {*} 当前覆盖层对应能力，缺失时为 undefined
       */
      get: (_, key) => extension.overlay?.interactions?.[key],
    },
  );

  return {
    host,
    actions,
    selectionBridge,
    pluginEmit,
    wrapperRef,
    bodyWrapperRef,
    headerRef,
    tableElRef,
    dataSourceBox,
    extension,
    pipeline,
    overlayResult,
    overlayInteractions,
  };
}
