/** 单次粘贴或上传允许的最大数据行数，超出须拆分，避免页面长时间无响应 */
export const MAX_IMPORT_ROWS = 200000;

/** 单次粘贴或上传允许的最大文本字符数 */
export const MAX_IMPORT_CHARS = 20 * 1024 * 1024;

/**
 * 依据首行判断分隔符：Excel 复制为制表符，CSV 为逗号
 * @param {string} text - 原始文本
 * @returns {string} 分隔符
 */
export function detectDelimiter(text) {
  const end = text.search(/[\r\n]/);

  const first = end === -1 ? text : text.slice(0, end);

  if (first.includes('\t')) return '\t';

  if (first.includes(',')) return ',';

  return '\t';
}

/**
 * 结束当前单元格
 * @param {{row: string[], cell: string}} state - 解析状态
 */
function endCell(state) {
  state.row.push(state.cell);
  state.cell = '';
}

/**
 * 结束当前行
 * @param {{rows: string[][], row: string[], cell: string}} state - 解析状态
 */
function endRow(state) {
  endCell(state);
  state.rows.push(state.row);
  state.row = [];
}

/**
 * 处理引号内字符，连续两个引号表示一个引号字符
 * @param {{cell: string, quoted: boolean}} state - 解析状态
 * @param {string} text - 全文
 * @param {number} index - 当前位置
 * @returns {number} 已消费到的位置
 */
function readQuoted(state, text, index) {
  const ch = text[index];

  if (ch !== '"') {
    state.cell += ch;

    return index;
  }

  if (text[index + 1] === '"') {
    state.cell += '"';

    return index + 1;
  }

  state.quoted = false;

  return index;
}

/**
 * 处理引号外字符
 * @param {object} state - 解析状态
 * @param {string} text - 全文
 * @param {number} index - 当前位置
 * @param {string} delimiter - 分隔符
 * @returns {number} 已消费到的位置
 */
function readPlain(state, text, index, delimiter) {
  const ch = text[index];

  if (ch === '"' && state.cell === '') {
    state.quoted = true;
  } else if (ch === delimiter) {
    endCell(state);
  } else if (ch === '\n' || ch === '\r') {
    endRow(state);

    return ch === '\r' && text[index + 1] === '\n' ? index + 1 : index;
  } else {
    state.cell += ch;
  }

  return index;
}

/**
 * 解析 Excel 粘贴文本或 CSV 为二维数组，支持引号、转义引号与引号内换行
 * @param {string} text - 原始文本
 * @param {string} [delimiter] - 分隔符，默认自动识别
 * @returns {string[][]} 行列矩阵
 */
export function parseDelimitedText(text, delimiter) {
  if (text.length > MAX_IMPORT_CHARS)
    throw new RangeError('Import text too large');

  const source = text.replace(/^\uFEFF/, '');

  const sep = delimiter ?? detectDelimiter(source);

  const state = { rows: [], row: [], cell: '', quoted: false };

  for (let i = 0; i < source.length; i += 1) {
    i = state.quoted
      ? readQuoted(state, source, i)
      : readPlain(state, source, i, sep);

    if (state.rows.length > MAX_IMPORT_ROWS + 1) {
      throw new RangeError('Import has too many rows');
    }
  }

  if (state.cell !== '' || state.row.length) endRow(state);

  return state.rows;
}

/**
 * 将行列矩阵转换为导入表，首个非空行作为表头
 * @param {Array<Array<unknown>>} matrix - 行列矩阵，空单元格可为空值
 * @returns {{headers: string[], rows: string[][]}} 导入表
 */
export function matrixToImportTable(matrix) {
  const rows = matrix.map((row) =>
    Array.from(row ?? [], (cell) => (cell == null ? '' : String(cell))),
  );

  const start = rows.findIndex((row) => row.some((cell) => cell.trim() !== ''));

  if (start === -1) return { headers: [], rows: [] };

  if (rows.length - start - 1 > MAX_IMPORT_ROWS) {
    throw new RangeError('Import has too many rows');
  }

  return {
    headers: rows[start].map((cell) => cell.trim()),
    rows: rows.slice(start + 1),
  };
}

/**
 * 将文本转换为导入表，首个非空行作为表头
 * @param {string} text - 原始文本
 * @returns {{headers: string[], rows: string[][]}} 导入表
 */
export function textToImportTable(text) {
  return matrixToImportTable(parseDelimitedText(text));
}
