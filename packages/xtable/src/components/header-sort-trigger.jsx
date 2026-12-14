import { Tooltip } from '@claritynexus/shared';
import { useI18n } from '../hooks/use-i18n';
import { ORDER_ASCEND, ORDER_DESCEND } from '../constants/order';
import { isColumnSortable } from '../utils/column-capability';

/** 排序方向对应的提示文本翻译键 */
const TOOLTIP_KEY = {
  [ORDER_ASCEND]: 'clarity.xtable.sort.ascend',
  [ORDER_DESCEND]: 'clarity.xtable.sort.descend',
  none: 'clarity.xtable.sort.none',
};

/**
 * 渲染默认双向排序箭头并高亮当前方向
 * @param {string|null} order - 当前排序方向
 * @returns {import('vue').VNode} 排序 SVG 图标
 */
function defaultSortIcon(order) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="1em"
      height="1em"
      viewBox="0 0 1024 1024"
    >
      <path
        class={{
          'clarity-xtable--sort-arrow clarity-xtable--sort-arrow-left': true,
          'clarity-xtable--sort-arrow-active': order === ORDER_DESCEND,
        }}
        d="M398.133 95.91c23.565 0 42.667 19.097 42.667 42.666v700c0 24.695-20.023 44.715-44.723 44.715a44.72 44.72 0 0 1-32.427-13.918l-7.56-7.958L220 675.576a50 50 0 1 1 71-71l68 68V138.576c0-23.168 18.462-42.018 41.472-42.65z"
        fill="currentColor"
        stroke="currentColor"
        stroke-width="12"
        stroke-linejoin="round"
      />
      <path
        class={{
          'clarity-xtable--sort-arrow clarity-xtable--sort-arrow-right': true,
          'clarity-xtable--sort-arrow-active': order === ORDER_ASCEND,
        }}
        d="M629.867 924.09c-22.565 0-40.667-18.097-40.667-40.666v-698c0-23.695 18.023-42.715 42.723-42.715a42.72 42.72 0 0 1 30.427 11.918l7.56 7.958L806 348.424a52 52 0 1 1-74 74l-64-64V883.424c0 22.168-17.462 40.018-39.472 40.65z"
        fill="currentColor"
        stroke="currentColor"
        stroke-width="12"
        stroke-linejoin="round"
      />
    </svg>
  );
}

export default {
  name: 'HeaderSortTrigger',
  inheritAttrs: false,
  props: {
    /**
     * 排序目标列及自定义图标配置，额外字段由业务和插件扩展
     * @type {{
     *   prop?: string,
     *   key?: string,
     *   sortable?: boolean|'custom',
     *   sorter?: boolean|'default'|Function|{compare?: Function},
     *   sortOrder?: 'ascending'|'descending'|null,
     *   renderSorter?: Function,
     *   renderSorterIcon?: Function,
     *   [key: string]: *
     * }}
     */
    column: { type: Object, required: true },
    /** 当前排序方向，null 表示未排序 */
    order: { type: String, default: null },
    /**
     * 自定义表格级排序图标
     * @param {{order: 'ascending'|'descending'|null}} scope - 排序图标状态
     * @param {'ascending'|'descending'|null} scope.order - 当前排序方向，null 表示未排序
     */
    renderSorterIcon: { type: Function, default: null },
  },
  emits: [
    /**
     * 请求切换列排序
     * @param {object} column - 排序目标列配置
     */
    'sort',
  ],
  setup(props, { emit }) {
    const { t } = useI18n();

    /**
     * 发送当前列的排序切换请求
     */
    function onSortClick() {
      emit('sort', props.column);
    }

    return () => {
      const { column, order } = props;

      if (!isColumnSortable(column)) return null;

      if (typeof column.renderSorter === 'function') {
        return column.renderSorter({ order });
      }

      /**
       * 按列级、表格级和默认图标的优先级生成排序图标
       * @returns {*} 自定义或默认排序图标节点
       */
      function renderSortIcon() {
        if (typeof column.renderSorterIcon === 'function') {
          return column.renderSorterIcon({ order });
        }

        if (typeof props.renderSorterIcon === 'function') {
          return props.renderSorterIcon({ order });
        }

        return defaultSortIcon(order);
      }

      const orderKey =
        order === ORDER_ASCEND || order === ORDER_DESCEND ? order : 'none';

      const tooltipContent = t(TOOLTIP_KEY[orderKey]);

      return (
        <Tooltip
          placement="top"
          content={tooltipContent}
        >
          <button
            type="button"
            class={{
              'clarity-xtable--sort-icon': true,
              'clarity-xtable--sort-icon-ascending': order === ORDER_ASCEND,
              'clarity-xtable--sort-icon-descending': order === ORDER_DESCEND,
            }}
            onClick={onSortClick}
          >
            {renderSortIcon()}
          </button>
        </Tooltip>
      );
    };
  },
};
