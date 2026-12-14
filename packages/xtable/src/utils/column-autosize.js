import { createTextMeasurer } from '@claritynexus/shared';
import { DEFAULT_MEASURE_FONT } from '../constants/column';

const textMeasurer = createTextMeasurer();

/**
 * 使用共享文本测量器获取指定字体下的文本宽度
 * @param {string} text - 待测量文本
 * @param {string} [font] - CSS 字体描述，默认 14px sans-serif
 * @returns {number} 文本的像素宽度
 */
export function measureText(text, font = DEFAULT_MEASURE_FONT) {
  return textMeasurer.measureText(text, font);
}

/**
 * 根据文本宽度和内边距计算列宽，并应用最小与最大宽度约束
 * @param {Array<string>} texts - 待测量的单元格与表头文本
 * @param {{
 *   min: number,
 *   max?: number,
 *   pad?: number,
 *   font?: string,
 *   measure?: Function
 * }} [options] - 宽度边界、字体和测量能力，默认空对象
 * @param {number} options.min - 最小列宽
 * @param {number} [options.max] - 最大列宽
 * @param {number} [options.pad] - 内容两侧的总预留宽度，默认 32 像素
 * @param {string} [options.font] - 测量字体
 * @param {(text: *, font?: string) => number} [options.measure] - 文本宽度测量函数，默认 measureText
 * @returns {number} 应用内容和边界约束后的列宽
 */
export function contentWidth(
  texts,
  { min, max, pad = 32, font, measure = measureText } = {},
) {
  let width = min;

  for (let i = 0; i < texts.length; i += 1) {
    width = Math.max(width, Math.ceil(measure(texts[i], font) + pad));
  }

  if (max != null) width = Math.min(width, max);

  return width;
}

/**
 * 按权重原地分配可伸缩列宽，逐轮锁定阻碍目标宽度的边界约束列
 * @param {Array<number>} next - 待更新的列宽数组，分配结果直接写入
 * @param {Array<number>} flexible - 可伸缩列的索引
 * @param {number} room - 可伸缩列可用的总宽度
 * @param {{
 *   min: Array<number>,
 *   max: Array<number>,
 *   weights: Array<number>
 * }} bounds - 各列的宽度边界与分配权重
 * @param {Array<number>} bounds.min - 各列最小宽度
 * @param {Array<number>} bounds.max - 各列最大宽度
 * @param {Array<number>} bounds.weights - 各列分配权重
 */
function distributeFitWidths(next, flexible, room, { min, max, weights }) {
  while (flexible.length) {
    const base = flexible.reduce(
      (sum, index) => sum + (weights[index] || 1),
      0,
    );

    const available = room;

    const raw = flexible.map(
      (index) => (available * (weights[index] || 1)) / base,
    );

    const clamped = flexible.map((index, i) =>
      Math.max(min[index], Math.min(max[index], raw[i])),
    );

    const used = clamped.reduce((sum, width) => sum + width, 0);

    const shrink = used > room;

    // 仅锁定妨碍满足目标宽度的约束列，再向其余列分配空间
    const remaining = [];

    for (let i = 0; i < flexible.length; i += 1) {
      const index = flexible[i];

      const constrained = shrink ? raw[i] < min[index] : raw[i] > max[index];

      next[index] = clamped[i];

      if (constrained) room -= clamped[i];
      else remaining.push(index);
    }

    if (remaining.length === flexible.length) break;

    flexible = remaining;
  }
}

/**
 * 将参与分配的列宽取整，并在边界允许范围内补偿总宽度误差
 * @param {Array<number>} next - 待取整的列宽数组
 * @param {Array<number>} participants - 参与分配的列索引
 * @param {number} target - 目标总宽度
 * @param {{
 *   min: Array<number>,
 *   max: Array<number>
 * }} bounds - 各列的最小与最大宽度，允许携带其他分配配置
 * @param {Array<number>} bounds.min - 各列最小宽度
 * @param {Array<number>} bounds.max - 各列最大宽度
 * @returns {Array<number>} 原地调整后的 next 数组
 */
function roundFitWidths(next, participants, target, { min, max }) {
  participants.forEach((index) => {
    next[index] = Math.max(
      min[index],
      Math.min(max[index], Math.round(next[index])),
    );
  });

  let drift = target - next.reduce((sum, width) => sum + width, 0);

  for (let i = participants.length - 1; i >= 0 && drift; i -= 1) {
    const index = participants[i];

    const width = Math.max(
      min[index],
      Math.min(max[index], next[index] + drift),
    );

    drift -= width - next[index];
    next[index] = width;
  }

  return next;
}

/**
 * 保持固定列宽度，按权重将其余空间分配给可伸缩列并约束到宽度边界
 * @param {Array<number>} widths - 原始列宽
 * @param {number} target - 目标总宽度
 * @param {{
 *   min: Array<number>,
 *   max: Array<number>,
 *   flex: Array<boolean>,
 *   weights?: Array<number>
 * }} options - 各列的边界、伸缩开关和权重
 * @param {Array<number>} options.min - 各列最小宽度
 * @param {Array<number>} options.max - 各列最大宽度
 * @param {Array<boolean>} options.flex - 各列是否参与伸缩
 * @param {Array<number>} [options.weights] - 各列分配权重，默认使用原始列宽
 * @returns {Array<number>} 新列宽数组，不修改原始 widths
 */
export function fitWidths(
  widths,
  target,
  { min, max, flex, weights = widths },
) {
  const next = widths.slice();

  const flexible = [];

  let locked = 0;

  for (let i = 0; i < widths.length; i += 1) {
    if (flex[i]) flexible.push(i);
    else locked += widths[i];
  }

  if (!flexible.length || !target) return next;

  const bounds = { min, max, weights };

  distributeFitWidths(next, flexible, target - locked, bounds);

  return roundFitWidths(next, flexible, target, bounds);
}
