const OPERATORS = {
  eq: '等于',
  neq: '不等于',
  gt: '大于',
  gte: '大于等于',
  lt: '小于',
  lte: '小于等于',
  in: '属于',
  contains: '包含',
  notContains: '不包含',
  beginsWith: '开头为',
  notBeginsWith: '开头不为',
  endsWith: '结尾为',
  notEndsWith: '结尾不为',
  between: '位于区间（含端点）',
  notBetween: '不在区间（含端点）',
};

const AGGREGATES = {
  sum: '求和',
  count: '计数',
  avg: '平均值',
  min: '最小值',
  max: '最大值',
};

/**
 * 将受控预览的展示副本转换为业务文字，不计算数据或修改运行时令牌
 * @param {Array<object>} diff - 运行时配置差异
 * @param {Array<object>} columns - 场景字段标签
 * @returns {Array<object>} 按配置类别分组的前后对照
 */
export function describeConfigurationDiff(diff, columns = []) {
  const label = (field) =>
    columns.find((column) => column.prop === field)?.label || field;

  const text = (value) =>
    typeof value === 'string' ? value : (JSON.stringify(value) ?? '未设置');

  const condition = (rule) =>
    `${label(rule.field)} ${OPERATORS[rule.operator || rule.op] || rule.operator || rule.op} ${text(rule.value)}`;

  const pivotCondition = (rule) => {
    const operator = rule.operator || 'eq';

    if (!Object.hasOwn(OPERATORS, operator))
      return `${label(rule.field)} 未提供筛选解释：${text(rule)}`;

    let value = text(rule.value);

    if (operator === 'in') {
      value = '集合未设置';

      if (Array.isArray(rule.values))
        value = rule.values.length
          ? rule.values.map(text).join('、')
          : '空集合（不匹配任何明细）';
    }

    if (operator === 'between' || operator === 'notBetween')
      value = `${text(rule.value)} 至 ${text(rule.value2)}`;

    return `${label(rule.field)} ${OPERATORS[operator]} ${value}`;
  };

  const entry = (name, before, after) => ({
    name,
    before,
    after,
    changed: before !== after,
  });

  const fields = (before, after, describe) =>
    [
      ...new Set([...Object.keys(before || {}), ...Object.keys(after || {})]),
    ].map((field) =>
      entry(label(field), describe(before?.[field]), describe(after?.[field])),
    );

  return diff.map(({ field, before, after }) => {
    if (field === 'filters')
      return {
        title: '筛选条件',
        items: fields(before, after, (values) =>
          values?.length
            ? `属于：${values.map(text).join('、')}`
            : '不限（无筛选）',
        ),
      };

    if (field === 'sorts')
      return {
        title: '排序方式',
        items: fields(
          before,
          after,
          (order) =>
            ({ ascending: '升序', descending: '降序' })[order] ||
            (order ? `未识别排序：${text(order)}` : '不排序'),
        ),
      };

    if (field === 'rules') {
      const ids = [...new Set([...before, ...after].map((rule) => rule.id))];

      const describe = (rule) =>
        rule
          ? `${condition(rule)}；${
              Object.entries(rule.style || {})
                .map(
                  ([key, value]) =>
                    `${{ color: '文字颜色', backgroundColor: '背景颜色' }[key] || key} ${text(value)}`,
                )
                .join('、') || '默认样式'
            }`
          : '未启用';

      return {
        title: '格式规则',
        items: ids.map((id) => {
          const previous = before.find((rule) => rule.id === id);

          const next = after.find((rule) => rule.id === id);

          return entry(
            next?.title || previous?.title || id,
            describe(previous),
            describe(next),
          );
        }),
      };
    }

    if (field === 'pivot') {
      const describe = (pivot) => {
        if (!pivot)
          return ['未启用', '未启用', '未启用', '未启用', '未启用', '未启用'];

        let totals = `合计配置：${text(pivot.totals)}`;

        if (pivot.totals === true) totals = `显示${pivot.totalLabel || '合计'}`;

        if (pivot.totals === false) totals = '不显示合计';

        return [
          (pivot.rows || []).map(label).join('、') || '无行维度',
          (pivot.columns || []).map(label).join('、') || '无列维度',
          (pivot.values || [])
            .map(
              (value) =>
                `${value.label || label(value.field)}：${AGGREGATES[value.aggregate] || value.aggregate}（${label(value.field)}；格式 ${value.format || '默认'}）`,
            )
            .join('；') || '无指标',
          (pivot.filters || []).map(pivotCondition).join('；') ||
            '不限（无筛选）',
          totals,
          pivot.limits
            ? `最多 ${pivot.limits.maxRows} 行 / ${pivot.limits.maxColumns} 列 / ${pivot.limits.maxCells} 单元格`
            : '未设置',
        ];
      };

      const previous = describe(before);

      const next = describe(after);

      return {
        title: '透视定义',
        items: [
          '行维度',
          '列维度',
          '汇总指标',
          '明细口径',
          '合计',
          '输出上限',
        ].map((name, index) => entry(name, previous[index], next[index])),
      };
    }

    return {
      title: `未提供业务解释：${field}`,
      items: [entry('原始配置', text(before), text(after))],
    };
  });
}
