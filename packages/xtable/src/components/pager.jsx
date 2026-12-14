import { computed, inject } from 'vue';
import { useUI, numberFormat, THEME_SCOPE_KEY } from '@claritynexus/shared';
import { useRootSurfaceSlice } from '../hooks/use-pipeline-context';
import { useI18n } from '../hooks/use-i18n';

const PREV_PATH = 'm10.5 2.5 1 1L7 8l4.5 4.5-1 1L5 8z';

const NEXT_PATH = 'm5.5 2.5-1 1L9 8l-4.5 4.5 1 1L11 8z';

/**
 * 渲染分页方向箭头，首末页使用双箭头
 * @param {boolean} next - 是否指向下一页方向
 * @param {boolean} [double] - 是否使用双箭头，默认 false
 * @returns {import('vue').VNode} 分页 SVG 图标
 */
function renderIcon(next, double = false) {
  const path = next ? NEXT_PATH : PREV_PATH;

  return (
    <svg
      viewBox="0 0 16 16"
      focusable="false"
      width="1em"
      height="1em"
      fill="currentColor"
      aria-hidden="true"
    >
      {double ? (
        <g transform="translate(2 0) scale(.75 1)">
          <path
            d={path}
            transform="translate(-3 0)"
          ></path>
          <path
            d={path}
            transform="translate(3 0)"
          ></path>
        </g>
      ) : (
        <path d={path}></path>
      )}
    </svg>
  );
}

/** 首页、上一页、下一页和末页按钮的图标插槽 */
const iconSlots = {
  first: {
    /**
     * 渲染跳转首页的双箭头图标
     * @returns {import('vue').VNode} 首页按钮图标
     */
    icon: () => renderIcon(false, true),
  },
  prev: {
    /**
     * 渲染跳转上一页的箭头图标
     * @returns {import('vue').VNode} 上一页按钮图标
     */
    icon: () => renderIcon(false),
  },
  next: {
    /**
     * 渲染跳转下一页的箭头图标
     * @returns {import('vue').VNode} 下一页按钮图标
     */
    icon: () => renderIcon(true),
  },
  last: {
    /**
     * 渲染跳转末页的双箭头图标
     * @returns {import('vue').VNode} 末页按钮图标
     */
    icon: () => renderIcon(true, true),
  },
};

export default {
  name: 'TablePager',
  inheritAttrs: false,
  props: {
    /** 分页区域与控件的尺寸规格（优先 root.surface） */
    size: {
      type: String,
      default: undefined,
    },
    /** 是否显示默认分页区域（优先 root.surface） */
    showPager: {
      type: Boolean,
      default: undefined,
    },
    /** 无限滚动模式下隐藏默认分页区域（优先 root.surface） */
    infiniteScroll: {
      type: Boolean,
      default: undefined,
    },
    /** 当前列数量，无列时隐藏默认分页区域（优先 root.surface） */
    columnCount: {
      type: Number,
      default: undefined,
    },
    /** 每页条数选择器浮层是否挂载到外部容器 */
    teleported: {
      type: Boolean,
      default: false,
    },
    /** 分页统计与末页计算使用的数据或分组总数（优先 root.surface） */
    total: {
      type: Number,
      default: undefined,
    },
    /** 是否使用分组数量作为分页统计单位（优先 root.surface） */
    groupPagination: {
      type: Boolean,
      default: undefined,
    },
    /** 当前页码，从 1 开始（优先 root.surface） */
    currentPage: {
      type: Number,
      default: undefined,
    },
    /** 每页数据或分组数量（优先 root.surface） */
    pageSize: {
      type: Number,
      default: undefined,
    },
    /**
     * 每页条数选择器的数值选项（优先 root.surface）
     * @type {Array<number>}
     */
    pageSizes: {
      type: Array,
      default: undefined,
    },
    /**
     * 分页开关，对象不读取固定字段，仅启用默认布局，null 隐藏分页
     * 渲染逻辑还消费上层传入的字符串布局，但运行时声明未包含 String
     * @type {object|boolean|null}
     */
    pager: {
      type: [Object, Boolean],
      default: undefined,
    },
    /** 是否禁用翻页及每页条数选择（优先 root.surface） */
    disabled: {
      type: Boolean,
      default: undefined,
    },
  },
  emits: [
    /**
     * 请求切换页码
     * @param {number} val - 目标页码，从 1 开始
     */
    'page-change',
    /**
     * 请求调整每页条数，派发前先请求首页
     * @param {number} val - 新的每页条数
     */
    'size-change',
  ],
  slots: ['pagination'],
  setup(props, { slots, emit }) {
    const themeScope = inject(THEME_SCOPE_KEY, null);

    const { surface, readSurface } = useRootSurfaceSlice('pager', props);

    const UI = useUI();

    const { t } = useI18n();

    // --- 派生 ---
    const options = computed(() => {
      const pageSizes = readSurface('pageSizes', [10, 20, 50, 100]);

      return pageSizes.map((v) => ({
        label: `${v} ${t(readSurface('groupPagination') ? 'clarity.pager.groupPagesize' : 'clarity.pager.pagesize')} `,
        value: v,
      }));
    });

    const from = computed(() => {
      const groupPagination = !!readSurface('groupPagination');

      const total = readSurface('total', 0);

      const currentPage = readSurface('currentPage', 1);

      const pageSize = readSurface('pageSize', 20);

      return groupPagination && !total ? 0 : (currentPage - 1) * pageSize + 1;
    });

    const to = computed(() => {
      const groupPagination = !!readSurface('groupPagination');

      const total = readSurface('total', 0);

      const currentPage = readSurface('currentPage', 1);

      const pageSize = readSurface('pageSize', 20);

      const summary = currentPage * pageSize;

      if (total === 0) return groupPagination ? 0 : pageSize;

      if (total < summary) return total;

      return summary;
    });

    const last = computed(() =>
      Math.ceil(readSurface('total', 0) / readSurface('pageSize', 20)),
    );

    const prevDisabled = computed(
      () => !!readSurface('disabled') || readSurface('currentPage', 1) === 1,
    );

    const nextDisabled = computed(() => {
      const total = readSurface('total', 0);

      const pageSize = readSurface('pageSize', 20);

      return (
        !!readSurface('disabled') ||
        total <= pageSize ||
        readSurface('currentPage', 1) === last.value
      );
    });

    // --- 方法 ---
    /**
     * 发送目标页码变更事件
     * @param {number} val - 目标页码
     */
    function handleCurrentChange(val) {
      if (surface?.onPageChange) surface.onPageChange(val);
      else emit('page-change', val);
    }

    /**
     * 请求切换到第一页
     */
    function onFirst() {
      handleCurrentChange(1);
    }

    /**
     * 请求切换到当前页的前一页
     */
    function onPrev() {
      handleCurrentChange(readSurface('currentPage', 1) - 1);
    }

    /**
     * 请求切换到当前页的后一页
     */
    function onNext() {
      handleCurrentChange(readSurface('currentPage', 1) + 1);
    }

    /**
     * 请求切换到计算得到的最后一页
     */
    function onLast() {
      handleCurrentChange(last.value);
    }

    /**
     * 调整每页条数前先请求重置到第一页
     * @param {number} val - 新的每页条数
     */
    function handleSizeChange(val) {
      if (surface?.onPageChange || surface?.onSizeChange) {
        surface.onPageChange?.(1);
        surface.onSizeChange?.(val);

        return;
      }

      emit('page-change', 1);
      emit('size-change', val);
    }

    return () => {
      if (slots.pagination) return slots.pagination();

      const showPager = readSurface('showPager', true);

      const infiniteScroll = !!readSurface('infiniteScroll');

      const columnCount = readSurface('columnCount', 0);

      const pager = readSurface('pager', null);

      const size = readSurface('size', 'default');

      const total = readSurface('total', 0);

      const groupPagination = !!readSurface('groupPagination');

      const pageSize = readSurface('pageSize', 20);

      const disabled = !!readSurface('disabled');

      if (infiniteScroll || !columnCount || !pager || !showPager) {
        return null;
      }

      const layout =
        typeof pager === 'string'
          ? pager
          : 'total, first, prev, next, last, sizes';

      return (
        <div
          class={['clarity-pager', `clarity-pager--${size}`]}
          data-clarity-theme={themeScope?.value?.theme}
        >
          {layout.includes('total') && (
            <div class="clarity-pager-total">
              {t(
                groupPagination
                  ? 'clarity.pager.groupTotal'
                  : 'clarity.pager.total',
                {
                  total: numberFormat(total),
                  from: numberFormat(from.value),
                  to: numberFormat(to.value),
                },
              )}
            </div>
          )}
          <div class="clarity-pager-buttons">
            {layout.includes('first') && (
              <UI.Button
                key="first"
                aria-label={t('clarity.pager.first')}
                size={size}
                v-slots={iconSlots.first}
                disabled={prevDisabled.value}
                onClick={onFirst}
              />
            )}
            {layout.includes('prev') && (
              <UI.Button
                key="prev"
                aria-label={t('clarity.pager.previous')}
                size={size}
                v-slots={iconSlots.prev}
                disabled={prevDisabled.value}
                onClick={onPrev}
              />
            )}
            {layout.includes('next') && (
              <UI.Button
                key="next"
                aria-label={t('clarity.pager.next')}
                size={size}
                v-slots={iconSlots.next}
                disabled={nextDisabled.value}
                onClick={onNext}
              />
            )}
            {layout.includes('last') && (
              <UI.Button
                key="last"
                aria-label={t('clarity.pager.last')}
                size={size}
                v-slots={iconSlots.last}
                disabled={nextDisabled.value}
                onClick={onLast}
              />
            )}
          </div>
          {layout.includes('sizes') && (
            <div class="clarity-pager-sizes">
              <UI.Select
                size={size}
                model-value={pageSize}
                options={options.value}
                teleported={props.teleported}
                disabled={disabled}
                onChange={handleSizeChange}
              />
            </div>
          )}
        </div>
      );
    };
  },
};
