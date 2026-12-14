import { unref, nextTick } from 'vue';

/**
 * 将动作运行时接入宿主拥有的受控 props，不从内部列状态反推配置
 * @param {import('vue').Ref<object|null>|object} tableRef - 表格实例或引用
 * @param {{ state: import('vue').Ref<import('@claritynexus/shared/types').TableActionState>, getContext?: Function, authorize?: Function, audit?: Function }} options - 与表格 props 绑定的配置引用及治理回调
 * @returns {import('@claritynexus/shared/types').TableActionHost} 配置宿主
 */
export function createTableActionHost(
  tableRef,
  { state, getContext, authorize, audit },
) {
  if (!state || !('value' in state)) {
    throw new TypeError('A controlled action state ref is required');
  }

  return {
    getState: () => state.value,
    getContext,
    async setState(value) {
      if (!unref(tableRef)) throw new Error('XTable is not mounted');

      state.value = value;

      await nextTick();
    },
    authorize,
    audit,
  };
}
