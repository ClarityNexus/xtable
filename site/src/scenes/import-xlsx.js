import { readXlsxForImport } from '@claritynexus/plugin-export/utils/xlsx-import';

/** 单个 xlsx 文件大小上限，与文本导入上限一致 */
export const MAX_XLSX_BYTES = 20 * 1024 * 1024;

/** 超过该大小时在 Worker 中解析，避免页面卡顿 */
const WORKER_THRESHOLD = 1024 * 1024;

/**
 * 判断文件是否为 xlsx 工作簿
 * @param {File} file - 用户选择的文件
 * @returns {boolean} 是否为 xlsx
 */
export function isXlsxFile(file) {
  return /\.xlsx$/i.test(file.name);
}

/**
 * 读取 xlsx 工作簿的全部工作表文本矩阵。
 * 日期单元格若无格式信息会以 Excel 序列号文本返回，由导入归一化按序列号处理。
 * @param {File} file - xlsx 文件
 * @param {AbortSignal} [signal] - 取消信号
 * @returns {Promise<Array<{name: string, rows: string[][]}>>} 工作表列表
 */
export async function readXlsxSheets(file, signal) {
  if (file.size > MAX_XLSX_BYTES) throw new RangeError('Xlsx file too large');

  const controller = new AbortController();

  signal?.addEventListener('abort', () => controller.abort(), { once: true });

  const book = await readXlsxForImport(file, {
    worker: file.size > WORKER_THRESHOLD,
    signal: controller.signal,
    timeoutMs: 30000,
  });

  return book.sheets;
}
