/** 源字段中文名，用于映射确认与问题提示 */
export const fieldLabels = {
  id: '单据号',
  material: '物料',
  status: '状态',
  requiredQty: '需求数量',
  availableQty: '可用库存',
  plannedQty: '计划数量',
  actualQty: '实绩数量',
  dueDate: '交期',
};

/** 问题码中文说明 */
export const issueLabels = {
  'missing-required': '必填值缺失',
  'invalid-number': '不是有效数字',
  'negative-quantity': '数量为负',
  'invalid-date': '不是有效日期',
  'ambiguous-date': '日月顺序无法判断',
  'unknown-status': '状态无法识别',
  'duplicate-id': '单据号重复',
  'unit-stripped': '已去除数字后的单位',
  'empty-as-zero': '空白已按 0 处理',
  'date-inferred': '已按日月顺序推断日期',
  'excel-serial': '已按 Excel 序列号转换日期',
};

/** 假设模板示例：含常见脏值，用于演示导入而非代表真实客户数据 */
export const sampleText = [
  [
    '工单号',
    '物料编码',
    '工单状态',
    '需求数 (pcs)',
    '现有库存',
    '计划产量',
    '报工数量',
    'Due Date',
  ],
  ['MO-2001', 'M-电机', '生产中', '1,200', '800', '1200', '600', '2026/11/06'],
  ['MO-2002', 'M-控制板', '已完成', '200', '240', '200', '215', '2026-11-12'],
  ['MO-2003', 'M-轴承', '草稿', '160', '110 件', '160', '', '2026年11月10日'],
  ['MO-2004', 'M-壳体', '生产中', '80', '80', '80', '20', '2026-02-30'],
  ['MO-2005', 'M-线束', '关闭', '300', '300', '300', '300', '03/04/2026'],
  ['MO-2006', 'M-紧固件', '挂起', '500', '600', '500', '500', '2026-11-08'],
  ['MO-2003', 'M-轴承', '草稿', '10', '10', '10', '0', '2026-11-10'],
]
  .map((row) => row.join('\t'))
  .join('\n');

/**
 * 以本地日历日生成默认基准日
 * @param {Date} [now] - 当前时间
 * @returns {string} YYYY-MM-DD
 */
export function localDateText(now = new Date()) {
  const month = String(now.getMonth() + 1).padStart(2, '0');

  const day = String(now.getDate()).padStart(2, '0');

  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * 按问题码汇总警告和错误数量，便于一眼看出脏值类型
 * @param {Array<{code: string, severity: string}>} issues - 问题列表
 * @returns {Array<{code: string, label: string, severity: string, count: number}>} 汇总，错误优先
 */
export function summarizeIssues(issues) {
  const groups = new Map();

  for (const { code, severity } of issues) {
    const key = `${severity}:${code}`;

    const group = groups.get(key) ?? {
      code,
      severity,
      label: issueLabels[code] ?? code,
      count: 0,
    };

    group.count += 1;
    groups.set(key, group);
  }

  return [...groups.values()].sort(
    (a, b) =>
      (a.severity === 'error' ? 0 : 1) - (b.severity === 'error' ? 0 : 1) ||
      b.count - a.count,
  );
}

/**
 * 统计各类例外命中的行数
 * @param {Array<object>} rows - 已计算的例外行
 * @returns {{shortage: number, overdue: number, 'over-plan': number}} 命中行数
 */
export function countExceptions(rows) {
  const counts = { shortage: 0, overdue: 0, 'over-plan': 0 };

  for (const row of rows) {
    if (row.shortageQty > 0) counts.shortage += 1;

    if (row.overdueDays > 0) counts.overdue += 1;

    if (row.overPlanQty > 0) counts['over-plan'] += 1;
  }

  return counts;
}
