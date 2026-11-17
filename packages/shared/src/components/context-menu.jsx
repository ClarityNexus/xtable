import { ref, computed, watch, onBeforeUnmount, Fragment, Teleport } from 'vue';
import { onClickOutside, useEventListener } from '@vueuse/core';
import { usePopper } from '../hooks/use-popper';
import { useThemeScope } from '../hooks/use-theme-scope';
import Scrollbar from './scrollbar';

/**
 * 菜单浮层使用的递归菜单项
 * @typedef {import('../types').ContextMenuItem} ContextMenuItem
 */

/**
 * 阻止菜单区域打开浏览器原生右键菜单
 * @param {MouseEvent} event - 右键菜单事件
 */
function preventContextMenu(event) {
  event.preventDefault();
}

/**
 * 阻止菜单内滚轮事件传播到外层容器
 * @param {WheelEvent} event - 滚轮事件
 */
function stopWheel(event) {
  event.stopPropagation();
}

/**
 * 判断菜单项是否包含非空子菜单列表
 * @param {ContextMenuItem} item - 菜单项
 * @returns {boolean} 是否存在子菜单
 */
function hasChildren(item) {
  return Array.isArray(item?.children) && item.children.length > 0;
}

/**
 * 渲染菜单项、分隔线及子菜单触发入口
 * @param {object} options - 菜单渲染配置
 * @param {Array<ContextMenuItem>} options.items - 菜单项列表
 * @param {string|number|null} options.openKey - 当前展开的菜单项键
 * @param {(key: string|number|null, anchor?: Element|null) => void} options.onOpen - 子菜单展开或关闭回调
 * @param {(item: ContextMenuItem) => void} options.onSelect - 叶子菜单项选择回调
 * @param {boolean} options.submenu - 是否在渲染子菜单
 * @returns {Array<import('vue').VNode>} 菜单项虚拟节点列表
 */
function renderItems({ items, openKey, onOpen, onSelect, submenu }) {
  return items.map((item) => {
    const open = hasChildren(item) && openKey === item.key;

    /**
     * 悬停时打开当前子菜单，主菜单叶子项则关闭已有子菜单
     * @param {MouseEvent} event - 鼠标进入事件
     */
    function onEnter(event) {
      if (hasChildren(item)) {
        onOpen(item.key, event.currentTarget);

        return;
      }

      if (!submenu) onOpen(null);
    }

    /**
     * 点击时切换子菜单，叶子项则通知选择
     * @param {MouseEvent} event - 点击事件
     */
    function onClick(event) {
      event.stopPropagation();

      if (hasChildren(item)) {
        if (open) {
          onOpen(null);

          return;
        }

        onOpen(item.key, event.currentTarget);

        return;
      }

      onSelect(item);
    }

    return (
      <Fragment key={item.key}>
        {item.divided && (
          <li
            class="clarity-xtable--context-menu-divided"
            role="separator"
          />
        )}
        <li
          role="none"
          class={[
            'clarity-xtable--context-menu-entry',
            open && 'clarity-xtable--context-menu-entry-open',
            hasChildren(item) && 'has-submenu',
          ]}
        >
          <button
            type="button"
            role="menuitem"
            class={[
              'clarity-xtable--context-menu-item',
              item.disabled && 'clarity-xtable--context-menu-item-disabled',
              hasChildren(item) &&
                'clarity-xtable--context-menu-item-submenu-trigger',
            ]}
            disabled={item.disabled}
            aria-haspopup={hasChildren(item) ? 'menu' : undefined}
            aria-expanded={hasChildren(item) ? open : undefined}
            data-menu-key={item.key}
            onMouseenter={onEnter}
            onClick={onClick}
          >
            <span class="clarity-xtable--context-menu-label">{item.label}</span>
            {hasChildren(item) ? (
              <span
                class="clarity-xtable--context-menu-caret"
                aria-hidden="true"
              >
                ›
              </span>
            ) : null}
          </button>
        </li>
      </Fragment>
    );
  });
}

/**
 * 管理子菜单展开、浮层定位和外部点击及 Escape 关闭行为
 * @param {object} props - 菜单属性与关闭回调
 * @param {Array<ContextMenuItem>} props.items - 菜单项列表
 * @param {boolean} props.visible - 菜单可见状态
 * @param {number} props.x - 主菜单横向坐标
 * @param {number} props.y - 主菜单纵向坐标
 * @param {number} props.maxHeight - 最大高度
 * @param {((item: ContextMenuItem) => void)|null} props.onSelect - 菜单选择回调
 * @param {(() => void)|null} props.onClose - 菜单关闭回调
 * @returns {{
 *   openKey: import('vue').Ref<string|number|null>,
 *   openChildren: import('vue').ComputedRef<Array<ContextMenuItem>|null>,
 *   mainShellRef: import('vue').Ref<HTMLDivElement|null>,
 *   subShellRef: import('vue').Ref<HTMLDivElement|null>,
 *   mainScrollRef: import('vue').Ref<HTMLUListElement|null>,
 *   subScrollRef: import('vue').Ref<HTMLUListElement|null>,
 *   onOpen: (key: string|number|null, anchor?: Element|null) => void,
 *   keepOpen: () => void
 * }} 子菜单状态、元素引用与展开方法
 */
function useSubmenu(props) {
  const openKey = ref(null);

  const mainShellRef = ref(null);

  const subShellRef = ref(null);

  const mainScrollRef = ref(null);

  const subScrollRef = ref(null);

  const triggerRef = ref(null);

  const openChildren = computed(() => {
    const item = props.items.find((entry) => entry.key === openKey.value);

    return item?.children?.length ? item.children : null;
  });

  const { update } = usePopper({
    reference: triggerRef,
    floating: subShellRef,
    visible: () => !!openChildren.value,
    placement: 'right-start',
    offset: [0, 4],
    strategy: 'fixed',
    maxWidth: false,
    popperOptions: {
      modifiers: [
        {
          name: 'flip',
          options: {
            fallbackPlacements: ['left-start', 'right-end', 'left-end'],
          },
        },
        {
          name: 'preventOverflow',
          options: { padding: 8, altAxis: true },
        },
      ],
    },
  });

  /**
   * 清空子菜单展开键和定位参考元素
   */
  function closeSubmenu() {
    openKey.value = null;
    triggerRef.value = null;
  }

  /**
   * 设置子菜单展开项与定位参考元素，null 表示关闭
   * @param {string|number|null} key - 要展开的菜单项键，null 表示关闭
   * @param {Element|null} [trigger] - 子菜单触发元素
   */
  function onOpen(key, trigger) {
    if (key === null) {
      closeSubmenu();

      return;
    }

    triggerRef.value = trigger || triggerRef.value;
    openKey.value = key;
  }

  watch(
    () => props.visible,
    (visible) => {
      if (!visible) closeSubmenu();
    },
  );

  watch(
    () => props.items,
    () => {
      closeSubmenu();
    },
  );

  onClickOutside(
    mainShellRef,
    () => {
      if (props.visible) props.onClose?.();
    },
    { ignore: [subShellRef] },
  );

  useEventListener(mainScrollRef, 'scroll', () => {
    update();
  });

  useEventListener(document, 'keydown', (event) => {
    if (!props.visible || event.key !== 'Escape') return;

    if (openKey.value !== null) {
      closeSubmenu();

      return;
    }

    props.onClose?.();
  });

  onBeforeUnmount(closeSubmenu);

  return {
    openKey,
    openChildren,
    mainShellRef,
    subShellRef,
    mainScrollRef,
    subScrollRef,
    onOpen,
    /**
     * 鼠标进入子菜单时保留当前展开项与定位参考
     */
    keepOpen: () => {
      onOpen(openKey.value, triggerRef.value);
    },
  };
}

/** 渲染右键菜单并管理子菜单交互与关闭请求 */
export default {
  name: 'ContextMenu',
  inheritAttrs: false,
  props: {
    /** 是否渲染菜单，并启用外部点击和 Escape 关闭行为 */
    visible: { type: Boolean, default: false },
    /** 主菜单根元素的横向定位坐标，单位为像素 */
    x: { type: Number, default: 0 },
    /** 主菜单根元素的纵向定位坐标，单位为像素 */
    y: { type: Number, default: 0 },
    /** 主菜单最大高度，正数时设置像素高度上限 */
    maxHeight: { type: Number, default: 0 },
    /** 递归菜单项列表，禁用项不触发选择通知 */
    items: {
      /** @type {import('vue').PropType<import('../types').ContextMenuProps['items']>} */
      type: Array,
      default: () => [],
    },
    /** 可用叶子菜单项被选择时调用的回调 */
    onSelect: {
      /** @type {import('vue').PropType<import('../types').ContextMenuProps['onSelect']>} */
      type: Function,
      default: null,
    },
    /** 外部点击或 Escape 请求关闭菜单时的无参回调 */
    onClose: {
      /** @type {import('vue').PropType<import('../types').ContextMenuProps['onClose']>} */
      type: Function,
      default: null,
    },
  },
  setup(props) {
    const submenu = useSubmenu(props);

    const themeScope = useThemeScope();

    const classes = computed(() => {
      const { size } = themeScope.value;

      return [
        'clarity-xtable--context-menu-shell',
        size && `clarity-xtable--context-menu-shell--${size}`,
      ];
    });

    const mainStyle = computed(() => {
      const style = {
        left: `${props.x}px`,
        top: `${props.y}px`,
      };

      if (props.maxHeight > 0) style.maxHeight = `${props.maxHeight}px`;

      return style;
    });

    /**
     * 过滤禁用菜单项并转发可用项的选择通知
     * @param {ContextMenuItem} item - 被选择的菜单项
     */
    function onSelect(item) {
      if (item?.disabled) return;

      props.onSelect?.(item);
    }

    return () => {
      if (!props.visible) return null;

      return (
        <Teleport to="body">
          <Fragment>
            <div
              ref={submenu.mainShellRef}
              class={classes.value}
              data-clarity-theme={themeScope.value.theme}
              style={mainStyle.value}
              onContextmenu={preventContextMenu}
              onWheel={stopWheel}
            >
              <ul
                ref={submenu.mainScrollRef}
                class="clarity-xtable--context-menu"
                role="menu"
              >
                {renderItems({
                  items: props.items,
                  openKey: submenu.openKey.value,
                  onOpen: submenu.onOpen,
                  onSelect,
                  submenu: false,
                })}
              </ul>
              <Scrollbar
                containerRef={submenu.mainScrollRef}
                contentSelectors={['.clarity-xtable--context-menu']}
              />
            </div>
            {submenu.openChildren.value ? (
              <div
                ref={submenu.subShellRef}
                class={[classes.value, 'clarity-xtable--context-submenu']}
                data-clarity-theme={themeScope.value.theme}
                onContextmenu={preventContextMenu}
                onWheel={stopWheel}
                onMouseenter={submenu.keepOpen}
              >
                <ul
                  ref={submenu.subScrollRef}
                  class="clarity-xtable--context-menu"
                  role="menu"
                >
                  {renderItems({
                    items: submenu.openChildren.value,
                    openKey: null,
                    onOpen: submenu.onOpen,
                    onSelect,
                    submenu: true,
                  })}
                </ul>
                <Scrollbar
                  containerRef={submenu.subScrollRef}
                  contentSelectors={['.clarity-xtable--context-menu']}
                />
              </div>
            ) : null}
          </Fragment>
        </Teleport>
      );
    };
  },
};
