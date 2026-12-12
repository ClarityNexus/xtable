import { ref, computed } from 'vue';

/**
 * 管理多选、单选与保留选择，并按模式派生行可选判断函数
 * @returns {{
 *   useSelection: import('vue').Ref<boolean>,
 *   checkedRowKeys: import('vue').Ref<Array<string|number>>,
 *   useSelectable: import('vue').Ref<boolean>,
 *   selectableMode: import('vue').Ref<string>,
 *   useRadio: import('vue').Ref<boolean>,
 *   useRadioSelectable: import('vue').Ref<boolean>,
 *   radioSelectableMode: import('vue').Ref<string>,
 *   reserveSelection: import('vue').Ref<boolean>,
 *   selectOnIndeterminate: import('vue').Ref<boolean>,
 *   useRowSelection: import('vue').Ref<boolean>,
 *   computedSelectable: import('vue').ComputedRef<Function|undefined>
 * }} 选择开关、选中行键与可选行策略
 */
export function useTableSelection() {
  const useSelection = ref(false);

  const checkedRowKeys = ref([]);

  const useSelectable = ref(false);

  const selectableMode = ref('even');

  const useRadio = ref(false);

  const useRadioSelectable = ref(false);

  const radioSelectableMode = ref('even');

  const reserveSelection = ref(false);

  const selectOnIndeterminate = ref(true);

  const useRowSelection = ref(false);

  const computedSelectable = computed(() => {
    const modes = {
      /**
       * 仅允许选择偶数行键的产品
       * @param {object} row - 当前产品行
       * @returns {boolean} 行键是否为偶数
       */
      even: (row) => row.id % 2 === 0,
      /**
       * 仅允许选择奇数行键的产品
       * @param {object} row - 当前产品行
       * @returns {boolean} 行键是否为奇数
       */
      odd: (row) => row.id % 2 !== 0,
      /**
       * 仅允许选择行键不大于三的产品
       * @param {object} row - 当前产品行
       * @returns {boolean} 行键是否不大于三
       */
      first3: (row) => row.id <= 3,
      /**
       * 仅允许选择评分不低于三的产品
       * @param {object} row - 当前产品行
       * @returns {boolean} 评分是否达到选择阈值
       */
      rating: (row) => row.rating >= 3,
    };

    if (useSelection.value && useSelectable.value)
      return modes[selectableMode.value] || modes.even;

    if (useRadio.value && useRadioSelectable.value)
      return modes[radioSelectableMode.value] || modes.even;

    return undefined;
  });

  return {
    useSelection,
    checkedRowKeys,
    useSelectable,
    selectableMode,
    useRadio,
    useRadioSelectable,
    radioSelectableMode,
    reserveSelection,
    selectOnIndeterminate,
    useRowSelection,
    computedSelectable,
  };
}
