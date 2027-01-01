/**
 * 从类型、运行时 props 与事件注释生成 API 参考页。
 * 指南页只描述用法，完整条目以这些参考页为准。
 */

const RELATED_GUIDES = {
  height: ['/docs/grid-size', '表格尺寸'],
  maxHeight: ['/docs/grid-size', '表格尺寸'],
  minHeight: ['/docs/grid-size', '表格尺寸'],
  flexHeight: ['/docs/grid-size', '表格尺寸'],
  theme: ['/docs/theme', '主题与外观'],
  bordered: ['/docs/theme', '主题与外观'],
  stripe: ['/docs/theme', '主题与外观'],
  size: ['/docs/theme', '主题与外观'],
  data: ['/docs/data-binding', '绑定数据'],
  columns: ['/docs/column-headers', '列标题'],
  rowKey: ['/docs/row-identity', '行标识'],
  pager: ['/docs/row-pagination', '分页'],
  remote: ['/docs/server-remote', '远程分页'],
  virtualized: ['/docs/row-virtualization', '行虚拟化'],
  virtualScrollY: ['/docs/row-virtualization', '行虚拟化'],
  virtualScrollX: ['/docs/column-virtualization', '列虚拟化'],
  rowSelection: ['/docs/row-selection', '行选择'],
  checkedRowKeys: ['/docs/data-controlled', '受控状态'],
  sortOrders: ['/docs/data-controlled', '受控状态'],
  filterOptionValues: ['/docs/data-controlled', '受控状态'],
  expandRowKeys: ['/docs/data-controlled', '受控状态'],
  editable: ['/docs/cell-editor', '单元格编辑'],
  loading: ['/docs/layout-slots', '插槽与布局'],
  emptyText: ['/docs/layout-slots', '插槽与布局'],
  infiniteScroll: ['/docs/row-infinite', '触底加载'],
  setColumnVisible: ['/docs/column-hiding', '列隐藏'],
  insertColumn: ['/docs/column-adding', '添加和删除列'],
  insertRow: ['/docs/row-adding', '添加和删除行'],
  removeRow: ['/docs/row-adding', '添加和删除行'],
  freezeColumns: ['/docs/column-freezing', '列冻结'],
  freezeRows: ['/docs/row-freezing', '行冻结'],
  undo: ['/docs/data-undo', '撤销重做'],
  validate: ['/docs/cell-validator', '单元格校验'],
};

const COLUMN_SUPPLEMENTS = [
  {
    name: 'titleAlign',
    type: "'left' | 'center' | 'right'",
    description: '表头对齐，优先于 headerAlign',
  },
  {
    name: 'sorter',
    type: "boolean | 'default' | Function | object",
    description: '排序器；未配置时回退到 sortable',
  },
  {
    name: 'filterOptions',
    type: 'Array<{ label, value }>',
    description: '筛选选项，运行时常用字段；也可使用 filters',
  },
  {
    name: 'filterMode',
    type: "'and' | 'or'",
    description: '同一列多个筛选值的组合方式，默认 or',
  },
  {
    name: 'index',
    type: 'number | (index: number) => number',
    description: '序号列取值，参数为零基索引',
  },
  {
    name: 'render',
    type: '({ row, column, $index }) => VNodeChild',
    description: '单元格渲染；作用域含 row、column、$index',
  },
  {
    name: 'component',
    type: 'string | object | Function',
    description: '编辑组件，使用 modelValue / update:modelValue',
  },
  {
    name: 'options',
    type: 'Array<object> | Function',
    description: '编辑器选项数据',
  },
  {
    name: 'optionLabel',
    type: 'string',
    description: '选项显示标签字段',
  },
  {
    name: "'v-if'",
    type: 'boolean | Function',
    description: '是否显示列；类型声明中的别名为 vIf',
  },
  {
    name: 'cellProps',
    type: 'object | (row, column, rowIndex, columnIndex) => object',
    description: '单元格元素属性，与表格级 cellProps 合并，列级优先',
  },
  {
    name: 'rowSpan',
    type: 'number',
    description: '列级纵向合并跨度',
  },
  {
    name: 'colSpan',
    type: 'number',
    description: '列级横向合并跨度',
  },
];

const METHOD_SUPPLEMENTS = [
  {
    name: 'getSelectionRows',
    type: '() => R[]',
    description: '返回当前已选行浅拷贝',
  },
  {
    name: 'getHalfSelectionRows',
    type: '() => R[]',
    description: '返回当前半选行浅拷贝',
  },
  {
    name: 'toggleRowExpansion',
    type: '(row: R, expanded?: boolean) => void',
    description: '设置或切换行展开',
  },
  {
    name: 'setScrollTop',
    type: '(top?: number) => void',
    description: '设置表体纵向滚动位置',
  },
  {
    name: 'setScrollLeft',
    type: '(left?: number) => void',
    description: '设置表体横向滚动位置',
  },
  {
    name: 'columns',
    type: 'ComputedRef<TableColumn[]>',
    description: '当前可见叶子列，包含功能列',
  },
  {
    name: 'doLayout',
    type: '() => void',
    description: '重新测量并同步布局，不导入外部嵌套 columns 修改',
  },
];

/**
 * 判断当前位置是否仍在字符串或注释中，供括号匹配使用
 * @param {string} source 源文本
 * @param {number} index 当前下标
 * @returns {{ skip: number } | null} 需要跳过的区间
 */
function skipLiteral(source, index) {
  const char = source[index];

  const next = source[index + 1];

  if (char === '/' && next === '/') {
    const end = source.indexOf('\n', index);

    return { skip: end < 0 ? source.length : end };
  }

  if (char === '/' && next === '*') {
    const end = source.indexOf('*/', index + 2);

    return { skip: end < 0 ? source.length : end + 2 };
  }

  if (char === '"' || char === "'" || char === '`') {
    let cursor = index + 1;

    while (cursor < source.length && source[cursor] !== char) {
      cursor += source[cursor] === '\\' ? 2 : 1;
    }

    return { skip: Math.min(source.length, cursor + 1) };
  }

  return null;
}

/**
 * 从指定 `{` 起截取配对花括号内容
 * @param {string} source 源文本
 * @param {number} openIndex `{` 下标
 * @returns {string} 花括号内部文本
 */
function readBalanced(source, openIndex) {
  let depth = 0;

  for (let index = openIndex; index < source.length; index += 1) {
    const literal = skipLiteral(source, index);

    if (literal) {
      index = literal.skip - 1;
    } else {
      if (source[index] === '{') depth += 1;

      if (source[index] === '}') {
        depth -= 1;

        if (depth === 0) return source.slice(openIndex + 1, index);
      }
    }
  }

  return '';
}

/**
 * 取出声明后方的对象体
 * @param {string} source 源文本
 * @param {string} marker 声明起始文本
 * @returns {string} 对象体
 */
export function extractBlock(source, marker) {
  const start = source.indexOf(marker);

  if (start < 0) return '';

  const open = source.indexOf('{', start);

  if (open < 0) return '';

  return readBalanced(source, open);
}

/**
 * 读取成员前方紧邻的 JSDoc 说明
 * @param {string} body 对象体
 * @param {number} index 成员起点
 * @returns {string} 说明文本
 */
function readDoc(body, index) {
  const before = body.slice(0, index).replace(/\s+$/, '');

  if (!before.endsWith('*/')) return '';

  const open = before.lastIndexOf('/**');

  if (open < 0) return '';

  return before
    .slice(open + 3, -2)
    .split('\n')
    .map((line) => line.replace(/^\s*\*\s?/, '').trim())
    .filter((line) => {
      if (!line) return false;

      if (line.startsWith('@deprecated')) return true;

      return !line.startsWith('@');
    })
    .map((line) => line.replace(/^@deprecated\s*/, '已弃用。'))
    .join(' ');
}

/**
 * 跳过空白、注释，停在下一个成员或文本末尾
 * @param {string} body 对象体
 * @param {number} index 起点
 * @returns {number} 下一个有效下标
 */
function skipTrivia(body, index) {
  let cursor = index;

  while (cursor < body.length) {
    while (cursor < body.length && /\s/.test(body[cursor])) cursor += 1;

    if (body.startsWith('/**', cursor) || body.startsWith('/*', cursor)) {
      const end = body.indexOf('*/', cursor + 2);

      cursor = end < 0 ? body.length : end + 2;
    } else if (body.startsWith('//', cursor)) {
      const end = body.indexOf('\n', cursor);

      cursor = end < 0 ? body.length : end + 1;
    } else {
      break;
    }
  }

  return cursor;
}

/**
 * 读取带引号或不带引号的成员名
 * @param {string} body 对象体
 * @param {number} index 名称起点
 * @returns {{ name: string, end: number } | null} 名称与结束下标
 */
function readMemberName(body, index) {
  const quote = body[index];

  if (quote === '"' || quote === "'") {
    const end = body.indexOf(quote, index + 1);

    return end < 0 ? null : { name: body.slice(index + 1, end), end: end + 1 };
  }

  if (!/[A-Za-z_]/.test(body[index] || '')) return null;

  let cursor = index + 1;

  while (cursor < body.length && /\w/.test(body[cursor])) cursor += 1;

  return { name: body.slice(index, cursor), end: cursor };
}

/**
 * 读取成员名、可选标记以及方法或属性分隔符
 * @param {string} body 对象体
 * @param {number} index 成员起点
 * @returns {{ name: string, optional: boolean, method: boolean, end: number } | null} 成员头
 */
function readMemberHead(body, index) {
  let cursor = index;

  if (
    body.startsWith('readonly', cursor) &&
    /\s/.test(body[cursor + 8] || '')
  ) {
    cursor += 8;

    while (cursor < body.length && /\s/.test(body[cursor])) cursor += 1;
  }

  const named = readMemberName(body, cursor);

  if (!named) return null;

  cursor = named.end;

  const optional = body[cursor] === '?';

  if (optional) cursor += 1;

  while (cursor < body.length && /\s/.test(body[cursor])) cursor += 1;

  if (body[cursor] !== '(' && body[cursor] !== ':') return null;

  return {
    name: named.name,
    optional,
    method: body[cursor] === '(',
    end: cursor + 1,
  };
}

/**
 * 按当前字符更新括号深度
 * @param {string} char 当前字符
 * @param {{ paren: number, brace: number, bracket: number, angle: number }} depth 深度
 */
function bumpDepth(char, depth) {
  const open = { '(': 'paren', '{': 'brace', '[': 'bracket', '<': 'angle' };

  const close = { ')': 'paren', '}': 'brace', ']': 'bracket', '>': 'angle' };

  if (open[char]) depth[open[char]] += 1;

  if (close[char]) depth[close[char]] = Math.max(0, depth[close[char]] - 1);
}

/**
 * 判断当前深度是否回到顶层
 * @param {{ paren: number, brace: number, bracket: number, angle: number }} depth 深度
 * @returns {boolean} 是否顶层
 */
function isTopLevel(depth) {
  return (
    depth.paren === 0 &&
    depth.brace === 0 &&
    depth.bracket === 0 &&
    depth.angle === 0
  );
}

/**
 * 从成员声明扫到顶层分号
 * @param {string} body 对象体
 * @param {number} start 声明结束后的下标
 * @param {boolean} method 是否为方法
 * @returns {number} 分号下标，找不到时为文本长度
 */
function scanMemberEnd(body, start, method) {
  let cursor = start;

  const depth = {
    paren: method ? 1 : 0,
    brace: 0,
    bracket: 0,
    angle: 0,
  };

  while (cursor < body.length) {
    const literal = skipLiteral(body, cursor);

    if (literal) {
      cursor = literal.skip;
    } else {
      bumpDepth(body[cursor], depth);

      if (body[cursor] === ';' && isTopLevel(depth)) return cursor;

      cursor += 1;
    }
  }

  return body.length;
}

/**
 * 从成员原文中取出类型文本
 * @param {string} raw 成员原文
 * @param {{ name: string, optional: boolean, method: boolean }} head 成员头
 * @returns {string} 类型文本
 */
function memberType(raw, head) {
  let text = raw.replace(/\s+/g, ' ').trim();

  if (text.startsWith('readonly ')) text = text.slice(9).trim();

  const quoted = text[0] === '"' || text[0] === "'";

  text = quoted
    ? text.slice(text.indexOf(text[0], 1) + 1)
    : text.slice(head.name.length);

  if (head.optional && text.startsWith('?')) text = text.slice(1);

  text = text.trim();

  if (!head.method && text.startsWith(':')) text = text.slice(1);

  return text.trim();
}

/**
 * 解析类型对象或接口中的成员
 * @param {string} body 对象体
 * @returns {{ name: string, type: string, description: string, optional: boolean }[]} 成员列表
 */
export function parseMembers(body) {
  const members = [];

  let index = 0;

  while (index < body.length) {
    index = skipTrivia(body, index);

    if (index >= body.length) break;

    const head = readMemberHead(body, index);

    if (!head) {
      index += 1;
    } else {
      const end = scanMemberEnd(body, head.end, head.method);

      const raw = body.slice(index, end);

      members.push({
        name: head.name,
        type: memberType(raw, head),
        description: readDoc(body, index),
        optional: head.optional,
      });

      index = end + 1;
    }
  }

  return members;
}

/**
 * 从 props 对象体读取 default 字段
 * @param {string} body 单个 prop 的对象体
 * @returns {string | undefined} 默认值原文
 */
function readDefaultValue(body) {
  const key = body.indexOf('default:');

  if (key < 0) return undefined;

  let cursor = key + 'default:'.length;

  while (cursor < body.length && /\s/.test(body[cursor])) cursor += 1;

  const start = cursor;

  const depth = { paren: 0, brace: 0, bracket: 0, angle: 0 };

  while (cursor < body.length) {
    const literal = skipLiteral(body, cursor);

    if (literal) {
      cursor = literal.skip;
    } else {
      bumpDepth(body[cursor], depth);

      if (body[cursor] === ',' && isTopLevel(depth)) break;

      cursor += 1;
    }
  }

  return body.slice(start, cursor).trim() || undefined;
}

/**
 * 从运行时 props 定义读取默认值
 * @param {string} source interface.js 原文
 * @returns {Record<string, string>} 字段到默认值文本
 */
export function parseRuntimeDefaults(source) {
  const defaults = {};

  const pattern = /^ {2}([A-Za-z_]\w*):\s*\{/gm;

  for (const match of source.matchAll(pattern)) {
    const open = match.index + match[0].length - 1;

    const value = readDefaultValue(readBalanced(source, open));

    if (value) defaults[match[1]] = value;
  }

  return defaults;
}

/**
 * 解析事件名与 JSDoc 说明
 * @param {string} source emits.js 原文
 * @returns {{ name: string, description: string }[]} 事件列表
 */
export function parseEvents(source) {
  const events = [];

  const pattern = /\/\*\*((?:[^*]|\*(?!\/))*)\*\/\s*'([^']+)'/g;

  for (const match of source.matchAll(pattern)) {
    const description = [];

    for (const line of match[1].split('\n')) {
      const text = line.replace(/^\s*\*\s?/, '').trim();

      if (text.startsWith('@')) break;

      if (text) description.push(text);
    }

    events.push({ name: match[2], description: description.join(' ') });
  }

  return events;
}

/**
 * 从 TableEvents 别名文本中取出被引用的事件名
 * @param {string} type 类型文本
 * @returns {string} 事件名，不是别名时为空
 */
function readEventAlias(type) {
  if (!type.startsWith('TableEvents')) return '';

  let rest = type.slice('TableEvents'.length);

  if (rest.startsWith('<')) {
    const close = rest.indexOf('>');

    if (close < 0) return '';

    rest = rest.slice(close + 1);
  }

  if (!rest.startsWith("['") || !rest.endsWith("']")) return '';

  return rest.slice(2, -2);
}

/**
 * 把 TableEvents 别名还原成实际函数签名
 * @param {string} name 事件名
 * @param {Record<string, string>} types 原始签名表
 * @param {Set<string>} [seen] 已访问别名
 * @returns {string} 签名文本
 */
function resolveEventType(name, types, seen = new Set()) {
  const type = types[name] || '';

  const alias = readEventAlias(type);

  if (!alias || seen.has(name)) return type;

  seen.add(name);

  return resolveEventType(alias, types, seen) || type;
}

/**
 * 读取 TableEvents 载荷签名，并展开同名别名
 * @param {string} source xtable types.ts 原文
 * @returns {Record<string, string>} 事件名到签名
 */
export function parseEventSignatures(source) {
  const members = parseMembers(extractBlock(source, 'export type TableEvents'));

  const types = Object.fromEntries(
    members.map((item) => [item.name, item.type]),
  );

  return Object.fromEntries(
    members.map((item) => [item.name, resolveEventType(item.name, types)]),
  );
}

/**
 * 解析插槽声明
 * @param {string} source xtable types.ts 原文
 * @returns {{ name: string, type: string, description: string }[]} 插槽列表
 */
export function parseSlots(source) {
  const body = extractBlock(source, 'export type TableSlots');

  return parseMembers(body).map((item) => ({
    name: item.name,
    type: item.type,
    description:
      {
        header: '顶部区域',
        footer: '表格容器内底部区域',
        loading: '自定义加载内容，也用于触底加载',
        empty: '自定义空状态',
        append: '数据行之后、底部汇总之前的 tbody 内容',
        pagination: '接管分页内容',
      }[item.name] || '表格插槽',
  }));
}

/**
 * 把默认值文本格式化成文档用词
 * @param {string | undefined} value 默认值原文
 * @returns {string} 展示文本
 */
function formatDefault(value) {
  if (value == null) return '未设置';

  if (value === 'undefined') return '未设置';

  return `\`${value}\``;
}

/**
 * 生成单个 API 条目 Markdown
 * @param {{ name: string, type?: string, description?: string, defaultValue?: string, kind: string }} item 条目
 * @returns {string} Markdown
 */
function renderEntry(item) {
  const related = RELATED_GUIDES[item.name];

  const lines = [
    `## ${item.name}`,
    '',
    item.type ? `\`${item.name} : ${item.type}\`` : '',
    '',
    item.description || '见类型声明。',
    '',
  ];

  if (item.kind === 'option' || item.kind === 'column') {
    lines.push(`默认值: ${formatDefault(item.defaultValue)}`, '');
  }

  if (related) {
    lines.push(`阅读指南: [${related[1]}](${related[0]})`, '');
  }

  return lines
    .filter((line, index, all) => line !== '' || all[index - 1] !== '')
    .join('\n');
}

/**
 * 生成一组 API 参考页正文
 * @param {string} title 页面标题
 * @param {string} intro 导语
 * @param {object[]} items 条目
 * @param {string} kind 条目类别
 * @returns {string} Markdown
 */
function renderPage(title, intro, items, kind) {
  return [
    `# ${title}`,
    '',
    intro,
    '',
    ...items.map((item) =>
      renderEntry({
        ...item,
        kind,
        defaultValue: item.defaultValue,
      }),
    ),
  ].join('\n');
}

/**
 * 合并类型成员，后者覆盖同名项
 * @param {object[]} groups 成员数组列表
 * @returns {object[]} 去重后的成员
 */
function mergeMembers(groups) {
  const map = new Map();

  groups.flat().forEach((item) => {
    map.set(item.name, { ...map.get(item.name), ...item });
  });

  return [...map.values()];
}

/**
 * 从插件 README 抽出配置与 API 章节
 * @param {string} readme README 原文
 * @returns {string} 章节正文
 */
function extractPluginApiSection(readme) {
  const source = String(readme || '');

  const start = source.search(/^## 主要配置/m);

  if (start < 0) return '';

  const rest = source.slice(start);

  const next = rest.slice(1).search(/^## (?:国际化|开发|许可|与 )/m);

  return (next < 0 ? rest : rest.slice(0, next + 1)).trim();
}

/**
 * 拆开 Markdown 表格行，保留转义竖线
 * @param {string} line 表格行
 * @returns {string[]} 单元格
 */
function splitTableCells(line) {
  const cells = [];

  let current = '';

  for (let index = 0; index < line.length; index += 1) {
    if (line[index] === '\\' && line[index + 1] === '|') {
      current += '|';
      index += 1;
    } else if (line[index] === '|') {
      cells.push(current.trim());
      current = '';
    } else {
      current += line[index];
    }
  }

  cells.push(current.trim());

  if (cells[0] === '') cells.shift();

  if (cells[cells.length - 1] === '') cells.pop();

  return cells;
}

/**
 * 判断是否为 Markdown 表格分隔行
 * @param {string} line 当前行
 * @returns {boolean} 是否分隔行
 */
function isTableDivider(line) {
  return /^\|?\s*:?-{3,}/.test(line.trim());
}

/**
 * 从表格首列取出条目标题
 * @param {string} cell 首列原文
 * @returns {string} 标题
 */
function pluginEntryTitle(cell) {
  return cell.replace(/`/g, '').trim();
}

/**
 * 把插件 README 表格转成逐条参考
 * @param {string[]} headers 表头
 * @param {string[][]} rows 数据行
 * @returns {string[]} Markdown 行
 */
function renderPluginTable(headers, rows) {
  const typeIndex = headers.findIndex((item) => /类型|返回值/.test(item));

  const defaultIndex = headers.findIndex((item) => /默认/.test(item));

  const descIndex = headers.findIndex((item) => /说明|行为/.test(item));

  return rows.flatMap((row) => {
    const title = pluginEntryTitle(row[0] || '');

    const type = typeIndex >= 0 ? row[typeIndex] : row[0];

    const description =
      descIndex >= 0 ? row[descIndex] : row[row.length - 1] || '';

    const lines = [
      `## ${title}`,
      '',
      `\`${title}\`${type && type !== row[0] ? ` : ${type.replace(/`/g, '')}` : ''}`,
      '',
      description,
      '',
    ];

    if (defaultIndex >= 0 && row[defaultIndex]) {
      lines.push(`默认值: ${row[defaultIndex]}`, '');
    }

    return lines;
  });
}

/**
 * 把插件 API 章节中的表格展开为逐条条目
 * @param {string} section 章节 Markdown
 * @returns {string} 展开后的 Markdown
 */
function expandPluginApiSection(section) {
  const lines = section.split('\n');

  const output = [];

  let index = 0;

  while (index < lines.length) {
    const line = lines[index];

    if (line.startsWith('### ')) {
      output.push(`## ${line.slice(4)}`, '');
      index += 1;
    } else if (
      line.trim().startsWith('|') &&
      isTableDivider(lines[index + 1] || '')
    ) {
      const headers = splitTableCells(line);

      index += 2;

      const rows = [];

      while (index < lines.length && lines[index].trim().startsWith('|')) {
        rows.push(splitTableCells(lines[index]));
        index += 1;
      }

      output.push(...renderPluginTable(headers, rows));
    } else {
      output.push(line);
      index += 1;
    }
  }

  return output
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * 从插件 README 生成逐条 API 参考
 * @param {string} title 页面标题
 * @param {string} readme README 原文
 * @returns {string} Markdown
 */
export function pluginApiMarkdown(title, readme) {
  const section = extractPluginApiSection(readme);

  if (!section) {
    return `# ${title}\n\n${String(readme || '')}\n`;
  }

  return `# ${title}\n\n以下条目来自对应插件 README 的配置与 API 说明。用法见专业插件指南。\n\n${expandPluginApiSection(section.replace(/^## .+\n/, ''))}\n`;
}

/**
 * 生成全部 API 参考页内容
 * @param {{
 *   sharedTypes: string,
 *   tableTypes: string,
 *   runtimeProps: string,
 *   emits: string,
 *   pluginDocs?: Record<string, string>,
 * }} sources 原始文档源
 * @returns {Record<string, string>} 页面 id 到 Markdown
 */
export function createApiPages(sources) {
  const defaults = parseRuntimeDefaults(sources.runtimeProps);

  const optionMembers = mergeMembers([
    parseMembers(extractBlock(sources.sharedTypes, 'type TablePropsOptions')),
    parseMembers(
      extractBlock(sources.sharedTypes, 'interface TableFeatureProps'),
    ),
  ]).map((item) => ({
    ...item,
    defaultValue: defaults[item.name],
  }));

  const columnMembers = mergeMembers([
    parseMembers(extractBlock(sources.sharedTypes, 'type TableColumnOptions')),
    COLUMN_SUPPLEMENTS,
  ]);

  const methodMembers = mergeMembers([
    parseMembers(extractBlock(sources.sharedTypes, 'interface TableInstance')),
    METHOD_SUPPLEMENTS,
  ]);

  const signatures = parseEventSignatures(sources.tableTypes);

  const events = parseEvents(sources.emits).map((item) => ({
    ...item,
    type: signatures[item.name] || 'event',
  }));

  const slots = parseSlots(sources.tableTypes);

  const pluginDocs = sources.pluginDocs || {};

  return {
    api: `# API 参考

程序化配置和操作表格时，按下面四类查阅：

- [配置项](/docs/api/options)：\`XTable\` 的 props
- [列配置](/docs/api/columns)：\`columns\` 数组中的字段
- [实例方法](/docs/api/methods)：模板 \`ref\` 上的方法与属性
- [事件](/docs/api/events)：交互与数据变化通知
- [插槽](/docs/api/slots)：空状态、加载、分页等插槽
- [类型](/docs/api/types)：\`TableProps\`、\`TableColumn\`、\`TableInstance\`
- [插件 API](/docs/api/plugins)：专业插件的公开配置与方法

功能用法见左侧指南。核心 README 仍保留在[核心表格与 API](/docs/table)。
`,
    'api/options': renderPage(
      '配置项',
      '这些选项通过 `XTable` 的 props 传入。受控用法见[受控状态](/docs/data-controlled)。',
      optionMembers,
      'option',
    ),
    'api/columns': renderPage(
      '列配置',
      '每一列是 `columns` 数组中的对象。修改列后请替换顶层数组，见[列标题](/docs/column-headers)。',
      columnMembers,
      'column',
    ),
    'api/methods': renderPage(
      '实例方法',
      '通过模板 ref 调用。插件方法仅在启用对应插件后存在，见[插件 API](/docs/api/plugins)。',
      methodMembers,
      'method',
    ),
    'api/events': renderPage(
      '事件',
      '在模板中用 `@event-name` 监听。单元格事件签名一般为 `(row, column, cell, event)`。',
      events,
      'event',
    ),
    'api/slots': renderPage(
      '插槽',
      '插槽用于替换表格自带的空状态、加载和分页。完整示例见[插槽与布局](/docs/layout-slots)。',
      slots,
      'slot',
    ),
    'api/types': `# 类型

\`TableProps\`、\`TableColumn\`、\`TableInstance\` 由 \`@claritynexus/shared\` 定义，并在 \`@claritynexus/xtable\` 重新导出。

\`\`\`ts
import type {
  TableColumn,
  TableInstance,
  TableProps,
} from '@claritynexus/xtable';
\`\`\`

| 类型 | 说明 |
| --- | --- |
| \`TableProps\` | 表格 props，见[配置项](/docs/api/options) |
| \`TableColumn\` | 列配置，见[列配置](/docs/api/columns) |
| \`TableInstance\` | 实例方法，见[实例方法](/docs/api/methods) |
| \`TableEvents\` | 事件载荷，见[事件](/docs/api/events) |
| \`TableSlots\` | 插槽，见[插槽](/docs/api/slots) |

源码位置：\`packages/shared/src/types.ts\`、\`packages/xtable/src/types.ts\`。
`,
    'api/plugins': `# 插件 API

专业插件启用后，会向表格追加 props 与实例方法。各插件条目如下。

- [导出](/docs/api/export)
- [查找](/docs/api/find)
- [区域框选](/docs/api/range)
- [条件格式](/docs/api/format)
- [迷你图](/docs/api/sparkline)
- [主从表](/docs/api/master-detail)
- [透视](/docs/api/pivot)

注册方式见[注册插件](/docs/guide-plugins)。
`,
    'api/export': pluginApiMarkdown('导出 API', pluginDocs.exportDocs),
    'api/find': pluginApiMarkdown('查找 API', pluginDocs.find),
    'api/format': pluginApiMarkdown('条件格式 API', pluginDocs.format),
    'api/range': pluginApiMarkdown('区域框选 API', pluginDocs.range),
    'api/sparkline': pluginApiMarkdown('迷你图 API', pluginDocs.sparkline),
    'api/master-detail': pluginApiMarkdown(
      '主从表 API',
      pluginDocs.masterDetail,
    ),
    'api/pivot': pluginApiMarkdown('透视 API', pluginDocs.pivot),
  };
}
