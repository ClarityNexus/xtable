import { ref } from 'vue';

/**
 * 创建带关键字输入和确认取消按钮的筛选菜单渲染函数
 * @param {(message: string) => void} log - 示例日志记录函数
 * @returns {(context: {hide: () => void}) => import('vue').VNode} 自定义筛选菜单渲染函数
 */
function createRenderFilterMenu(log) {
  /**
   * 渲染独立关键字输入与确认、取消控件
   * @param {{hide: () => void}} context - 筛选菜单上下文
   * @param {() => void} context.hide - 关闭当前筛选菜单
   * @returns {import('vue').VNode} 筛选菜单节点
   */
  return ({ hide }) => {
    const value = ref('');

    /**
     * 关闭菜单并记录输入值，不实际应用筛选条件
     */
    function onConfirm() {
      hide();
      log(`custom filter menu: ${value.value}`);
    }

    return (
      <div style="padding: 8px; min-width: 180px;">
        <ui-input
          v-model={value.value}
          placeholder="输入关键字筛选"
          size="small"
        />
        <div style="margin-top: 8px; display: flex; gap: 4px; justify-content: flex-end;">
          <ui-button
            size="small"
            onClick={onConfirm}
          >
            确认
          </ui-button>
          <ui-button
            size="small"
            onClick={hide}
          >
            取消
          </ui-button>
        </div>
      </div>
    );
  };
}

/**
 * 根据展开状态返回方向图标
 * @param {{expanded: boolean}} context - 包含展开状态的图标上下文
 * @param {boolean} context.expanded - 是否已展开
 * @returns {string} 展开或收起图标字符
 */
function renderExpandIcon({ expanded }) {
  return expanded ? '▼' : '▶';
}

/**
 * 根据筛选激活状态渲染文字标记
 * @param {{active: boolean}} context - 包含筛选激活状态的图标上下文
 * @param {boolean} context.active - 是否存在激活的筛选条件
 * @returns {import('vue').VNode} 筛选标记节点
 */
function renderFilterIcon({ active }) {
  return (
    <span
      class={
        active ? 'playground-filter-badge is-on' : 'playground-filter-badge'
      }
    >
      {active ? '已筛' : '筛选'}
    </span>
  );
}

/**
 * 组合表格自定义筛选菜单、展开图标和筛选图标回调
 * @param {(message: string) => void} log - 示例日志记录函数
 * @returns {{
 *   renderFilterMenu: (context: {hide: () => void}) => import('vue').VNode,
 *   renderExpandIcon: (context: {expanded: boolean}) => string,
 *   renderFilterIcon: (context: {active: boolean}) => import('vue').VNode
 * }} 表格渲染回调
 */
export function useRenderFns(log) {
  return {
    renderFilterMenu: createRenderFilterMenu(log),
    renderExpandIcon,
    renderFilterIcon,
  };
}
