import * as layoutDefaults from '../constants/layout';

/**
 * 按主题 / 可编辑态解析默认行高
 * @param {Record<string, *>} props - 表格属性
 * @returns {number} 行高像素
 */
export function resolveDefaultRowHeight(props) {
  if (props.theme === 'spreadsheet') {
    return layoutDefaults.SPREADSHEET_ROW_HEIGHT_MAP[props.size] ?? 22;
  }

  const map = props.editable
    ? layoutDefaults.EDITABLE_ROW_HEIGHT_MAP
    : layoutDefaults.ROW_HEIGHT_MAP;

  return map[props.size] ?? layoutDefaults.DEFAULT_ROW_HEIGHT;
}
