import { ref } from 'vue';

/**
 * 初始化汇总行位置、自定义汇总、单元格合并和渲染示例开关
 * @returns {{
 *   showSummary: import('vue').Ref<boolean>,
 *   summaryPos: import('vue').Ref<string>,
 *   useSpanMethod: import('vue').Ref<boolean>,
 *   useCustomRender: import('vue').Ref<boolean>,
 *   useAverageSummary: import('vue').Ref<boolean>
 * }} 汇总与合并展示的响应式状态
 */
export function useTableSummary() {
  return {
    showSummary: ref(false),

    summaryPos: ref('bottom'),

    useSpanMethod: ref(false),

    useCustomRender: ref(false),

    useAverageSummary: ref(false),
  };
}
