/** 表格支持的全表、单击和双击编辑模式 */
export const EDITABLE_TYPE = [
  'ALL',
  'CLICK',
  'CLICK_ALL',
  'DBLCLICK',
  'DBLCLICK_ALL',
];

/** 未匹配尺寸规格时使用的默认行高 */
export const DEFAULT_ROW_HEIGHT = 44;

/** 非编辑表格各尺寸规格对应的估算行高 */
export const ROW_HEIGHT_MAP = {
  small: 28,
  default: 44,
  large: 56,
};

/** 编辑表格各尺寸规格对应的估算行高 */
export const EDITABLE_ROW_HEIGHT_MAP = {
  small: 28,
  default: 44,
  large: 56,
};

/** 电子表格主题各尺寸规格对应的估算行高，与主题样式同步 */
export const SPREADSHEET_ROW_HEIGHT_MAP = {
  small: 20,
  default: 22,
  large: 24,
};
