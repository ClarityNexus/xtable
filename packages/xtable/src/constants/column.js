/** 普通数据列的默认最小像素宽度 */
export const MIN_WIDTH = 80;

/** 未指定横向虚拟缓冲配置时使用的缓冲列数 */
export const COLUMN_BUFFER = 3;

/** 自动测量列宽时每列采样的表体单元格上限，避免大数据量扫描全部 DOM */
export const AUTO_WIDTH_SAMPLE_LIMIT = 48;

/** 未配置 maxWidth 时自动测量列宽默认采用的最大像素宽度 */
export const AUTO_WIDTH_FALLBACK_MAX = 480;

/** 未指定字体时用于文本测量的默认 CSS 字体 */
export const DEFAULT_MEASURE_FONT = '14px sans-serif';

/** 按文本估算列宽时最多采样的行数，避免大数据量重复测量 */
export const TEXT_SAMPLE_ROW_LIMIT = 200;

// --- 表头单元格描述对象（headerCell）上的内部 Symbol 字段 ---
// 索引对照（勿混用）：
// - shared `COLUMN_INDEX`：写在**列对象**上，表示全表叶子列序（0..n-1），供 colgroup / 视窗二分 / 缓存定位使用。
// - `NATIVE_COLUMN_INDEX`：写在**表头单元格描述**上，表示该单元格在“固定区重排前”的原生可见列序列起点，仅表头虚拟化 / 对齐渲染消费。
// - `SORT_INDEX`：固定区重排后的排序位置，与上述两者都不同。

/** 列节点所包含的叶子列列表标记 */
export const LEAF_COLUMNS = Symbol('clarity.column.leaves');

/** 表头单元格全部叶子列均为右侧固定列的标记 */
export const ALL_RIGHT_FIXED = Symbol('clarity.column.fixed.right.all');

/** 虚拟表头按固定区域重排时使用的排序位置标记 */
export const SORT_INDEX = Symbol('clarity.column.sort.index');

/**
 * 表头单元格在固定区重排前的原生可见列序列起点
 * @see 上方「索引对照」；勿与 shared `COLUMN_INDEX`（叶子序）混淆
 */
export const NATIVE_COLUMN_INDEX = Symbol('clarity.column.native.index');

// --- 列对象（column）上的内部 Symbol 字段 ---
/** 横向虚拟滚动占位列标记 */
export const VIRTUAL_SPACER = Symbol('clarity.column.virtual.spacer');

/** 横向虚拟占位列的像素宽度标记 */
export const VIRTUAL_SPACER_WIDTH = Symbol(
  'clarity.column.virtual.spacer.width',
);

/** 列固定在左侧或右侧的方向标记 */
export const FIXED_DIR = Symbol('clarity.column.fixed.direction');

/** 列是否固定的状态标记 */
export const IS_FIXED = Symbol('clarity.column.fixed');

/** 序号、选择、展开等特殊功能列的类型标记 */
export const IS_SPECIAL_TYPE = Symbol('clarity.column.type.special');

/** 由表格自动补入的功能列（选择、拖拽等）标记 */
export const INJECTED_COLUMN = Symbol('clarity.column.injected');

/**
 * 单列表头单元格（headerCell）在当前视窗内所覆盖叶子列的像素宽度
 * 载体：headerCell / 渲染列对象；勿与视窗数组上的 `VISIBLE_COLS_WIDTH` 混淆
 */
export const VISIBLE_WIDTH = Symbol('clarity.column.visible.width');

/**
 * 视窗列数组（含可见列与虚拟占位）的总像素宽度
 * 载体：`viewportLeafColumns` 数组本身（挂在 array 上的 Symbol）；勿与单列 `VISIBLE_WIDTH` 混淆
 */
export const VISIBLE_COLS_WIDTH = Symbol('clarity.column.visible.total.width');
