import { generateRows } from '../utils/data-generator';

/**
 * 生成并回传单个批次，等待主线程请求下一批以限制消息积压
 * @param {MessageEvent} event - 包含数据选项与批次范围的消息
 */
self.onmessage = ({ data: { options, start, length } }) => {
  try {
    self.postMessage({ rows: generateRows(options, start, length) });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
