import {
  resolveLabelText,
  isGroupRow,
  isGroupFooter,
  writeClipboard,
  playElementsFlash,
} from '@claritynexus/shared';
import { readColumnKey } from './column-tree';
import { cellPlainText, rowCopyText } from './cell';
import { FLASH_OK } from './motion';

// --- 文案 ---
/** 内置菜单操作的翻译键与中文默认标签映射 */
const MENU_TEXT = {
  'copy-cell': ['clarity.xtable.contextMenu.copyCell', '复制单元格'],
  'copy-row': ['clarity.xtable.contextMenu.copyRow', '复制行'],
  paste: ['clarity.xtable.contextMenu.paste', '粘贴'],
  clear: ['clarity.xtable.contextMenu.clear', '清除内容'],
  'insert-row-above': [
    'clarity.xtable.contextMenu.insertRowAbove',
    '在上方插入行',
  ],
  'insert-row-below': [
    'clarity.xtable.contextMenu.insertRowBelow',
    '在下方插入行',
  ],
  'delete-row': ['clarity.xtable.contextMenu.deleteRow', '删除行'],
  'hide-column': ['clarity.xtable.contextMenu.hideColumn', '隐藏此列'],
  'group-insert': ['clarity.xtable.contextMenu.groupInsert', '插入'],
  'group-delete': ['clarity.xtable.contextMenu.groupDelete', '删除'],
  'group-column-width': ['clarity.xtable.contextMenu.groupColumnWidth', '列宽'],
  'group-freeze': ['clarity.xtable.contextMenu.groupFreeze', '冻结'],
  'auto-size-column': [
    'clarity.xtable.contextMenu.autoSizeColumn',
    '自适应此列',
  ],
  'auto-size-all': ['clarity.xtable.contextMenu.autoSizeAll', '自适应全部列宽'],
  'fit-width': ['clarity.xtable.contextMenu.fitWidth', '适应表格宽度'],
  'freeze-column': ['clarity.xtable.contextMenu.freezeColumn', '冻结到此列'],
  'unfreeze-columns': [
    'clarity.xtable.contextMenu.unfreezeColumns',
    '取消冻结列',
  ],
  'freeze-rows': ['clarity.xtable.contextMenu.freezeRows', '冻结到此行'],
  'unfreeze-rows': ['clarity.xtable.contextMenu.unfreezeRows', '取消冻结行'],
  'group-show-columns': [
    'clarity.xtable.contextMenu.groupShowColumns',
    '显示隐藏列',
  ],
  'show-all-columns': [
    'clarity.xtable.contextMenu.showAllColumns',
    '显示全部列',
  ],
  'insert-column-left': [
    'clarity.xtable.contextMenu.insertColumnLeft',
    '在左侧插入列',
  ],
  'insert-column-right': [
    'clarity.xtable.contextMenu.insertColumnRight',
    '在右侧插入列',
  ],
  'delete-column': ['clarity.xtable.contextMenu.deleteColumn', '删除列'],
};

/**
 * 解析内置菜单标签，翻译缺失时使用中文默认文本
 * @param {(key: string, ...args: Array<*>) => string} t - 翻译函数
 * @param {string} key - 菜单操作标识
 * @returns {string} 菜单标签，未知操作为空字符串
 */
export function builtinLabel(t, key) {
  const pair = MENU_TEXT[key];

  if (!pair) return '';

  const text = t(pair[0]);

  if (!text || text === pair[0]) return pair[1];

  return text;
}

// --- 可见性谓词 ---
/**
 * 判断目标是否为不支持普通行操作的分组行或分组尾行
 * @param {object} ctx - 菜单上下文
 * @returns {boolean} 是否隐藏普通行操作
 */
export function hideOnGroup(ctx) {
  return !!(isGroupRow(ctx.row) || isGroupFooter(ctx.row));
}

/**
 * 判断目标列是否缺少业务字段
 * @param {object} ctx - 菜单上下文
 * @returns {boolean} 是否隐藏依赖字段的操作
 */
export function hideWithoutProp(ctx) {
  return !ctx.column?.prop;
}

/**
 * 单元格展示文本是否为空（清除内容的无操作态）
 * @param {object} ctx - 菜单上下文
 * @returns {boolean} 是否没有可清除的内容
 */
export function isDisplayedEmpty(ctx) {
  return !String(ctx.value || '').trim();
}

/**
 * 统计仍可见的数据列，用于禁止藏掉最后一列
 * @param {Array<object>} columns - 列树
 * @param {(key: string) => boolean} getColumnVisible - 列可见性
 * @returns {number} 可见数据列数量
 */
export function visibleDataColumnCount(columns, getColumnVisible) {
  let count = 0;

  /**
   * @param {Array<object>} list - 当前层级
   */
  function walk(list) {
    (list || []).forEach((column) => {
      if (column?.children?.length) {
        walk(column.children);

        return;
      }

      if (!column?.prop || getColumnVisible?.(column.prop) === false) return;

      count += 1;
    });
  }

  walk(columns);

  return count;
}

// --- 内置动作 ---
/**
 * 发起单元格文本复制并播放成功强调动画
 * @param {{cell: HTMLTableCellElement}} ctx - 包含单元格节点的菜单上下文，保留其他交互字段
 * @returns {Promise<void>} 强调动画完成的任务，不等待剪贴板写入
 */
export async function copyCell(ctx) {
  writeClipboard(cellPlainText(ctx.cell));
  await playElementsFlash(ctx.cell, FLASH_OK);
}

/**
 * 发起整行文本复制并强调行内节点
 * @param {{rowEl: HTMLTableRowElement}} ctx - 包含行节点的菜单上下文，保留其他交互字段
 * @returns {Promise<void>} 强调动画完成的任务，不等待剪贴板写入
 */
export async function copyRow(ctx) {
  writeClipboard(rowCopyText(ctx.rowEl, ctx.row, ctx.leafColumns));
  await playElementsFlash(ctx.rowEl ? [...ctx.rowEl.children] : [], FLASH_OK);
}

/**
 * 分派内置复制、恢复列或注入菜单操作，不等待异步操作
 * @param {string} key - 菜单操作标识
 * @param {object} ctx - 菜单上下文
 * @param {Record<string, (ctx: object) => void>} actions - 注入操作函数映射，签名由各动作定义
 */
export function runAction(key, ctx, actions) {
  if (key === 'copy-cell') {
    copyCell(ctx);

    return;
  }

  if (key === 'copy-row') {
    copyRow(ctx);

    return;
  }

  if (key.startsWith('show-column:')) {
    actions?.['show-column']?.(key.slice('show-column:'.length));

    return;
  }

  actions?.[key]?.(ctx);
}

// --- 默认菜单项 ---
/**
 * 构建默认菜单层级及各操作的上下文可见性配置
 * @param {(key: string, ...args: Array<*>) => string} t - 翻译函数
 * @param {{
 *   columns?: Array<object>,
 *   getColumnVisible?: (key: string) => boolean,
 *   frozenColumnKeys?: () => Array<string>,
 *   frozenRowCount?: () => number
 * }} [view] - 列可见性与冻结状态
 * @returns {Array<{
 *   key: string,
 *   label: string,
 *   divided?: boolean,
 *   hidden?: (ctx: object) => boolean,
 *   disabled?: (ctx: object) => boolean,
 *   children?: Array<object>
 * }>} 默认菜单配置，子项递归使用同一配置结构
 */
export function defaultItems(t, view = {}) {
  return [
    { key: 'copy-cell', label: builtinLabel(t, 'copy-cell') },
    { key: 'copy-row', label: builtinLabel(t, 'copy-row') },
    {
      key: 'paste',
      label: builtinLabel(t, 'paste'),
      /**
       * 隐藏分组行或无业务字段单元格的粘贴操作
       * @param {object} ctx - 菜单目标上下文
       * @returns {boolean} 是否隐藏粘贴操作
       */
      hidden: (ctx) => hideOnGroup(ctx) || hideWithoutProp(ctx),
    },
    {
      key: 'clear',
      label: builtinLabel(t, 'clear'),
      divided: true,
      hidden: (ctx) => hideOnGroup(ctx) || hideWithoutProp(ctx),
      disabled: isDisplayedEmpty,
    },
    {
      key: 'group-insert',
      label: builtinLabel(t, 'group-insert'),
      divided: true,
      children: [
        {
          key: 'insert-row-above',
          label: builtinLabel(t, 'insert-row-above'),
          hidden: hideOnGroup,
        },
        {
          key: 'insert-row-below',
          label: builtinLabel(t, 'insert-row-below'),
          hidden: hideOnGroup,
        },
        {
          key: 'insert-column-left',
          label: builtinLabel(t, 'insert-column-left'),
          divided: true,
          hidden: hideWithoutProp,
        },
        {
          key: 'insert-column-right',
          label: builtinLabel(t, 'insert-column-right'),
          hidden: hideWithoutProp,
        },
      ],
    },
    {
      key: 'group-delete',
      label: builtinLabel(t, 'group-delete'),
      children: [
        {
          key: 'delete-row',
          label: builtinLabel(t, 'delete-row'),
          hidden: hideOnGroup,
        },
        {
          key: 'delete-column',
          label: builtinLabel(t, 'delete-column'),
          hidden: hideWithoutProp,
        },
      ],
    },
    {
      key: 'hide-column',
      label: builtinLabel(t, 'hide-column'),
      divided: true,
      hidden: hideWithoutProp,
      /**
       * 只剩一列数据时禁用隐藏，避免表体被藏空
       * @returns {boolean} 是否禁用
       */
      disabled: () =>
        visibleDataColumnCount(view.columns, view.getColumnVisible) <= 1,
    },
    {
      key: 'group-column-width',
      label: builtinLabel(t, 'group-column-width'),
      children: [
        {
          key: 'auto-size-column',
          label: builtinLabel(t, 'auto-size-column'),
          hidden: hideWithoutProp,
        },
        { key: 'auto-size-all', label: builtinLabel(t, 'auto-size-all') },
        { key: 'fit-width', label: builtinLabel(t, 'fit-width') },
      ],
    },
    {
      key: 'group-freeze',
      label: builtinLabel(t, 'group-freeze'),
      children: [
        {
          key: 'freeze-column',
          label: builtinLabel(t, 'freeze-column'),
          hidden: hideWithoutProp,
          /**
           * 当前列已是冻结边界时无需再次冻结
           * @param {object} ctx - 菜单上下文
           * @returns {boolean} 是否禁用
           */
          disabled: (ctx) => {
            const keys = view.frozenColumnKeys?.() || [];

            return (
              keys.length > 0 &&
              keys[keys.length - 1] === readColumnKey(ctx.column)
            );
          },
        },
        {
          key: 'unfreeze-columns',
          label: builtinLabel(t, 'unfreeze-columns'),
          hidden: () => !(view.frozenColumnKeys?.() || []).length,
        },
        {
          key: 'freeze-rows',
          label: builtinLabel(t, 'freeze-rows'),
          divided: true,
          hidden: hideOnGroup,
          /**
           * 已经冻结到这一行时无需再次冻结
           * @param {object} ctx - 菜单上下文
           * @returns {boolean} 是否禁用
           */
          disabled: (ctx) =>
            (view.frozenRowCount?.() || 0) === ctx.dataIndex + 1,
        },
        {
          key: 'unfreeze-rows',
          label: builtinLabel(t, 'unfreeze-rows'),
          hidden: () => (view.frozenRowCount?.() || 0) < 1,
        },
      ],
    },
  ];
}

// --- 解析 / 隐藏列 ---
/**
 * 解析菜单项静态或动态隐藏状态
 * @param {{hidden?: boolean|((ctx: object) => boolean)}} item - 菜单配置，保留其他菜单字段
 * @param {object} ctx - 菜单上下文
 * @returns {boolean} 是否隐藏菜单项
 */
export function isHidden(item, ctx) {
  if (typeof item.hidden === 'function') return !!item.hidden(ctx);

  return !!item.hidden;
}

/**
 * 解析菜单项静态或动态禁用状态
 * @param {{disabled?: boolean|((ctx: object) => boolean)}} item - 菜单配置，保留其他菜单字段
 * @param {object} ctx - 菜单上下文
 * @returns {boolean} 是否禁用菜单项
 */
export function isDisabled(item, ctx) {
  if (typeof item.disabled === 'function') return !!item.disabled(ctx);

  return !!item.disabled;
}

/**
 * 合并插件贡献并递归过滤菜单项，移除隐藏、不可执行及空子菜单
 * @param {(key: string, ...args: Array<*>) => string} t - 翻译函数
 * @param {{
 *   key: string,
 *   label?: import('vue').VNodeChild|((ctx: object) => import('vue').VNodeChild),
 *   divided?: boolean,
 *   disabled?: boolean|((ctx: object) => boolean),
 *   hidden?: boolean|((ctx: object) => boolean),
 *   requiresAction?: boolean,
 *   onClick?: (ctx: object) => void,
 *   children?: Array<object>
 * }} item - 菜单配置，子项递归使用同一配置结构
 * @param {object} ctx - 菜单上下文
 * @param {{
 *   contributions: Map<string, object>,
 *   actions?: Record<string, (ctx: object) => void>
 * }} view - 插件贡献映射及操作接口，贡献项使用 item 相同配置结构
 * @returns {{
 *   key: string,
 *   label: import('vue').VNodeChild|((ctx: object) => import('vue').VNodeChild),
 *   divided: boolean,
 *   disabled: boolean,
 *   onClick: ((ctx: object) => void)|undefined,
 *   children?: Array<object>
 * }|null} 可渲染菜单项，子项递归使用同一结构，不适用时返回 null
 */
export function normalizeItem(t, item, ctx, view) {
  const resolved = { ...view.contributions.get(item.key), ...item };

  if (
    isHidden(resolved, ctx) ||
    (resolved.requiresAction &&
      typeof view.actions?.[resolved.key] !== 'function' &&
      typeof resolved.onClick !== 'function' &&
      !resolved.children?.length)
  )
    return null;

  const children = (resolved.children || [])
    .filter(Boolean)
    .map((child) => normalizeItem(t, child, ctx, view))
    .filter(Boolean);

  if (resolved.children?.length && !children.length) return null;

  return {
    key: resolved.key,
    label: resolved.label || builtinLabel(t, resolved.key),
    divided: !!resolved.divided,
    disabled: isDisabled(resolved, ctx),
    onClick: resolved.onClick,
    ...(children.length ? { children } : {}),
  };
}

/**
 * 收集明确隐藏且具有字段的叶子列，以提供恢复显示操作
 * @param {Array<object>} columns - 列树配置
 * @param {(key: string) => boolean} getColumnVisible - 列可见性查询函数
 * @returns {Array<{
 *   prop: string,
 *   label: string|{
 *     title?: string,
 *     name?: string
 *   }
 * }>} 隐藏列字段与标签，标签保留列配置中的原始值及其他扩展字段
 */
export function listHiddenColumns(columns, getColumnVisible) {
  const hidden = [];

  /**
   * 递归收集当前列树分支的隐藏叶子列
   * @param {Array<object>} list - 当前列配置
   */
  function walk(list) {
    (list || []).forEach((column) => {
      if (column?.children?.length) {
        walk(column.children);

        return;
      }

      const field = column?.prop;

      if (!field || getColumnVisible?.(field) !== false) return;

      hidden.push({ prop: field, label: column.label || field });
    });
  }

  walk(columns);

  return hidden;
}

/**
 * 将恢复隐藏列的菜单项插入隐藏列操作后，或追加到菜单末尾
 * @param {(key: string, ...args: Array<*>) => string} t - 翻译函数
 * @param {Array<object>} items - 原菜单列表
 * @param {{
 *   prop: string,
 *   label: string|{
 *     title?: string,
 *     name?: string
 *   }
 * }[]} hidden - 隐藏列字段与标签，标签保留其他扩展字段
 * @returns {Array<{
 *   key: string,
 *   label: import('vue').VNodeChild|((ctx: object) => import('vue').VNodeChild),
 *   divided?: boolean,
 *   disabled?: boolean|((ctx: object) => boolean),
 *   hidden?: boolean|((ctx: object) => boolean),
 *   requiresAction?: boolean,
 *   onClick?: (ctx: object) => void,
 *   children?: Array<object>
 * }>} 包含恢复列操作的菜单列表，子项递归使用相同结构并保留插件扩展字段
 */
export function withShowColumns(t, items, hidden) {
  if (!hidden.length) return items;

  const shows = hidden.map((column) => ({
    key: `show-column:${column.prop}`,
    label: t('clarity.xtable.contextMenu.showColumn', {
      name: resolveLabelText(column.label),
    }),
  }));

  const entry =
    shows.length === 1
      ? shows[0]
      : {
          key: 'group-show-columns',
          label: builtinLabel(t, 'group-show-columns'),
          children: [
            {
              key: 'show-all-columns',
              label: builtinLabel(t, 'show-all-columns'),
            },
            ...shows.map((item, index) =>
              index === 0 ? { ...item, divided: true } : item,
            ),
          ],
        };

  const hideIndex = items.findIndex((item) => item.key === 'hide-column');

  if (hideIndex !== -1) {
    return items
      .slice(0, hideIndex + 1)
      .concat(entry, items.slice(hideIndex + 1));
  }

  return items.concat(entry);
}

/**
 * 合并默认或自定义菜单与插件贡献，解析当前上下文可用菜单
 * @param {(key: string, ...args: Array<*>) => string} t - 翻译函数
 * @param {boolean|((ctx: object) => Array<object>|null|undefined)|Array<object>} source - 菜单启用配置或生成器
 * @param {object} ctx - 菜单上下文
 * @param {{
 *   host?: {run: (name: string, initial: *, payload?: object) => *},
 *   columns: Array<object>,
 *   getColumnVisible: (key: string) => boolean,
 *   actions: Record<string, (ctx: object) => void>
 * }} view - 插件宿主、列配置与操作能力，列保留业务和插件字段
 * @returns {Array<{
 *   key: string,
 *   label: import('vue').VNodeChild|((ctx: object) => import('vue').VNodeChild),
 *   divided: boolean,
 *   disabled: boolean,
 *   onClick: ((ctx: object) => void)|undefined,
 *   children?: Array<object>
 * }>} 可渲染菜单项，子项递归使用同一结构
 */
export function resolveItems(t, source, ctx, view) {
  const contributed =
    view.host?.run?.('menu.items', [], { context: ctx }) || [];

  const contributions = new Map();

  /**
   * 按标识收集插件贡献的菜单项及子菜单配置
   * @param {Array<object>} items - 插件菜单贡献
   */
  function collect(items) {
    items.filter(Boolean).forEach((item) => {
      contributions.set(item.key, item);
      if (item.children) collect(item.children);
    });
  }

  collect(contributed);

  let raw = source;

  if (source === true) {
    raw = withShowColumns(
      t,
      [...defaultItems(t, view), ...contributed],
      listHiddenColumns(view.columns, view.getColumnVisible),
    );
  } else if (typeof source === 'function') raw = source(ctx) || [];

  return (raw || [])
    .filter(Boolean)
    .map((item) => normalizeItem(t, item, ctx, { ...view, contributions }))
    .filter(Boolean);
}
