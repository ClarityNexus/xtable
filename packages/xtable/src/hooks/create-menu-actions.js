import {
  readClipboard,
  playElementsFlash,
  waitFrames,
  getRowInternalId,
  ensureRowInternalId,
  VIRTUAL_EXPAND_ATTR,
  VIRTUAL_INDEX_ATTR,
  VIRTUAL_COL_KEY_ATTR,
} from '@claritynexus/shared';
import { getRowId } from '../utils/row';
import { resolveColumnKey, resolveRowDataIndex } from '../utils/cell';
import {
  FLASH_ACCENT,
  FLASH_CLEAR,
  FLASH_OK,
  columnCells,
  playColumnEnter,
  playColumnExit,
  playColumnPulse,
  playFreezePulse,
  playInsertedColumn,
  playInsertedRow,
  playRowExit,
  tableRootOf,
} from '../utils/motion';
import { queryAllCached } from '../utils/dom-query-cache';

/**
 * 优先从菜单目标查找表格根节点，否则使用注入的根节点查询能力
 * @param {object} deps - 菜单操作依赖
 * @param {object} ctx - 菜单上下文
 * @returns {Element|null} 表格根节点
 */
function rootOf(deps, ctx) {
  return tableRootOf(ctx) || deps.getTableRoot?.() || null;
}

/**
 * 读取目标列业务字段，缺失时使用列键
 * @param {object} ctx - 菜单上下文
 * @returns {string|undefined} 目标字段或列键
 */
function columnField(ctx) {
  return ctx.column?.prop || ctx.column?.key;
}

/**
 * 从菜单行节点读取展示行索引
 * @param {object} ctx - 菜单上下文
 * @returns {number} 展示行索引，无法解析时为 -1
 */
function rowIndexOf(ctx) {
  const index = resolveRowDataIndex(ctx.rowEl);

  return Number.isNaN(index) ? -1 : index;
}

/**
 * 按注入取值能力或行标识配置读取行键，否则使用内部标识
 * @param {object} deps - 菜单操作依赖
 * @param {object} row - 目标行
 * @returns {string|number} 行标识，未找到时为空字符串
 */
function resolveRowKey(deps, row) {
  if (typeof deps.getRowId === 'function') return deps.getRowId(row);

  if (deps.rowKey != null) return getRowId(row, deps.rowKey);

  return getRowInternalId(row) || (row ? ensureRowInternalId(row) : '') || '';
}

/**
 * 将剪贴板首行首列文本写入目标业务字段，并播放成功提示
 * @param {object} deps - 包含单元格更新能力的操作依赖
 * @param {object} ctx - 目标行、列和单元格上下文
 * @returns {Promise<void>} 更新与提示动画完成的任务
 */
async function pasteCell(deps, ctx) {
  const text = readClipboard();

  if (!text) return;

  if (ctx.column?.prop) {
    const value = text.split(/\r?\n/, 1)[0].split('\t', 1)[0];

    deps.replaceRowValue(ctx.row, ctx.column.prop, value);
  }

  await playElementsFlash(ctx.cell, FLASH_OK);
}

/**
 * 播放清除提示后将目标业务字段置为空字符串
 * @param {object} deps - 包含单元格更新能力的操作依赖
 * @param {object} ctx - 目标单元格上下文
 * @returns {Promise<void>} 清除与提示动画完成的任务
 */
async function clearCell(deps, ctx) {
  if (!ctx.column?.prop) return;

  deps.replaceRowValue(ctx.row, ctx.column.prop, '');

  await playElementsFlash(ctx.cell, FLASH_CLEAR);
}

/**
 * 在目标行之前插入空行，等待渲染后播放新增行动画
 * @param {object} deps - 行插入与标识查询依赖
 * @param {object} ctx - 目标行上下文（锚点为右键 byKey 的 ctx.row）
 * @returns {Promise<void>} 插入与动画完成的任务
 */
async function insertAbove(deps, ctx) {
  const newRow = {};

  deps.insertRow(ctx.row, newRow);

  await playInsertedRow(rootOf(deps, ctx), resolveRowKey(deps, newRow));
}

/**
 * 在目标行之后插入空行，等待渲染后播放新增行动画
 * @param {object} deps - 行插入与标识查询依赖
 * @param {object} ctx - 目标行上下文（锚点为右键 byKey 的 ctx.row）
 * @returns {Promise<void>} 插入与动画完成的任务
 */
async function insertBelow(deps, ctx) {
  const newRow = {};

  deps.insertRowAfter(ctx.row, newRow);

  await playInsertedRow(rootOf(deps, ctx), resolveRowKey(deps, newRow));
}

/**
 * 等待行退出动画后删除目标业务行
 * @param {object} deps - 行删除依赖
 * @param {object} ctx - 目标行与行节点上下文
 * @returns {Promise<void>} 退出动画与删除完成的任务
 */
async function deleteRow(deps, ctx) {
  await playRowExit(ctx.rowEl);
  deps.removeRow(ctx.row);
}

/**
 * 等待列收缩动画后隐藏具有业务字段的目标列
 * @param {object} deps - 列可见性更新依赖
 * @param {object} ctx - 目标列与单元格上下文
 * @returns {Promise<void>} 隐藏操作完成的任务
 */
async function hideColumn(deps, ctx) {
  if (!ctx.column?.prop) return;

  const key = resolveColumnKey(ctx.cell) || ctx.column.prop;

  await playColumnExit(rootOf(deps, ctx), key, 'hide');

  deps.setColumnVisible(ctx.column.prop, false);
}

/**
 * 恢复字段列可见性，等待渲染后播放进入动画
 * @param {object} deps - 列可见性与根节点查询依赖
 * @param {string} field - 待显示字段
 * @returns {Promise<void>} 显示与动画完成的任务
 */
async function showColumn(deps, field) {
  if (!field) return;

  deps.setColumnVisible(field, true);

  await waitFrames(2);
  await playColumnEnter(deps.getTableRoot?.(), field);
}

/**
 * 等待列删除动画后调用注入的列删除能力
 * @param {object} deps - 列删除依赖
 * @param {object} ctx - 目标列上下文
 * @returns {Promise<void>} 动画与删除调用完成的任务
 */
async function deleteColumn(deps, ctx) {
  const field = columnField(ctx);

  if (!field) return;

  const key = resolveColumnKey(ctx.cell) || field;

  await playColumnExit(rootOf(deps, ctx), key, 'delete');

  deps.deleteColumn?.(field);
}

/**
 * 在目标列指定一侧插入新列，并为返回字段播放进入动画
 * @param {object} deps - 列插入依赖
 * @param {object} ctx - 目标列上下文
 * @param {'before'|'after'} side - 插入方向
 * @returns {Promise<void>} 插入与动画完成的任务
 */
async function insertColumnBeside(deps, ctx, side) {
  const field = columnField(ctx);

  if (!field) return;

  const prop = deps.insertColumn?.(field, side);

  if (prop) await playInsertedColumn(rootOf(deps, ctx), prop);
}

/**
 * 自适应目标列宽，等待一帧后强调该列
 * @param {object} deps - 单列自适应依赖
 * @param {object} ctx - 目标列上下文
 * @returns {Promise<void>} 尺寸调整与提示完成的任务
 */
async function autoSizeColumn(deps, ctx) {
  const field = columnField(ctx);

  deps.autoSizeColumn?.(field);

  await waitFrames(1);
  await playColumnPulse(rootOf(deps, ctx), resolveColumnKey(ctx.cell) || field);
}

/**
 * 自适应全部列宽，等待一帧后强调所有已渲染表头
 * @param {object} deps - 全列自适应依赖
 * @param {object} ctx - 菜单上下文
 * @returns {Promise<void>} 尺寸调整与提示完成的任务
 */
async function autoSizeAll(deps, ctx) {
  deps.autoSizeAllColumns?.();

  await waitFrames(1);

  const root = rootOf(deps, ctx);

  const headers = root
    ? queryAllCached(root, `th[${VIRTUAL_COL_KEY_ATTR}]`)
    : [];

  await playElementsFlash(headers, FLASH_ACCENT);
}

/**
 * 将列宽适配表格宽度，并在下一帧强调已渲染表头
 * @param {object} deps - 列宽适配依赖
 * @param {object} ctx - 菜单上下文
 * @returns {Promise<void>} 宽度适配与提示完成的任务
 */
async function fitWidth(deps, ctx) {
  deps.sizeColumnsToFit?.();

  await waitFrames(1);

  const root = rootOf(deps, ctx);

  const headers = root
    ? queryAllCached(root, `th[${VIRTUAL_COL_KEY_ATTR}]`)
    : [];

  await playElementsFlash(headers, FLASH_ACCENT);
}

/**
 * 冻结到目标列，等待视图更新后强调冻结列
 * @param {object} deps - 列冻结与冻结标识查询依赖
 * @param {object} ctx - 目标列上下文
 * @returns {Promise<void>} 冻结与提示完成的任务
 */
async function freezeColumn(deps, ctx) {
  const field = columnField(ctx);

  deps.freezeColumns?.(field);

  await waitFrames(2);

  const root = rootOf(deps, ctx);

  const keys = deps.listFrozenColumnKeys?.() || [
    resolveColumnKey(ctx.cell) || field,
  ];

  await playFreezePulse(root, keys);
}

/**
 * 保存冻结列范围，取消冻结后强调原冻结区域
 * @param {object} deps - 取消列冻结与标识查询依赖
 * @param {object} ctx - 菜单上下文
 * @returns {Promise<void>} 取消冻结与提示完成的任务
 */
async function unfreezeColumns(deps, ctx) {
  const root = rootOf(deps, ctx);

  const keys = deps.listFrozenColumnKeys?.() || [];

  deps.unfreezeColumns?.();

  await waitFrames(1);
  await playElementsFlash(
    keys.flatMap((key) => columnCells(root, key)),
    FLASH_ACCENT,
  );
}

/**
 * 冻结到目标展示行，等待渲染后强调该索引及之前的行
 * @param {object} deps - 行冻结依赖
 * @param {object} ctx - 目标行节点上下文
 * @returns {Promise<void>} 冻结与提示完成的任务
 */
async function freezeRows(deps, ctx) {
  const index = rowIndexOf(ctx);

  if (index < 0) return;

  deps.freezeRows?.(index);

  await waitFrames(2);

  const root = rootOf(deps, ctx);

  const rows = root
    ? queryAllCached(
        root,
        `tr.clarity-xtable--row[${VIRTUAL_INDEX_ATTR}]:not([${VIRTUAL_EXPAND_ATTR}])`,
      ).filter((row) => {
        const rowIndex = resolveRowDataIndex(row);

        return !Number.isNaN(rowIndex) && rowIndex <= index;
      })
    : [];

  await playElementsFlash(
    rows.flatMap((row) => [...row.children]),
    FLASH_ACCENT,
  );
}

/**
 * 取消行冻结后只强调原先处于冻结态的行
 * @param {object} deps - 取消行冻结依赖
 * @param {object} ctx - 菜单上下文
 * @returns {Promise<void>} 取消冻结与提示完成的任务
 */
async function unfreezeRows(deps, ctx) {
  const root = rootOf(deps, ctx);

  const rows = root
    ? queryAllCached(root, 'tr.clarity-xtable--row-frozen')
    : [];

  deps.unfreezeRows?.();

  await waitFrames(1);
  await playElementsFlash(
    rows.flatMap((row) => [...row.children]),
    FLASH_ACCENT,
  );
}

/**
 * 将表格操作依赖绑定为内置菜单动作映射
 * @param {object} deps - 表格数据、列配置、冻结及根节点操作能力
 * @returns {{
 *   paste: (ctx: object) => void|Promise<void>,
 *   clear: (ctx: object) => void|Promise<void>,
 *   'insert-row-above': (ctx: object) => void|Promise<void>,
 *   'insert-row-below': (ctx: object) => void|Promise<void>,
 *   'delete-row': (ctx: object) => void|Promise<void>,
 *   'hide-column': (ctx: object) => void|Promise<void>,
 *   'show-column': (ctx: object) => void|Promise<void>,
 *   'auto-size-column': (ctx: object) => void|Promise<void>,
 *   'auto-size-all': (ctx: object) => void|Promise<void>,
 *   'fit-width': (ctx: object) => void|Promise<void>,
 *   'freeze-column': (ctx: object) => void|Promise<void>,
 *   'unfreeze-columns': (ctx: object) => void|Promise<void>,
 *   'freeze-rows': (ctx: object) => void|Promise<void>,
 *   'unfreeze-rows': (ctx: object) => void|Promise<void>,
 *   'insert-column-left': (ctx: object) => void|Promise<void>,
 *   'insert-column-right': (ctx: object) => void|Promise<void>,
 *   'delete-column': (ctx: object) => void|Promise<void>
 * }} 菜单标识到异步动作函数的映射
 */
export function createMenuActions(deps) {
  return {
    /**
     * 将剪贴板文本粘贴到菜单目标单元格
     * @param {object} ctx - 目标单元格上下文
     * @returns {Promise<void>} 粘贴与提示完成的任务
     */
    paste: (ctx) => pasteCell(deps, ctx),
    /**
     * 清空菜单目标单元格并播放提示
     * @param {object} ctx - 目标单元格上下文
     * @returns {Promise<void>} 清除与提示完成的任务
     */
    clear: (ctx) => clearCell(deps, ctx),
    /**
     * 在菜单目标行上方插入空行
     * @param {object} ctx - 目标行上下文
     * @returns {Promise<void>} 插入与动画完成的任务
     */
    'insert-row-above': (ctx) => insertAbove(deps, ctx),
    /**
     * 在菜单目标行下方插入空行
     * @param {object} ctx - 目标行上下文
     * @returns {Promise<void>} 插入与动画完成的任务
     */
    'insert-row-below': (ctx) => insertBelow(deps, ctx),
    /**
     * 播放退出动画后删除菜单目标行
     * @param {object} ctx - 目标行上下文
     * @returns {Promise<void>} 删除与动画完成的任务
     */
    'delete-row': (ctx) => deleteRow(deps, ctx),
    /**
     * 播放收缩动画后隐藏菜单目标列
     * @param {object} ctx - 目标列上下文
     * @returns {Promise<void>} 隐藏与动画完成的任务
     */
    'hide-column': (ctx) => hideColumn(deps, ctx),
    /**
     * 显示指定字段列并播放进入动画
     * @param {string} field - 待显示列字段
     * @returns {Promise<void>} 显示与动画完成的任务
     */
    'show-column': (field) => showColumn(deps, field),
    /**
     * 自适应菜单目标列宽并强调该列
     * @param {object} ctx - 目标列上下文
     * @returns {Promise<void>} 调整与提示完成的任务
     */
    'auto-size-column': (ctx) => autoSizeColumn(deps, ctx),
    /**
     * 自适应全部列宽并强调表头
     * @param {object} ctx - 菜单上下文
     * @returns {Promise<void>} 调整与提示完成的任务
     */
    'auto-size-all': (ctx) => autoSizeAll(deps, ctx),
    /**
     * 将列宽适配表格宽度并强调表头
     * @param {object} ctx - 菜单上下文
     * @returns {Promise<void>} 适配与提示完成的任务
     */
    'fit-width': (ctx) => fitWidth(deps, ctx),
    /**
     * 冻结到菜单目标列并强调冻结区域
     * @param {object} ctx - 目标列上下文
     * @returns {Promise<void>} 冻结与提示完成的任务
     */
    'freeze-column': (ctx) => freezeColumn(deps, ctx),
    /**
     * 取消列冻结并强调原冻结区域
     * @param {object} ctx - 菜单上下文
     * @returns {Promise<void>} 取消冻结与提示完成的任务
     */
    'unfreeze-columns': (ctx) => unfreezeColumns(deps, ctx),
    /**
     * 冻结到菜单目标行并强调冻结区域
     * @param {object} ctx - 目标行上下文
     * @returns {Promise<void>} 冻结与提示完成的任务
     */
    'freeze-rows': (ctx) => freezeRows(deps, ctx),
    /**
     * 取消行冻结并播放行提示动画
     * @param {object} ctx - 菜单上下文
     * @returns {Promise<void>} 取消冻结与提示完成的任务
     */
    'unfreeze-rows': (ctx) => unfreezeRows(deps, ctx),
    /**
     * 在菜单目标列左侧插入新列
     * @param {object} ctx - 目标列上下文
     * @returns {Promise<void>} 插入与动画完成的任务
     */
    'insert-column-left': (ctx) => insertColumnBeside(deps, ctx, 'before'),
    /**
     * 在菜单目标列右侧插入新列
     * @param {object} ctx - 目标列上下文
     * @returns {Promise<void>} 插入与动画完成的任务
     */
    'insert-column-right': (ctx) => insertColumnBeside(deps, ctx, 'after'),
    /**
     * 播放退出动画后删除菜单目标列
     * @param {object} ctx - 目标列上下文
     * @returns {Promise<void>} 删除与动画完成的任务
     */
    'delete-column': (ctx) => deleteColumn(deps, ctx),
  };
}

/**
 * 合并内置、既有及插件菜单动作，并原地更新目标映射
 * @param {object} target - 既有菜单动作映射，优先覆盖内置动作
 * @param {object} deps - 表格操作及插件宿主依赖
 * @returns {object} 原地更新后的目标动作映射，插件可增加或覆盖动作
 */
export function bindMenuActions(target, deps) {
  const actions = { ...createMenuActions(deps), ...target };

  return Object.assign(
    target,
    deps.host?.run?.('menu.actions', actions) || actions,
  );
}
