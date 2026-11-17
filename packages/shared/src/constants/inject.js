/**
 * 跨插件 host.provide / host.inject 契约键（仅跨包共享的键）。
 * 包内独占键放在各插件自己的 constants/inject.js。
 *
 * 命名约定（全库统一 `domain.segment`，全小写点分）：
 * - 跨包 host 能力与包内 Vue inject 均用此风格
 * - 导出常量：载荷语义 + `_KEY`（如 `SELECTION_RANGE_KEY`）
 * - 禁止再引入 `xtable:` 冒号前缀或第三套命名空间
 */

/** Range 插件提供的单元格选区会话 */
export const SELECTION_RANGE_KEY = 'selection.range';

/** Format：规范化透视条件格式规则的函数 */
export const NORMALIZE_PIVOT_CELL_RULES_KEY = 'format.normalizePivotCellRules';

/** Format：创建透视条件格式解析器的工厂 */
export const PIVOT_FORMAT_RESOLVER_KEY = 'format.createPivotFormatResolver';

/** Pivot：导出适配器 */
export const PIVOT_EXPORT_ADAPTER_KEY = 'export.pivotAdapter';

/** Pivot / 扩展：向展示数据追加补充行 */
export const APPEND_SUPPLEMENTARY_KEY = 'data.appendSupplementary';

/** Pivot：能力标志（是否已挂载透视插件） */
export const PIVOT_CAPABILITY_KEY = 'capability.pivot';
