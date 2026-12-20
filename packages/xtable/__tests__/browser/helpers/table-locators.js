/** 读取指定字段对应的数据单元格 */
export function getCells(container, prop) {
  return Array.from(
    container.querySelectorAll(
      `.clarity-xtable--row:not(.clarity-xtable--row-group) td[data-v-col-key="${prop}"]`,
    ),
  );
}
