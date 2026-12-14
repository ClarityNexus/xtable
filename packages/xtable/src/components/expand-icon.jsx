import { stopPropagation } from '@claritynexus/shared';

const EXPAND_PATH =
  'M5.64645 3.14645C5.45118 3.34171 5.45118 3.65829 5.64645 3.85355L9.79289 8L5.64645 12.1464C5.45118 12.3417 5.45118 12.6583 5.64645 12.8536C5.84171 13.0488 6.15829 13.0488 6.35355 12.8536L10.8536 8.35355C11.0488 8.15829 11.0488 7.84171 10.8536 7.64645L6.35355 3.14645C6.15829 2.95118 5.84171 2.95118 5.64645 3.14645Z';

const LOADING_PATH =
  'M514.56 87.893333c235.648 0 426.666667 191.018667 426.666667 426.666667s-191.018667 426.666667-426.666667 426.666667-426.666667-191.018667-426.666667-426.666667c0-85.418667 25.173333-167.253333 71.68-236.8a47.402667 47.402667 0 0 1 78.848 52.693333 331.861333 331.861333 0 1 0 276.138667-147.754666 47.402667 47.402667 0 0 1 0-94.805334z';

export default {
  name: 'ExpandIcon',
  inheritAttrs: false,
  props: {
    /** 当前行是否展开 */
    expanded: { type: Boolean, default: false },
    /** 当前行是否正在加载子行 */
    loading: { type: Boolean, default: false },
    /**
     * 展开切换事件的业务行或分组行，业务字段由调用方模型决定
     * @type {object}
     */
    row: { type: Object, required: true },
    /**
     * 自定义展开按钮图标
     * @param {{expanded: boolean}} scope - 展开图标状态
     * @param {boolean} scope.expanded - 当前行是否展开
     */
    renderExpandIcon: { type: Function, default: null },
  },
  emits: [
    /**
     * 请求切换展开状态
     * @param {object} row - 待切换展开状态的目标行
     */
    'toggle',
  ],
  setup(props, { emit }) {
    /**
     * 阻止行点击冒泡并发送当前行的展开切换事件
     * @param {MouseEvent} e - 展开按钮点击事件
     */
    function onToggleClick(e) {
      stopPropagation(e);
      emit('toggle', props.row);
    }

    return () => {
      if (props.loading) {
        return (
          <button
            type="button"
            class="clarity-xtable--expand-icon clarity-xtable--expand-icon-loading"
          >
            <svg
              viewBox="0 0 1024 1024"
              focusable="false"
              data-icon="loading"
              width="1em"
              height="1em"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d={LOADING_PATH}></path>
            </svg>
          </button>
        );
      }

      const iconContent = props.renderExpandIcon ? (
        props.renderExpandIcon({ expanded: props.expanded })
      ) : (
        <svg
          viewBox="0 0 16 16"
          focusable="false"
          data-icon="expand"
          width="1em"
          height="1em"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d={EXPAND_PATH}></path>
        </svg>
      );

      return (
        <button
          type="button"
          class={{
            'clarity-xtable--expand-icon': true,
            'clarity-xtable--expand-icon-expanded': props.expanded,
          }}
          onClick={onToggleClick}
        >
          {iconContent}
        </button>
      );
    };
  },
};
