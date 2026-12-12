import { ref, watch, onMounted, onBeforeUnmount, nextTick } from 'vue';
import { useSharedResizeObserver } from '../hooks/use-resize-observer';
import { rAF, cAF } from '../utils/raf';
import A11yTag from './a11y-tag';

/**
 * 滚动容器的尺寸与偏移快照
 * @typedef {object} ScrollbarScrollState
 * @property {number} scrollTop - 纵向滚动偏移
 * @property {number} scrollLeft - 横向滚动偏移
 * @property {number} scrollHeight - 内容高度
 * @property {number} scrollWidth - 内容宽度
 * @property {number} clientHeight - 视口高度
 * @property {number} clientWidth - 视口宽度
 */

/** 双轴滑块的最小尺寸，单位为像素 */
const MIN_THUMB_SIZE = 20;

/** 为另一轴滚动条预留的轨道空间，单位为像素 */
const BAR_SIZE = 8;

/**
 * 创建双轴滚动条的尺寸、位置、显示与拖动状态
 * @returns {{
 *   observedEls: Array<Element>,
 *   showV: import('vue').Ref<boolean>,
 *   showH: import('vue').Ref<boolean>,
 *   thumbTop: import('vue').Ref<number>,
 *   thumbLeft: import('vue').Ref<number>,
 *   thumbHeight: import('vue').Ref<number>,
 *   thumbWidth: import('vue').Ref<number>,
 *   vTrackStyle: import('vue').Ref<import('vue').CSSProperties>,
 *   hTrackStyle: import('vue').Ref<import('vue').CSSProperties>,
 *   isDraggingV: import('vue').Ref<boolean>,
 *   isDraggingH: import('vue').Ref<boolean>
 * }} 滚动条响应式状态与观察元素列表
 */
function createScrollbarState() {
  return {
    observedEls: [],
    showV: ref(false),
    showH: ref(false),
    thumbTop: ref(0),
    thumbLeft: ref(0),
    thumbHeight: ref(0),
    thumbWidth: ref(0),
    vTrackStyle: ref({}),
    hTrackStyle: ref({}),
    isDraggingV: ref(false),
    isDraggingH: ref(false),
  };
}

/**
 * 连接滚动容器的尺寸观察与拖动交互，并生成双轴滚动条渲染函数
 * @param {{
 *   containerRef: import('vue').Ref<HTMLElement|null>|null,
 *   contentSelectors: Array<string>,
 *   reverseHorizontalScrollbar: boolean
 * }} props - 滚动容器引用与滚动条配置
 * @returns {() => import('vue').VNodeChild} 双轴滚动条渲染函数
 */
function setupScrollbar(props) {
  const { observe, unobserve } = useSharedResizeObserver();

  const {
    observedEls,
    showV,
    showH,
    thumbTop,
    thumbLeft,
    thumbHeight,
    thumbWidth,
    vTrackStyle,
    hTrackStyle,
    isDraggingV,
    isDraggingH,
  } = createScrollbarState();

  const interaction = {
    boundEl: null,
    isDestroyed: false,
    dragType: null,
    dragStartMouse: 0,
    dragStartThumbPos: 0,
    thumbsRaf: 0,
  };

  /**
   * 读取当前滚动容器的双轴偏移、内容与视口尺寸
   * @returns {ScrollbarScrollState|null} 滚动尺寸快照，无容器时为 null
   */
  function getScrollState() {
    const el = props.containerRef?.value;

    if (!el) return null;

    return {
      scrollTop: el.scrollTop,
      scrollLeft: el.scrollLeft,
      scrollHeight: el.scrollHeight,
      scrollWidth: el.scrollWidth,
      clientHeight: el.clientHeight,
      clientWidth: el.clientWidth,
    };
  }

  /**
   * 按纵向滚动比例更新滑块，并为横向滚动条预留空间
   * @param {ScrollbarScrollState} state - 容器滚动尺寸快照
   */
  function updateVThumb(state) {
    const { scrollTop, scrollHeight, clientHeight } = state;

    const hasH = state.scrollWidth > state.clientWidth + 1;

    const hBarSpace = hasH ? BAR_SIZE : 0;

    const topSpace = props.reverseHorizontalScrollbar ? hBarSpace : 0;

    const bottomSpace = props.reverseHorizontalScrollbar ? 0 : hBarSpace;

    const trackH = clientHeight - hBarSpace;

    thumbHeight.value = Math.max(
      MIN_THUMB_SIZE,
      (clientHeight / scrollHeight) * trackH,
    );
    const maxScrollTop = scrollHeight - clientHeight;

    const maxThumbTop = trackH - thumbHeight.value;

    if (maxScrollTop > 0 && maxThumbTop > 0) {
      thumbTop.value = (scrollTop / maxScrollTop) * maxThumbTop;
    } else {
      thumbTop.value = 0;
    }

    vTrackStyle.value = {
      top: `${topSpace}px`,
      bottom: `${bottomSpace}px`,
    };
  }

  /**
   * 按横向滚动比例更新滑块，并根据反向配置调整轨道位置
   * @param {ScrollbarScrollState} state - 容器滚动尺寸快照
   */
  function updateHThumb(state) {
    const { scrollLeft, scrollWidth, clientWidth } = state;

    const hasV = state.scrollHeight > state.clientHeight + 1;

    const vBarSpace = hasV ? BAR_SIZE : 0;

    const trackW = clientWidth - vBarSpace;

    thumbWidth.value = Math.max(
      MIN_THUMB_SIZE,
      (clientWidth / scrollWidth) * trackW,
    );
    const maxScrollLeft = scrollWidth - clientWidth;

    const maxThumbLeft = trackW - thumbWidth.value;

    if (maxScrollLeft > 0 && maxThumbLeft > 0) {
      thumbLeft.value = (scrollLeft / maxScrollLeft) * maxThumbLeft;
    } else {
      thumbLeft.value = 0;
    }

    hTrackStyle.value = {
      top: props.reverseHorizontalScrollbar ? '0px' : 'auto',
      right: `${vBarSpace}px`,
      bottom: props.reverseHorizontalScrollbar ? 'auto' : '0px',
      left: '0px',
    };
  }

  /** 根据容器溢出情况同步双轴滚动条显示、位置与尺寸 */
  function updateThumbs() {
    const state = getScrollState();

    if (!state) return;

    const hasV = state.scrollHeight > state.clientHeight + 1;

    const hasH = state.scrollWidth > state.clientWidth + 1;

    showV.value = hasV;
    showH.value = hasH;

    if (hasV) {
      updateVThumb(state);
    } else {
      vTrackStyle.value = {};
    }

    if (hasH) {
      updateHThumb(state);
    } else {
      hTrackStyle.value = {};
    }
  }

  /** 容器滚动时按帧合并同步滑块位置 */
  function onContainerScroll() {
    if (interaction.thumbsRaf) return;

    interaction.thumbsRaf = rAF(() => {
      interaction.thumbsRaf = 0;

      if (!interaction.isDestroyed) updateThumbs();
    });
  }

  /** 订阅容器与配置选择器匹配内容的尺寸变化 */
  function setupResizeObserver() {
    const el = props.containerRef?.value;

    if (!el) return;

    const elements = new Set([el]);

    props.contentSelectors.forEach((selector) => {
      el.querySelectorAll(selector).forEach((content) => elements.add(content));
    });

    elements.forEach((content) => {
      observe(content, updateThumbs);
      observedEls.push(content);
    });
  }

  /**
   * 将鼠标拖动位移映射为当前拖动轴的容器滚动偏移
   * @param {MouseEvent} e - 鼠标移动事件
   */
  function onDragMouseMove(e) {
    if (!interaction.dragType) return;

    const el = props.containerRef?.value;

    if (!el) return;

    if (interaction.dragType === 'v') {
      const hBarSpace = showH.value ? BAR_SIZE : 0;

      const trackH = el.clientHeight - hBarSpace;

      const maxThumbTop = trackH - thumbHeight.value;

      if (maxThumbTop <= 0) return;

      const newThumbTop = Math.max(
        0,
        Math.min(
          maxThumbTop,
          interaction.dragStartThumbPos +
            (e.clientY - interaction.dragStartMouse),
        ),
      );

      const maxScrollTop = el.scrollHeight - el.clientHeight;

      if (maxScrollTop > 0) {
        el.scrollTop = (newThumbTop / maxThumbTop) * maxScrollTop;
      }
    } else if (interaction.dragType === 'h') {
      const vBarSpace = showV.value ? BAR_SIZE : 0;

      const trackW = el.clientWidth - vBarSpace;

      const maxThumbLeft = trackW - thumbWidth.value;

      if (maxThumbLeft <= 0) return;

      const newThumbLeft = Math.max(
        0,
        Math.min(
          maxThumbLeft,
          interaction.dragStartThumbPos +
            (e.clientX - interaction.dragStartMouse),
        ),
      );

      const maxScrollLeft = el.scrollWidth - el.clientWidth;

      if (maxScrollLeft > 0) {
        el.scrollLeft = (newThumbLeft / maxThumbLeft) * maxScrollLeft;
      }
    }
  }

  /** 结束滑块拖动并移除文档级鼠标监听 */
  function onDragMouseUp() {
    interaction.dragType = null;
    isDraggingV.value = false;
    isDraggingH.value = false;
    document.removeEventListener('mousemove', onDragMouseMove);
    document.removeEventListener('mouseup', onDragMouseUp);
  }

  /**
   * 记录纵向滑块拖动起点并绑定文档级拖动监听
   * @param {MouseEvent} e - 滑块按下事件
   */
  function onVThumbMouseDown(e) {
    e.preventDefault();
    e.stopPropagation();
    interaction.dragType = 'v';
    isDraggingV.value = true;
    interaction.dragStartMouse = e.clientY;
    interaction.dragStartThumbPos = thumbTop.value;
    document.addEventListener('mousemove', onDragMouseMove);
    document.addEventListener('mouseup', onDragMouseUp);
  }

  /**
   * 记录横向滑块拖动起点并绑定文档级拖动监听
   * @param {MouseEvent} e - 滑块按下事件
   */
  function onHThumbMouseDown(e) {
    e.preventDefault();
    e.stopPropagation();
    interaction.dragType = 'h';
    isDraggingH.value = true;
    interaction.dragStartMouse = e.clientX;
    interaction.dragStartThumbPos = thumbLeft.value;
    document.addEventListener('mousemove', onDragMouseMove);
    document.addEventListener('mouseup', onDragMouseUp);
  }

  /**
   * 点击纵向轨道空白处时将滑块中心定位到点击位置
   * @param {MouseEvent} e - 轨道按下事件
   */
  function onVTrackMouseDown(e) {
    if (e.target !== e.currentTarget) return;

    const el = props.containerRef?.value;

    if (!el) return;

    const trackRect = e.currentTarget.getBoundingClientRect();

    const clickY = e.clientY - trackRect.top;

    const maxThumbTop = trackRect.height - thumbHeight.value;

    if (maxThumbTop <= 0) return;

    const targetY = Math.max(
      0,
      Math.min(maxThumbTop, clickY - thumbHeight.value / 2),
    );

    const maxScrollTop = el.scrollHeight - el.clientHeight;

    if (maxScrollTop > 0) {
      el.scrollTop = (targetY / maxThumbTop) * maxScrollTop;
    }
  }

  /**
   * 点击横向轨道空白处时将滑块中心定位到点击位置
   * @param {MouseEvent} e - 轨道按下事件
   */
  function onHTrackMouseDown(e) {
    if (e.target !== e.currentTarget) return;

    const el = props.containerRef?.value;

    if (!el) return;

    const trackRect = e.currentTarget.getBoundingClientRect();

    const clickX = e.clientX - trackRect.left;

    const maxThumbLeft = trackRect.width - thumbWidth.value;

    if (maxThumbLeft <= 0) return;

    const targetX = Math.max(
      0,
      Math.min(maxThumbLeft, clickX - thumbWidth.value / 2),
    );

    const maxScrollLeft = el.scrollWidth - el.clientWidth;

    if (maxScrollLeft > 0) {
      el.scrollLeft = (targetX / maxThumbLeft) * maxScrollLeft;
    }
  }

  /** 移除原容器滚动监听与全部尺寸观察订阅 */
  function unbindScroll() {
    interaction.boundEl?.removeEventListener('scroll', onContainerScroll);
    interaction.boundEl = null;

    for (let i = 0; i < observedEls.length; i += 1) {
      unobserve(observedEls[i], updateThumbs);
    }

    observedEls.length = 0;
  }

  /** 清理旧绑定并连接当前容器的滚动和尺寸变化监听 */
  function bindScroll() {
    if (interaction.isDestroyed) return;

    unbindScroll();

    const el = props.containerRef?.value;

    if (!el) return;

    interaction.boundEl = el;
    el.addEventListener('scroll', onContainerScroll, { passive: true });
    setupResizeObserver();
    updateThumbs();
  }

  /** 注册容器与配置侦听，并在挂载和卸载时连接或清理交互资源 */
  function connectLifecycle() {
    watch(
      () => props.containerRef?.value,
      (el) => {
        unbindScroll();
        onDragMouseUp();
        showV.value = false;
        showH.value = false;

        if (el) nextTick(() => bindScroll());
      },
    );

    watch(() => props.reverseHorizontalScrollbar, updateThumbs);

    watch(() => (props.contentSelectors || []).join('\0'), bindScroll);

    onMounted(() => {
      nextTick(() => {
        if (props.containerRef?.value) bindScroll();
      });
    });

    onBeforeUnmount(() => {
      interaction.isDestroyed = true;

      if (interaction.thumbsRaf) {
        cAF(interaction.thumbsRaf);
        interaction.thumbsRaf = 0;
      }

      unbindScroll();
      onDragMouseUp();
    });
  }

  connectLifecycle();

  return () => (
    <>
      {showV.value && (
        <A11yTag
          tag="div"
          class="clarity-xtable--scrollbar-v-track"
          style={vTrackStyle.value}
          onMousedown={onVTrackMouseDown}
        >
          <A11yTag
            tag="div"
            class={[
              'clarity-xtable--scrollbar-v-thumb',
              {
                'clarity-xtable--scrollbar-v-thumb-dragging': isDraggingV.value,
              },
            ]}
            style={{
              top: `${thumbTop.value}px`,
              height: `${thumbHeight.value}px`,
            }}
            onMousedown={onVThumbMouseDown}
          />
        </A11yTag>
      )}
      {showH.value && (
        <A11yTag
          tag="div"
          class="clarity-xtable--scrollbar-h-track"
          style={hTrackStyle.value}
          onMousedown={onHTrackMouseDown}
        >
          <A11yTag
            tag="div"
            class={[
              'clarity-xtable--scrollbar-h-thumb',
              {
                'clarity-xtable--scrollbar-h-thumb-dragging': isDraggingH.value,
              },
            ]}
            style={{
              left: `${thumbLeft.value}px`,
              width: `${thumbWidth.value}px`,
            }}
            onMousedown={onHThumbMouseDown}
          />
        </A11yTag>
      )}
    </>
  );
}

/** 跟随容器尺寸和滚动位置更新、支持滑块拖动的双轴滚动条组件 */
export default {
  name: 'Scrollbar',
  props: {
    /** 双轴滚动条绑定的滚动容器元素引用 */
    containerRef: {
      /** @type {import('vue').PropType<import('../types').ScrollbarProps['containerRef']>} */
      type: Object,
      default: null,
    },
    /** 容器内需要观察尺寸变化的内容元素选择器列表 */
    contentSelectors: {
      /** @type {import('vue').PropType<import('../types').ScrollbarProps['contentSelectors']>} */
      type: Array,
      default: () => [],
    },
    /** 是否将横向滚动条放在容器顶部 */
    reverseHorizontalScrollbar: { type: Boolean, default: false },
  },
  setup: setupScrollbar,
};
