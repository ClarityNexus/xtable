/** 管线分域上下文（host / columns / data / virtual / rows / stages） */
export const PIPELINE_CONTEXT_KEY = 'pipeline.context';

/** 根层 header/body/pager 稳定表面（handler + 非视口配置） */
export const ROOT_SURFACE_KEY = 'root.surface';

/** 表体壳层：props / host / list / pagedData（非领域能力） */
export const BODY_SHELL_KEY = 'body.shell';

/** 表体布局：列视窗、固定偏移、行高、合并窗 */
export const BODY_LAYOUT_KEY = 'body.layout';

/** 表体选择：勾选 Set、当前行、选择回调 */
export const BODY_SELECTION_KEY = 'body.selection';

/** 表体编辑：落库、校验、差异追踪 */
export const BODY_EDIT_KEY = 'body.edit';

/** 表体键盘导航 */
export const BODY_NAV_KEY = 'body.nav';

/** 表体树/分组展开 */
export const BODY_EXPAND_KEY = 'body.expand';

/** 表头单元格结构化领域袋（shell / layout / selection / interaction） */
export const HEADER_TH_KEY = 'header.th';

/** 合并后的已勾选行 key Set（供选择列单元格 O(1) 判断） */
export const MERGED_CHECKED_KEY_SET = 'selection.merged.checked';

/** 合并后的半选行 key Set */
export const MERGED_INDETERMINATE_KEY_SET = 'selection.merged.indeterminate';
