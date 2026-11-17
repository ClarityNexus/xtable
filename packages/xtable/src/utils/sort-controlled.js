/**
 * 按字段与方向生成受控排序签名
 * @param {Array<{
 *   column: object,
 *   prop: string,
 *   order: string
 * }>} entries - 受控排序条目，列保留业务和插件扩展字段
 * @returns {string} 排序状态签名
 */
export function controlledSignature(entries) {
  return entries.map((entry) => `${entry.prop}\0${entry.order}`).join('\n');
}

/**
 * 从列排序器函数或对象的 compare 字段读取比较能力
 * @param {{sorter?: boolean|string|((a: unknown, b: unknown, order: string) => number)|{compare?: (a: unknown, b: unknown, order: string) => number}}|null|undefined} column - 列比较器配置，比较参数是排序取值后的值，其他列字段不参与读取
 * @returns {((a: unknown, b: unknown, order: string) => number)|null} 同步比较函数，未配置时为 null
 */
export function compareOf(column) {
  const sorter = column?.sorter;

  if (typeof sorter === 'function') return sorter;

  if (
    sorter !== null &&
    typeof sorter === 'object' &&
    typeof sorter.compare === 'function'
  )
    return sorter.compare;

  return null;
}

/**
 * 将受控条目转为多列排序状态，按条目顺序赋予递减优先级
 * @param {Array<{
 *   column: object,
 *   prop: string,
 *   order: string
 * }>} entries - 受控排序条目，列保留业务和插件扩展字段
 * @returns {Array<{
 *   prop: string,
 *   order: string,
 *   importance: number,
 *   compare: ((a: unknown, b: unknown, order: string) => number)|null,
 *   sortMethod: ((a: unknown, b: unknown, order: string) => number)|undefined,
 *   sortBy: string|Array<string>|((row: unknown) => unknown)|undefined
 * }>} 包含比较器与排序字段配置的多列状态
 */
export function toMultiSortState(entries) {
  const total = entries.length;

  return entries.map((entry, index) => ({
    prop: entry.prop,
    order: entry.order,
    importance: total - index,
    compare: compareOf(entry.column),
    sortMethod: entry.column?.sortMethod,
    sortBy: entry.column?.sortBy,
  }));
}

/**
 * 仅在受控签名变化时同步单列或多列排序，并按需重算管线
 * @param {Array<{
 *   column: object,
 *   prop: string,
 *   order: string
 * }>} entries - 受控排序条目，列保留业务和插件扩展字段
 * @param {{
 *   internal: {controlledKey: string},
 *   multiSortState: import('vue').Ref<Array<{
 *     prop: string,
 *     order: string,
 *     importance: number,
 *     compare: ((a: unknown, b: unknown, order: string) => number)|null,
 *     sortMethod: ((a: unknown, b: unknown, order: string) => number)|undefined,
 *     sortBy: string|Array<string>|((row: unknown) => unknown)|undefined
 *   }>>,
 *   singleSortState: import('vue').Ref<{
 *     prop: string,
 *     order: string|null
 *   }>,
 *   commitSingleSort: (prop: string, order: string|null) => void,
 *   runPipeline: (emitEvent?: boolean) => Promise<void>|undefined,
 *   onSortChange: (params: {
 *     column: object,
 *     prop: string,
 *     order: string|null
 *   }) => void
 * }} ctx - 排序状态、签名缓存与管线提交能力，internal 保留其他管线控制字段
 * @param {boolean} [force] - 是否因模式或列配置变化强制刷新排序绑定
 */
export function applyControlledSort(entries, ctx, force = false) {
  const signature = controlledSignature(entries);

  if (signature === ctx.internal.controlledKey && (!force || !entries.length)) {
    if (force) ctx.runPipeline(false);

    return;
  }

  ctx.internal.controlledKey = signature;

  if (entries.length > 1) {
    ctx.multiSortState.value = toMultiSortState(entries);
    ctx.commitSingleSort('', null);
    ctx.runPipeline(false);

    return;
  }

  if (!entries.length) {
    ctx.multiSortState.value = [];
    ctx.commitSingleSort('', null);
    ctx.runPipeline(false);

    return;
  }

  const active = entries[0];

  if (
    !force &&
    ctx.multiSortState.value.length === 0 &&
    ctx.singleSortState.value.prop === active.prop &&
    ctx.singleSortState.value.order === active.order
  ) {
    return;
  }

  ctx.multiSortState.value = [];
  ctx.onSortChange({
    column: active.column,
    prop: active.prop,
    order: active.order,
  });
}

/**
 * 将有效方向解析为带列上下文的受控条目并追加到列表
 * @param {Array<{
 *   column: object,
 *   prop: string,
 *   order: string
 * }>} entries - 输出条目列表，列保留业务和插件扩展字段
 * @param {string} key - 字段或列键
 * @param {string} order - 排序方向
 * @param {(field: string) => (object|undefined)} getColumnByField - 列读取函数
 */
export function pushControlledOrder(entries, key, order, getColumnByField) {
  if (!order) return;

  const column = getColumnByField?.(key) || { prop: key, sortable: true };

  entries.push({ column, prop: column.prop || key, order });
}

/**
 * 按对象键顺序将表格受控方向记录解析为排序条目
 * @param {Record<string, 'ascending'|'descending'|null>|null} orders - 字段到排序方向的记录
 * @param {(field: string) => (object|undefined)} getColumnByField - 列读取函数
 * @returns {Array<{
 *   column: object,
 *   prop: string,
 *   order: string
 * }>} 有效受控排序条目，列保留业务和插件扩展字段
 */
export function readSortOrders(orders, getColumnByField) {
  if (!orders) return [];

  const entries = [];

  const keys = Object.keys(orders);

  for (let index = 0; index < keys.length; index += 1) {
    pushControlledOrder(
      entries,
      keys[index],
      orders[keys[index]],
      getColumnByField,
    );
  }

  return entries;
}

/**
 * 深度收集列配置中的受控排序方向，生成字段与方向签名
 * @param {Array<object>} columns - 列树
 * @returns {string} 列级受控排序签名
 */
export function controlledColumnSortKey(columns) {
  const parts = [];

  /**
   * 遍历当前层级与子列，收集带字段的受控方向
   * @param {Array<object>} cols - 当前层级列列表
   */
  function walk(cols) {
    if (!cols?.length) return;

    for (let index = 0; index < cols.length; index += 1) {
      const col = cols[index];

      if (col.sortOrder !== undefined && col.prop) {
        parts.push(`${col.prop}\0${col.sortOrder || ''}`);
      }

      if (col.children?.length) walk(col.children);
    }
  }

  walk(columns);

  return parts.join('\n');
}

/**
 * 受控 sortOrders 的 watch 签名：方向 + 活跃列比较器指纹
 * 列替换 sorter/sortBy/sortMethod 时即使方向不变也触发重绑
 * @param {Record<string, 'ascending'|'descending'|null>|null|undefined} orders - 受控多列排序方向映射
 * @param {(field: string) => (object|undefined)} getColumnByField - 按字段读取列配置
 * @returns {string} 方向与比较器指纹组成的 watch 签名
 */
export function controlledOrdersWatchKey(orders, getColumnByField) {
  if (!orders) return '';

  const keys = Object.keys(orders);

  let out = '';

  for (let i = 0; i < keys.length; i += 1) {
    const field = keys[i];

    out += `${field}=${orders[field]}\n`;

    const column = getColumnByField?.(field);

    const compare = compareOf(column);

    out += `cmp:${field}=${compare ? compare.toString() : ''}\n`;

    if (column?.sortMethod) {
      out += `sm:${field}=${column.sortMethod.toString()}\n`;
    }

    if (column?.sortBy != null) {
      out += `sb:${field}=${String(column.sortBy)}\n`;
    }
  }

  return out;
}

/**
 * 将列级排序签名解析为当前仍存在且方向有效的条目
 * @param {string} key - 列级受控排序签名
 * @param {(field: string) => (object|undefined)} getColumnByField - 列读取函数
 * @returns {Array<{
 *   column: object,
 *   prop: string,
 *   order: string
 * }>} 有效列级受控排序条目，列保留业务和插件扩展字段
 */
export function readColumnOrders(key, getColumnByField) {
  if (!key) return [];

  const entries = [];

  const parts = key.split('\n');

  for (let index = 0; index < parts.length; index += 1) {
    const [prop, order] = parts[index].split('\0');

    const column = getColumnByField?.(prop);

    if (order && column) entries.push({ column, prop, order });
  }

  return entries;
}
