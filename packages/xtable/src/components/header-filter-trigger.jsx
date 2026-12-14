import { ref, shallowRef, inject, watch } from 'vue';
import { useUI, stopPropagation, THEME_SCOPE_KEY } from '@claritynexus/shared';
import { useI18n } from '../hooks/use-i18n';

const FILTER_PATH =
  'M728.82 85.333c70.088 0 126.911 51.286 126.911 114.586 0 26.257-10.005 51.742-28.313 72.145L649.694 469.875a35.96 35.96 0 0 0-9.464 24.051V852.71c0 47.476-42.624 85.957-95.185 85.957a101.76 101.76 0 0 1-59.848-19.128l-54.69-39.949c-29.824-21.721-47.126-54.498-47.126-89.096V493.888a35.96 35.96 0 0 0-9.429-24.051l-177.408-197.85c-44.105-49.182-35.69-121.331 18.773-161.122a135.64 135.64 0 0 1 79.86-25.523zm-5.59 85.372H300.715c-9.447 0-18.594 2.91-25.929 8.277-17.724 12.928-20.407 36.357-6.118 52.31L441.54 424.124c17.843 19.84 27.554 44.638 27.554 70.225V783.41c0 11.226 5.632 21.846 15.31 28.915l53.29 38.93c1.89 1.322 4.156 2.077 6.502 2.077 5.705 0 10.317-4.155 10.317-9.335v-349.61c0-25.592 9.754-50.42 27.593-70.303l173.175-192.76a35.04 35.04 0 0 0 9.225-23.432c0-20.556-18.445-37.226-41.2-37.226l-.072.038z';

/**
 * 渲染默认漏斗筛选图标
 * @returns {import('vue').VNode} 筛选 SVG 图标
 */
function defaultFilterIcon() {
  return (
    <svg
      viewBox="0 0 1024 1024"
      focusable="false"
      data-icon="filter"
      width="1em"
      height="1em"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d={FILTER_PATH}></path>
    </svg>
  );
}

export default {
  name: 'HeaderFilterTrigger',
  inheritAttrs: false,
  props: {
    /**
     * 筛选列配置，选项值由业务决定，额外列字段由业务和插件扩展
     * @type {{
     *   prop?: string,
     *   key?: string,
     *   filterOptions?: Array<{
     *     label: import('vue').VNodeChild,
     *     value: *
     *   }>,
     *   renderFilterMenu?: Function,
     *   renderFilterIcon?: Function,
     *   [key: string]: *
     * }}
     */
    column: { type: Object, required: true },
    /**
     * 已应用筛选值，元素类型由业务筛选选项决定，未提供时使用空草稿
     * @type {Array<*>|undefined}
     */
    appliedValues: { type: Array, default: undefined },
    /**
     * 自定义表格级筛选图标
     * @param {{
     *   active: boolean,
     *   show: boolean
     * }} scope - 筛选图标状态
     * @param {boolean} scope.active - 当前草稿是否包含选中值
     * @param {boolean} scope.show - 筛选弹层是否显示
     */
    renderFilterIcon: { type: Function, default: null },
    /**
     * 透传给 UI 适配器 Popover 的属性，字段由注册的弹层组件决定
     * @type {object|null}
     */
    popoverProps: { type: Object, default: null },
  },
  emits: [
    /**
     * 确认当前列筛选
     * @param {string|undefined} prop - 筛选列字段，未配置时为 undefined
     * @param {Array} values - 当前筛选值草稿的副本
     */
    'confirm',
    /**
     * 重置当前列筛选
     * @param {string|undefined} prop - 筛选列字段，未配置时为 undefined
     */
    'reset',
  ],
  setup(props, { emit }) {
    const UI = useUI();

    const themeScope = inject(THEME_SCOPE_KEY, null);

    const { t } = useI18n();

    const open = ref(false);

    const selected = shallowRef([]);

    /**
     * 复制已应用筛选值，避免草稿编辑修改传入数组
     * @returns {Array} 已应用值的副本，非数组时为空数组
     */
    function readApplied() {
      return Array.isArray(props.appliedValues) ? [...props.appliedValues] : [];
    }

    /**
     * 切换筛选弹层，打开前用已应用值重置草稿并阻止点击冒泡
     * @param {MouseEvent} e - 筛选图标点击事件
     */
    function onFilterIconClick(e) {
      stopPropagation(e);

      if (!open.value) selected.value = readApplied();

      open.value = !open.value;
    }

    /**
     * 关闭弹层并发送当前列筛选草稿的副本
     */
    function onFilterConfirm() {
      open.value = false;
      emit('confirm', props.column.prop, [...selected.value]);
    }

    /**
     * 清空草稿、关闭弹层并发送当前列筛选重置事件
     */
    function onFilterReset() {
      selected.value = [];
      open.value = false;
      emit('reset', props.column.prop);
    }

    /**
     * 接收复选框组产生的新筛选草稿
     * @param {Array} vals - 选中的筛选值
     */
    function onFilterSelected(vals) {
      selected.value = vals;
    }

    /**
     * 使用列自定义菜单，或渲染筛选选项与确认、重置按钮
     * @param {object} column - 列筛选配置
     * @param {Array} draft - 当前选中草稿
     * @returns {*} 自定义或默认筛选菜单节点
     */
    function renderFilterMenu(column, draft) {
      if (typeof column.renderFilterMenu === 'function') {
        return column.renderFilterMenu({
          hide: onFilterConfirm,
        });
      }

      const options = column.filterOptions || [];

      return (
        <div class="clarity-xtable--filter-popover-group">
          <UI.CheckboxGroup
            modelValue={draft}
            onUpdate:modelValue={onFilterSelected}
          >
            {options.map((opt) => (
              <UI.Checkbox
                size={themeScope?.value?.size}
                key={opt.value}
                value={opt.value}
              >
                {opt.label}
              </UI.Checkbox>
            ))}
          </UI.CheckboxGroup>
          <div class="clarity-xtable--filter-popover-actions">
            <UI.Button
              size={themeScope?.value?.size}
              type="primary"
              onClick={onFilterConfirm}
            >
              {t('clarity.xtable.filter.confirm')}
            </UI.Button>
            <UI.Button
              size={themeScope?.value?.size}
              onClick={onFilterReset}
            >
              {t('clarity.xtable.filter.reset')}
            </UI.Button>
          </div>
        </div>
      );
    }

    watch(
      () => props.appliedValues,
      () => {
        if (!open.value) selected.value = readApplied();
      },
      { immediate: true },
    );

    return () => {
      const { column } = props;

      if (!column.filterOptions?.length) return null;

      const isOpen = open.value;

      const draft = selected.value;

      const hasActive = draft.length > 0;

      /**
       * 按列级、表格级和默认图标的优先级生成当前筛选状态图标
       * @returns {*} 自定义或默认筛选图标节点
       */
      function renderFilterIcon() {
        if (typeof column.renderFilterIcon === 'function') {
          return column.renderFilterIcon({ active: hasActive, show: isOpen });
        }

        if (typeof props.renderFilterIcon === 'function') {
          return props.renderFilterIcon({ active: hasActive, show: isOpen });
        }

        return defaultFilterIcon();
      }

      return (
        <UI.Popover
          visible={isOpen}
          trigger="manual"
          placement="bottom-start"
          popperClass="clarity-xtable--filter-popper"
          {...(props.popoverProps || {})}
        >
          {{
            /**
             * 渲染筛选弹层的状态按钮
             * @returns {import('vue').VNode} 筛选按钮节点
             */
            reference: () => (
              <button
                type="button"
                class={{
                  'clarity-xtable--filter-icon': true,
                  'clarity-xtable--filter-icon-active': hasActive,
                }}
                onClick={onFilterIconClick}
              >
                {renderFilterIcon()}
              </button>
            ),
            /**
             * 渲染当前列的筛选草稿菜单
             * @returns {*} 自定义或默认筛选菜单节点
             */
            default: () => renderFilterMenu(column, draft),
          }}
        </UI.Popover>
      );
    };
  },
};
