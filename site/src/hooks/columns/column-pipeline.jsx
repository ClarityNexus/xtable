import { COL_KEYS, COL_TYPES } from '@/constants/column-keys';
import {
  baseColumns,
  multiHeaderColumns,
  editableColumns,
  customRenderColumns,
  makeEditableColumn,
  appendExtraColumns,
} from './column-templates';

/**
 * 将排序方向转换为自定义排序标记的中文文本
 * @param {'ascending'|'descending'|false|null} order - 排序方向
 * @returns {string} 排序状态文本
 */
function sorterLabel(order) {
  if (order === 'ascending') return '升序';

  if (order === 'descending') return '降序';

  return '未排';
}

/**
 * 按多层表头与自定义渲染开关选择基础列模板
 * @param {{
 *   useMultiHeader: import('vue').Ref<boolean>,
 *   useCustomRender: import('vue').Ref<boolean>
 * }} opts - 列功能的响应式选项
 * @returns {Array<{
 *   type?: string,
 *   prop?: string,
 *   label?: string,
 *   children?: Array<object>,
 *   [key: string]: unknown
 * }>} 基础列模板的浅拷贝，保留模板的编辑及渲染配置
 */
function selectBaseColumns(opts) {
  if (opts.useMultiHeader.value) return [...multiHeaderColumns];

  if (opts.useCustomRender.value) return [...customRenderColumns];

  return [...baseColumns];
}

/**
 * 非多层表头模式下固定名称列并追加右侧备注列
 * @param {Array<{
 *   prop?: string,
 *   fixed?: boolean|string,
 *   [key: string]: unknown
 * }>} result - 当前列配置，其他属性保留原值
 * @param {{
 *   useFixedColumns: import('vue').Ref<boolean>,
 *   useMultiHeader: import('vue').Ref<boolean>
 * }} opts - 固定列与表头模式选项
 * @returns {Array<{
 *   prop?: string,
 *   fixed?: boolean|string,
 *   label?: string,
 *   width?: number,
 *   formatter?: Function,
 *   [key: string]: unknown
 * }>} 应用固定列后的配置，保留原列的其他属性
 */
function applyFixedColumns(result, opts) {
  if (!opts.useFixedColumns.value || opts.useMultiHeader.value) return result;

  const columns = result.map((c) => {
    if (c.prop === COL_KEYS.NAME) return { ...c, fixed: true };

    return c;
  });

  columns.push({
    prop: '_fixedRight',
    label: '备注',
    width: 90,
    fixed: 'right',
    /**
     * 显示右固定列的示例文本
     * @returns {string} 固定列标记
     */
    formatter: () => '右固定',
  });

  return columns;
}

/**
 * 按编辑模式选择编辑模板或递归配置多层表头编辑列
 * @param {Array<{
 *   prop?: string,
 *   children?: Array<object>,
 *   [key: string]: unknown
 * }>} result - 当前列配置，子列使用相同配置
 * @param {{
 *   useEditable: import('vue').Ref<boolean>,
 *   useMultiHeader: import('vue').Ref<boolean>
 * }} opts - 编辑与表头模式选项
 * @returns {Array<{
 *   prop?: string,
 *   component?: Function,
 *   rules?: Array<object>,
 *   required?: boolean,
 *   children?: Array<object>,
 *   [key: string]: unknown
 * }>} 应用编辑模式后的配置，保留原列的其他属性
 */
function applyEditableColumns(result, opts) {
  if (!opts.useEditable.value) return result;

  if (opts.useMultiHeader.value) return result.map(makeEditableColumn);

  return editableColumns;
}

/**
 * 按选择、树形、展开和条件列开关移除不需要的列
 * @param {Array<{
 *   type?: string,
 *   prop?: string,
 *   [key: string]: unknown
 * }>} result - 当前列配置，其他属性保留原值
 * @param {{
 *   useRadio: import('vue').Ref<boolean>,
 *   useSelection: import('vue').Ref<boolean>,
 *   useTreeData: import('vue').Ref<boolean>,
 *   useExpand: import('vue').Ref<boolean>,
 *   useConditionalCol: import('vue').Ref<boolean>
 * }} opts - 列显示与数据模式选项
 * @returns {Array<{
 *   type?: string,
 *   prop?: string,
 *   vIf?: boolean,
 *   [key: string]: unknown
 * }>} 筛选后的列配置，保留原列的其他属性
 */
function filterColumnTypes(result, opts) {
  let filtered = result;

  if (!opts.useRadio.value)
    filtered = filtered.filter((c) => c.type !== COL_TYPES.RADIO);

  if (!opts.useSelection.value && !opts.useTreeData.value)
    filtered = filtered.filter((c) => c.type !== COL_TYPES.SELECTION);

  if (opts.useTreeData.value)
    filtered = filtered.filter((c) => c.type !== COL_TYPES.EXPAND);
  else if (!opts.useExpand.value)
    filtered = filtered.filter((c) => c.type !== COL_TYPES.EXPAND);

  if (opts.useConditionalCol.value) {
    filtered = filtered.map((c) => ({
      ...c,
      vIf: c.type ? true : undefined,
    }));
    filtered = filtered.filter(
      (c) => c.prop !== COL_KEYS.SUPPLIER && c.prop !== COL_KEYS.TRANSPORT_DAYS,
    );
  }

  return filtered;
}

/**
 * 将转换函数应用到列树的每个节点并递归转换映射后的子列
 * @param {Array<{
 *   children?: Array<object>,
 *   [key: string]: unknown
 * }>} columns - 待转换的列树，节点属性由列配置与转换函数决定
 * @param {Function} mapNode - 单个列节点的转换函数
 * @returns {Array<{
 *   children?: Array<object>,
 *   [key: string]: unknown
 * }>} 转换后的列树，节点属性由转换函数决定
 */
function mapColumnTree(columns, mapNode) {
  return columns.map((col) => {
    const mapped = mapNode(col);

    if (!mapped.children?.length) return mapped;

    return {
      ...mapped,
      children: mapColumnTree(mapped.children, mapNode),
    };
  });
}

/**
 * 应用多列排序权重、自定义排序键和动态筛选策略
 * @param {Array<{
 *   prop?: string,
 *   children?: Array<object>,
 *   [key: string]: unknown
 * }>} result - 当前列配置，子列使用相同配置
 * @param {{
 *   useImportanceSorter: import('vue').Ref<boolean>,
 *   useSortByCol: import('vue').Ref<boolean>,
 *   useSortMethodCol: import('vue').Ref<boolean>,
 *   useFilterFnColDynamic: import('vue').Ref<boolean>
 * }} opts - 高级排序与筛选选项
 * @returns {Array<{
 *   prop?: string,
 *   sortable?: boolean,
 *   sorter?: {importance: number},
 *   sortBy?: Function,
 *   sortMethod?: Function,
 *   filter?: Function,
 *   filterMethod?: Function,
 *   [key: string]: unknown
 * }>} 覆盖高级行为后的列配置，保留原列的其他属性
 */
function applyColumnAdvancedOverrides(result, opts) {
  let overridden = result;

  // importance 多列排序
  if (opts.useImportanceSorter.value) {
    overridden = mapColumnTree(overridden, (c) => {
      if (c.prop === COL_KEYS.SALES_QTY)
        return {
          ...c,
          /**
           * 以销量的两百件分段作为排序键
           * @param {{
           *   salesQty: number,
           *   [field: string]: unknown
           * }} row - 当前产品行与销量字段
           * @returns {number} 销量分段序号
           */
          sortBy: (row) => Math.floor(Number(row[COL_KEYS.SALES_QTY]) / 200),
          sorter: { importance: 10 },
        };

      if (c.prop === COL_KEYS.INVENTORY_TOTAL)
        return {
          ...c,
          sorter: { importance: 1 },
        };

      return c;
    });
  }

  // sortBy 自定义排序字段
  if (opts.useSortByCol.value) {
    overridden = mapColumnTree(overridden, (c) => {
      if (c.prop === COL_KEYS.RATING)
        return {
          ...c,
          sortable: true,
          /**
           * 以评分和评价数量的乘积作为排序键
           * @param {{
           *   rating: number,
           *   reviewCount: number,
           *   [field: string]: unknown
           * }} row - 包含评分与评价数量的产品行
           * @returns {number} 评价加权排序值
           */
          sortBy: (row) => row[COL_KEYS.RATING] * row.reviewCount,
        };

      return c;
    });
  }

  // sortMethod 自定义比较器
  if (opts.useSortMethodCol.value) {
    overridden = mapColumnTree(overridden, (c) => {
      if (c.prop === COL_KEYS.MARKET_SHARE)
        return {
          ...c,
          sortable: true,
          /**
           * 比较两行市场份额；升降序由框架应用
           * @param {{ marketShare?: number }} a - 左行
           * @param {{ marketShare?: number }} b - 右行
           * @returns {number} 排序比较结果
           */
          sortMethod: (a, b) =>
            Number(a[COL_KEYS.MARKET_SHARE]) - Number(b[COL_KEYS.MARKET_SHARE]),
        };

      return c;
    });
  }

  // 动态 filter/filterMethod
  if (opts.useFilterFnColDynamic.value) {
    overridden = overridden.map((c) => {
      if (c.prop === COL_KEYS.LOGISTICS_MODE)
        return {
          ...c,
          /**
           * 在多选筛选模式下匹配运输方式
           * @param {string[]} value - 选中的运输方式
           * @param {{
           *   logisticsMode: string,
           *   [field: string]: unknown
           * }} row - 当前产品行与运输方式字段
           * @param {boolean} multiple - 是否为多选模式
           * @returns {boolean} 当前行是否通过筛选
           */
          filter: (value, row, multiple) => {
            if (!multiple || value.length === 0) return true;

            return value.includes(row[COL_KEYS.LOGISTICS_MODE]);
          },
          /**
           * 按运输方式候选值过滤，空条件放行
           * @param {string[]} value - 选中的运输方式
           * @param {{
           *   logisticsMode: string,
           *   [field: string]: unknown
           * }} row - 当前产品行与运输方式字段
           * @returns {boolean} 当前行是否通过筛选
           */
          filterMethod: (value, row) => {
            if (!value || value.length === 0) return true;

            return value.includes(row[COL_KEYS.LOGISTICS_MODE]);
          },
        };

      return c;
    });
  }

  return overridden;
}

/**
 * 应用只读、省略、单元格样式、合并跨度和列宽限制示例
 * @param {Array<{
 *   prop?: string,
 *   type?: string,
 *   children?: Array<object>,
 *   [key: string]: unknown
 * }>} result - 当前列配置，其他属性保留原值
 * @param {{
 *   useColumnReadonly: import('vue').Ref<boolean>,
 *   useEllipsis: import('vue').Ref<boolean>,
 *   ellipsisLineClamp: import('vue').Ref<number>,
 *   ellipsisSuffixCount: import('vue').Ref<number>,
 *   tooltipEffect: import('vue').Ref<string>,
 *   useColumnCellProps: import('vue').Ref<boolean>,
 *   useColumnColSpan: import('vue').Ref<boolean>,
 *   useColumnRowSpan: import('vue').Ref<boolean>,
 *   useMaxWidthCol: import('vue').Ref<boolean>,
 *   useUnstableColResize?: import('vue').Ref<boolean>,
 *   useIndexAutoWidth?: import('vue').Ref<boolean>,
 *   demoIndexOffset: import('vue').Ref<number>,
 *   useImportanceSorter: import('vue').Ref<boolean>,
 *   useSortByCol: import('vue').Ref<boolean>,
 *   useSortMethodCol: import('vue').Ref<boolean>,
 *   useFilterFnColDynamic: import('vue').Ref<boolean>
 * }} opts - 样式、跨度、列宽与高级排序筛选选项
 * @returns {Array<{
 *   prop?: string,
 *   'readonly'?: boolean,
 *   ellipsis?: object,
 *   cellProps?: Function,
 *   colSpan?: Function,
 *   rowSpan?: Function,
 *   maxWidth?: number,
 *   width?: number,
 *   showOverflowTooltip?: boolean,
 *   formatter?: Function,
 *   index?: number,
 *   [key: string]: unknown
 * }>} 合并样式和高级行为后的列配置，保留原列的其他属性
 */
function applyColumnStyleOverrides(result, opts) {
  let overridden = result;

  if (opts.useColumnReadonly.value) {
    overridden = overridden.map((c) => {
      if (c.prop === COL_KEYS.PLAN_QTY) return { ...c, readonly: true };

      return c;
    });
  }

  if (opts.useEllipsis.value) {
    overridden = overridden.map((c) => {
      if (c.prop === COL_KEYS.NAME)
        return {
          ...c,
          ellipsis: {
            lineClamp: opts.ellipsisLineClamp.value,
            rows: 2,
            suffixCount: opts.ellipsisSuffixCount.value,
            tooltipEffect: opts.tooltipEffect.value,
          },
        };

      return c;
    });
  }

  if (opts.useColumnCellProps.value) {
    overridden = overridden.map((c) => {
      if (c.prop === COL_KEYS.SALES_QTY)
        return {
          ...c,
          /**
           * 按销量阈值设置单元格背景和字重
           * @param {{
           *   salesQty: number,
           *   [field: string]: unknown
           * }} row - 当前产品行与销量字段
           * @returns {{style: object}} 包含 style 的单元格属性
           */
          cellProps: (row) => {
            const hot = row[COL_KEYS.SALES_QTY] > 800;

            return {
              style: {
                backgroundColor: hot ? '#fff1f0' : '#f9f0ff',
                fontWeight: hot ? '700' : '400',
              },
            };
          },
        };

      return c;
    });
  }

  if (opts.useColumnColSpan.value) {
    overridden = overridden.map((c) => {
      if (c.prop === COL_KEYS.INVENTORY_TOTAL)
        return {
          ...c,
          /**
           * 每五行在库存列起始位置横跨两列
           * @param {object} _ - 当前产品行，此回调不读取
           * @param {number} rowIndex - 当前行索引，从零开始
           * @returns {number} 横向合并列数
           */
          colSpan: (_, rowIndex) => (rowIndex % 5 === 0 ? 2 : 1),
        };

      if (c.prop === COL_KEYS.SUPPLIER)
        return {
          ...c,
          /**
           * 隐藏被库存列横向合并覆盖的供应商单元格
           * @param {object} _ - 当前产品行，此回调不读取
           * @param {number} rowIndex - 当前行索引，从零开始
           * @returns {number} 零表示被覆盖，其余行占一列
           */
          colSpan: (_, rowIndex) => (rowIndex % 5 === 0 ? 0 : 1),
        };

      return c;
    });
  }

  if (opts.useColumnRowSpan.value) {
    overridden = overridden.map((c) => {
      if (c.prop === COL_KEYS.SUPPLIER)
        return {
          ...c,
          /**
           * 每四行纵向合并前两行的供应商单元格
           * @param {object} _ - 当前产品行，此回调不读取
           * @param {number} rowIndex - 当前行索引，从零开始
           * @returns {number} 合并行数，零表示被上一行覆盖
           */
          rowSpan: (_, rowIndex) => {
            if (rowIndex % 4 === 0) return 2;

            if (rowIndex % 4 === 1) return 0;

            return 1;
          },
        };

      return c;
    });
  }

  if (opts.useMaxWidthCol.value || opts.useUnstableColResize?.value) {
    overridden = overridden.map((c) => {
      if (c.prop !== COL_KEYS.MODEL) return c;

      return {
        ...c,
        width: 220,
        maxWidth: 64,
        showOverflowTooltip: true,
        /**
         * 扩展型号文本以展示列宽限制与溢出提示
         * @param {object} _row - 当前产品行，此回调不读取
         * @param {object} _col - 当前列配置，此回调不读取
         * @param {string|null|undefined} val - 型号原值
         * @returns {string} 带规格说明的型号文本
         */
        formatter: (_row, _col, val) => `${val || '空型号'} 超长型号规格说明`,
      };
    });
  }

  if (opts.demoIndexOffset.value) {
    overridden = overridden.map((c) => {
      if (c.type === COL_TYPES.INDEX)
        return { ...c, index: opts.demoIndexOffset.value };

      return c;
    });
  }

  if (opts.useIndexAutoWidth?.value) {
    overridden = overridden.map((c) => {
      if (c.type !== COL_TYPES.INDEX) return c;

      const next = { ...c };

      delete next.width;

      return next;
    });
  }

  return applyColumnAdvancedOverrides(overridden, opts);
}

/**
 * 应用筛选菜单、受控排序、拖动表头与筛选模式覆盖
 * @param {Array<{
 *   prop?: string,
 *   children?: Array<object>,
 *   [key: string]: unknown
 * }>} result - 当前列配置，其他属性保留原值
 * @param {{
 *   showCustomFilterMenu: import('vue').Ref<boolean>,
 *   useFnFilterCol: import('vue').Ref<boolean>,
 *   useSortOrderCol: import('vue').Ref<boolean>,
 *   sortOrdersVal: import('vue').Ref<{[field: string]: 'ascending'|'descending'|false}>,
 *   useSortableOptions?: import('vue').Ref<boolean>,
 *   useCustomNextSortOrderCol: import('vue').Ref<boolean>,
 *   useFilterModeCol: import('vue').Ref<boolean>,
 *   filterModeVal: import('vue').Ref<string>
 * }} opts - 排序筛选与拖动选项
 * @param {Function} renderFilterMenu - 自定义筛选菜单渲染函数
 * @param {Function} customColumnSortOrder - 自定义下一排序方向函数
 * @returns {Array<{
 *   prop?: string,
 *   renderFilterMenu?: Function,
 *   filter?: Function,
 *   sortOrder?: 'ascending'|'descending'|false,
 *   renderHeader?: Function,
 *   sortable?: boolean,
 *   customNextSortOrder?: Function,
 *   filterMode?: string,
 *   [key: string]: unknown
 * }>} 覆盖行为后的列配置，保留原列的其他属性
 */
function applyColumnOverrides(
  result,
  opts,
  renderFilterMenu,
  customColumnSortOrder,
) {
  let overridden = result;

  // 自定义筛选菜单
  if (opts.showCustomFilterMenu.value) {
    overridden = overridden.map((c) => {
      if (c.prop === COL_KEYS.CATEGORY) return { ...c, renderFilterMenu };

      return c;
    });
  }

  // 函数式过滤列
  if (opts.useFnFilterCol.value) {
    overridden = overridden.map((c) => {
      if (c.prop === COL_KEYS.CATEGORY)
        return {
          ...c,
          /**
           * 按单个品类值筛选产品行
           * @param {string} value - 品类筛选值
           * @param {{
           *   category: string,
           *   [field: string]: unknown
           * }} row - 当前产品行与品类字段
           * @returns {boolean} 品类是否相同
           */
          filter: (value, row) => row[COL_KEYS.CATEGORY] === value,
        };

      return c;
    });
  }

  // sortOrder 受控列
  if (opts.useSortOrderCol.value) {
    overridden = mapColumnTree(overridden, (c) => {
      if (c.prop === COL_KEYS.RATING)
        return {
          ...c,
          sortOrder: opts.sortOrdersVal.value[COL_KEYS.RATING] || false,
        };

      return c;
    });
  }

  if (opts.useSortableOptions?.value) {
    overridden = mapColumnTree(overridden, (c) => {
      if (c.prop !== COL_KEYS.NAME) return c;

      return {
        ...c,
        /**
         * 渲染可作为列拖动手柄的产品名称表头
         * @returns {import('vue').VNode} 拖动手柄节点
         */
        renderHeader: () => <span class="site-drag-handle">产品名称</span>,
      };
    });
  }

  // customNextSortOrder
  if (opts.useCustomNextSortOrderCol.value) {
    overridden = overridden.map((c) => {
      if (c.prop === COL_KEYS.MARKET_SHARE)
        return {
          ...c,
          sortable: true,
          customNextSortOrder: customColumnSortOrder,
        };

      return c;
    });
  }

  // filterMode
  if (opts.useFilterModeCol.value) {
    overridden = overridden.map((c) => {
      if (c.prop === COL_KEYS.LOGISTICS_MODE)
        return { ...c, filterMode: opts.filterModeVal.value };

      return c;
    });
  }

  return overridden;
}

/**
 * 应用自定义表头、排序标记、枚举显示和提示文本示例
 * @param {Array<{
 *   prop?: string,
 *   children?: Array<object>,
 *   [key: string]: unknown
 * }>} result - 当前列配置，其他属性保留原值
 * @param {{
 *   useRenderHeaderCol: import('vue').Ref<boolean>,
 *   useRenderSorterCol: import('vue').Ref<boolean>,
 *   useOptionLabel: import('vue').Ref<boolean>,
 *   useJoinSeparator: import('vue').Ref<boolean>,
 *   joinSeparatorVal: import('vue').Ref<string>,
 *   useTooltipOptions?: import('vue').Ref<boolean>,
 *   tooltipPlacement?: import('vue').Ref<string>,
 *   [key: string]: unknown
 * }} opts - 表头、枚举和提示展示选项，样式与高级行为字段传递给后续覆盖步骤
 * @returns {Array<{
 *   prop?: string,
 *   renderHeader?: Function,
 *   renderSorter?: Function,
 *   formatter?: Function,
 *   optionLabel?: string,
 *   options?: Array<{
 *     value: string,
 *     label: string
 *   }>,
 *   joinSeparator?: string,
 *   width?: number,
 *   showOverflowTooltip?: boolean,
 *   [key: string]: unknown
 * }>} 合并展示和样式覆盖后的列配置，保留原列的其他属性
 */
function applyColumnPresentationOverrides(result, opts) {
  let overridden = result;

  // renderHeader 自定义表头
  if (opts.useRenderHeaderCol.value) {
    overridden = overridden.map((c) => {
      if (c.prop === COL_KEYS.SALES_QTY)
        return {
          ...c,
          /**
           * 渲染带主题色的销量表头
           * @returns {import('vue').VNode} 销量表头节点
           */
          renderHeader: () => (
            <span style="color:var(--site-accent);">【销量】</span>
          ),
        };

      return c;
    });
  }

  // renderSorter 自定义排序图标
  if (opts.useRenderSorterCol.value) {
    overridden = overridden.map((c) => {
      if (c.prop === COL_KEYS.SALES_QTY)
        return {
          ...c,
          /**
           * 以中文文本显示销量列的排序状态
           * @param {{order: 'ascending'|'descending'|false|null}} context - 排序渲染上下文
           * @param {'ascending'|'descending'|false|null} context.order - 当前排序方向
           * @returns {import('vue').VNode} 排序状态节点
           */
          renderSorter: ({ order }) => (
            <span class="site-custom-sorter">{sorterLabel(order)}</span>
          ),
        };

      return c;
    });
  }

  const categoryOptions = [
    { value: '家电', label: '家电·枚举' },
    { value: '数码', label: '数码·枚举' },
    { value: '家具', label: '家具·枚举' },
    { value: '服装', label: '服装·枚举' },
  ];

  // optionLabel + options 枚举映射（品类列在首屏）
  if (opts.useOptionLabel.value) {
    overridden = overridden.map((c) => {
      if (c.prop !== COL_KEYS.CATEGORY) return c;

      return {
        ...c,
        formatter: undefined,
        optionLabel: 'label',
        options: categoryOptions,
      };
    });
  }

  // joinSeparator：品类枚举后再拼一个固定项，分隔符直接出现在单元格里
  if (opts.useJoinSeparator.value) {
    const separator = opts.joinSeparatorVal.value || '、';

    overridden = overridden.map((c) => {
      if (c.prop !== COL_KEYS.CATEGORY) return c;

      /**
       * 将品类值转换为枚举标题，未匹配时保留原值
       * @param {string} value - 品类值
       * @returns {string} 品类显示文本
       */
      const labelOf = (value) =>
        categoryOptions.find((item) => item.value === value)?.label || value;

      return {
        ...c,
        optionLabel: 'label',
        options: categoryOptions,
        joinSeparator: separator,
        /**
         * 将品类枚举标题与附加项按配置分隔符连接
         * @param {{
         *   category: string,
         *   [field: string]: unknown
         * }} row - 当前产品行与品类字段
         * @returns {string} 拼接后的品类文本
         */
        formatter: (row) =>
          [labelOf(row[COL_KEYS.CATEGORY]), '附加项'].join(separator),
      };
    });
  }

  if (opts.useTooltipOptions?.value && opts.tooltipPlacement) {
    const placement = opts.tooltipPlacement.value;

    overridden = mapColumnTree(overridden, (c) => {
      if (c.prop !== COL_KEYS.NAME) return c;

      return {
        ...c,
        width: 72,
        showOverflowTooltip: true,
        /**
         * 扩展名称文本以展示提示位置
         * @param {object} _row - 当前产品行，此回调不读取
         * @param {object} _col - 当前列配置，此回调不读取
         * @param {string} val - 产品名称原值
         * @returns {string} 带提示位置说明的名称
         */
        formatter: (_row, _col, val) => `${val} · 提示在${placement}`,
      };
    });
  }

  return applyColumnStyleOverrides(overridden, opts);
}

/**
 * 将表头标题规范为配置对象并应用表头溢出提示开关
 * @param {Array<{
 *   prop?: string,
 *   label?: string|{title?: unknown},
 *   [key: string]: unknown
 * }>} result - 当前列配置，其他属性保留原值
 * @param {{showHeaderOverflowTooltip?: boolean|import('vue').Ref<boolean>}} opts - 表头溢出提示选项
 * @returns {Array<{
 *   prop?: string,
 *   label?: string|{
 *     title: unknown,
 *     showOverflowTooltip: boolean
 *   },
 *   [key: string]: unknown
 * }>} 应用表头提示后的列配置，未覆盖的列保留原配置
 */
function applyHeaderOverflowTooltip(result, opts) {
  if (opts.showHeaderOverflowTooltip === undefined) return result;

  const show =
    opts.showHeaderOverflowTooltip.value ?? opts.showHeaderOverflowTooltip;

  return result.map((c) => {
    if (!c.prop && !c.label) return c;

    const rawLabel = c.label;

    const labelText =
      typeof rawLabel === 'string' ? rawLabel : (rawLabel?.title ?? rawLabel);

    return {
      ...c,
      label: {
        title: labelText,
        showOverflowTooltip: show,
      },
    };
  });
}

/**
 * 组合列模板与功能覆盖，最终配置弹性列和可调整列宽范围
 * @param {{
 *   useMultiHeader: import('vue').Ref<boolean>,
 *   useCustomRender: import('vue').Ref<boolean>,
 *   useFixedColumns: import('vue').Ref<boolean>,
 *   useEditable: import('vue').Ref<boolean>,
 *   useRadio: import('vue').Ref<boolean>,
 *   useSelection: import('vue').Ref<boolean>,
 *   useTreeData: import('vue').Ref<boolean>,
 *   useExpand: import('vue').Ref<boolean>,
 *   useConditionalCol: import('vue').Ref<boolean>,
 *   useImportanceSorter: import('vue').Ref<boolean>,
 *   useSortByCol: import('vue').Ref<boolean>,
 *   useSortMethodCol: import('vue').Ref<boolean>,
 *   useFilterFnColDynamic: import('vue').Ref<boolean>,
 *   useColumnReadonly: import('vue').Ref<boolean>,
 *   useEllipsis: import('vue').Ref<boolean>,
 *   ellipsisLineClamp: import('vue').Ref<number>,
 *   ellipsisSuffixCount: import('vue').Ref<number>,
 *   tooltipEffect: import('vue').Ref<string>,
 *   useColumnCellProps: import('vue').Ref<boolean>,
 *   useColumnColSpan: import('vue').Ref<boolean>,
 *   useColumnRowSpan: import('vue').Ref<boolean>,
 *   useMaxWidthCol: import('vue').Ref<boolean>,
 *   useUnstableColResize?: import('vue').Ref<boolean>,
 *   useIndexAutoWidth?: import('vue').Ref<boolean>,
 *   demoIndexOffset: import('vue').Ref<number>,
 *   showCustomFilterMenu: import('vue').Ref<boolean>,
 *   useFnFilterCol: import('vue').Ref<boolean>,
 *   useSortOrderCol: import('vue').Ref<boolean>,
 *   sortOrdersVal: import('vue').Ref<{[field: string]: 'ascending'|'descending'|false}>,
 *   useSortableOptions?: import('vue').Ref<boolean>,
 *   useCustomNextSortOrderCol: import('vue').Ref<boolean>,
 *   useFilterModeCol: import('vue').Ref<boolean>,
 *   filterModeVal: import('vue').Ref<string>,
 *   useRenderHeaderCol: import('vue').Ref<boolean>,
 *   useRenderSorterCol: import('vue').Ref<boolean>,
 *   useOptionLabel: import('vue').Ref<boolean>,
 *   useJoinSeparator: import('vue').Ref<boolean>,
 *   joinSeparatorVal: import('vue').Ref<string>,
 *   useTooltipOptions?: import('vue').Ref<boolean>,
 *   tooltipPlacement?: import('vue').Ref<string>,
 *   showHeaderOverflowTooltip?: boolean|import('vue').Ref<boolean>,
 *   useColumnResize?: import('vue').Ref<boolean>,
 *   resizeColumnKeys?: import('vue').Ref<Array<string>>
 * }} opts - 列功能的响应式选项，包含各覆盖步骤实际读取的字段
 * @param {Function} renderFilterMenu - 自定义筛选菜单渲染函数
 * @param {Function} customColumnSortOrder - 自定义下一排序方向函数
 * @param {number} extraColumnCount - 横向虚拟滚动示例追加的列数
 * @returns {Array<{
 *   type?: string,
 *   prop?: string,
 *   label?: string|object,
 *   children?: Array<object>,
 *   width?: number,
 *   minWidth?: number,
 *   maxWidth?: number,
 *   flex?: number,
 *   fixed?: boolean|string,
 *   resizable?: boolean,
 *   [key: string]: unknown
 * }>} 可直接绑定表格的最终列配置，保留各管线步骤添加的行为属性
 */
export function runColumnPipeline(
  opts,
  renderFilterMenu,
  customColumnSortOrder,
  extraColumnCount,
) {
  let result = selectBaseColumns(opts);

  if (extraColumnCount > 0)
    result = appendExtraColumns(result, extraColumnCount);

  result = applyFixedColumns(result, opts);

  result = applyEditableColumns(result, opts);
  result = filterColumnTypes(result, opts);

  let final = applyColumnPresentationOverrides(
    applyColumnOverrides(result, opts, renderFilterMenu, customColumnSortOrder),
    opts,
  );

  final = applyHeaderOverflowTooltip(final, opts);

  const flexProp =
    opts.useFixedColumns.value && !opts.useMultiHeader.value
      ? COL_KEYS.SERVICE_STATION
      : COL_KEYS.NAME;

  final = mapColumnTree(final, (c) =>
    c.prop === flexProp && !c.fixed
      ? { ...c, width: undefined, minWidth: c.width || 80, flex: 1 }
      : c,
  );

  if (opts.useColumnResize && !opts.useColumnResize.value) {
    final = mapColumnTree(final, (c) => ({ ...c, resizable: false }));
  } else if (opts.resizeColumnKeys?.value) {
    const keys = new Set(opts.resizeColumnKeys.value);

    final = mapColumnTree(final, (c) => ({
      ...c,
      resizable: keys.has(c.prop ?? c.type),
    }));
  } else {
    let lastColumn = final[final.length - 1];

    while (lastColumn?.children?.length) {
      lastColumn = lastColumn.children[lastColumn.children.length - 1];
    }

    final = mapColumnTree(final, (c) =>
      c === lastColumn ? { ...c, resizable: false } : c,
    );
  }

  return final;
}
