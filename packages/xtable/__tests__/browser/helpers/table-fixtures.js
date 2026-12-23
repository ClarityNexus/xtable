/** 创建字段统一、便于直接挂载表格的测试数据 */
export function makeRows(
  count,
  createRow = (index) => ({
    id: `r${index + 1}`,
    name: `产品${index + 1}`,
  }),
) {
  return Array.from({ length: count }, (_, index) => createRow(index));
}
