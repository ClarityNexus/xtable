import { COL_KEYS } from '../constants/column-keys';

const CATEGORIES = ['家电', '数码', '家具', '服装'];

const SUPPLIERS = ['美的供应链', '海尔智家', '格力电器', 'TCL集团'];

const LOGISTICS = ['公路', '铁路', '空运', '海运'];

const LINES = ['A线', 'B线', 'C线', 'D线'];

const ADVS = ['线上', '线下', '直播', '社交'];

const TAXES = [3, 6, 9, 13];

const SETTLEMENTS = [30, 60, 90, 120];

const WARRANTIES = [12, 24, 36, 60];

const STATIONS = ['北京', '上海', '广州', '深圳', '成都', '武汉'];

const STATUSES = ['启用', '禁用', '草稿'];

const CREDITS = ['AAA', 'AA', 'A', 'BBB'];

const REGIONS = ['华东', '华南', '华北'];

const PIVOT_CATEGORIES = ['空调', '冰箱'];

/**
 * 生成从零开始且小于上限的随机整数
 * @param {number} max - 随机整数上限
 * @returns {number} 随机整数
 */
function rng(max) {
  return Math.floor(Math.random() * max);
}

/**
 * 生成保留两位小数的随机值
 * @param {number} max - 随机值上限
 * @returns {number} 随机值
 */
function frng(max) {
  return Math.round(Math.random() * max * 100) / 100;
}

/**
 * 为日期数字补前导零
 * @param {number} n - 月份或日期
 * @returns {string} 日期文本
 */
function pad2(n) {
  return n < 10 ? `0${n}` : `${n}`;
}

/**
 * 写入省略/换行演示用的产品名称（精简模式也保留，便于虚拟滚动大数据下演示 suffixCount）
 * @param {object} item - 已有核心字段的行
 * @param {number} rowType - index % 12
 */
function applyNameOverflowDemo(item, rowType) {
  if (rowType === 0)
    item[COL_KEYS.NAME] =
      `${item[COL_KEYS.NAME]}(超长名称-含完整规格型号及详细描述信息)`;

  if (rowType === 2)
    item[COL_KEYS.NAME] =
      `${item[COL_KEYS.NAME]}\n型号:${item[COL_KEYS.MODEL]}\n品类:${item[COL_KEYS.CATEGORY]}`;
}

/**
 * 补齐演示用扩展字段与供应商多行特例（非精简模式）
 * @param {object} item - 已有核心字段的行
 * @param {number} index - 从零开始的行索引
 * @param {number} rem4 - index % 4
 * @param {number} rowType - index % 12
 */
function enrichFullRow(item, index, rem4, rowType) {
  Object.assign(item, {
    supplierContact: `联系人${(index % 10) + 1}`,
    supplierPhone: `138${String(10000000 + index).slice(0, 8)}`,
    returnRate: frng(5),
    satisfaction: rng(20) + 80,
    productionDate: `2026-${pad2(rng(12) + 1)}-${pad2(rng(28) + 1)}`,
    batchNo: `BATCH-${20260000 + index}`,
    productionLine: LINES[rem4],
    defectRate: frng(3),
    packageWeight: frng(5),
    packageVolume: frng(2),
    competitorPrice: Math.floor(Math.random() * 10000) / 100,
    promotionBudget: rng(50000),
    advChannel: ADVS[rem4],
    taxRate: TAXES[rem4],
    discountRate: rng(30),
    settlementPeriod: SETTLEMENTS[rem4],
    warrantyMonths: WARRANTIES[rem4],
    repairRate: frng(2),
    firstFixRate: rng(20) + 75,
    _rowType: rowType,
  });

  if (rowType === 1)
    item[COL_KEYS.SUPPLIER] =
      `${item[COL_KEYS.SUPPLIER]}\n电话:${item.supplierPhone}\n联系人:${item.supplierContact}`;
}

/**
 * 生成产品示例行；批量生成时仅填充实际使用的扩展字段
 * @param {number} index - 从零开始的行索引
 * @param {number} [extraFieldCount] - 扩展字段数量
 * @param {boolean} [compact] - 大数据量时使用精简字段，降低内存峰值
 * @returns {object} 包含业务指标和长文本场景的产品记录
 */
export function makeRow(index, extraFieldCount = 150, compact = false) {
  const row = index + 1;

  const rem4 = index % 4;

  const salesAmt = Math.floor(Math.random() * 500000) / 100;

  const costAmt = Math.floor(Math.random() * 300000) / 100;

  const warehouseN = rng(500);

  const warehouseS = rng(300);

  const warehouseE = rng(200);

  const salesQty = rng(1000);

  const planQty = rng(800);

  const profitAmt = salesAmt - costAmt;

  /** @type {object} */
  const item = {
    [COL_KEYS.ID]: row,
    [COL_KEYS.NAME]: `产品${row}`,
    [COL_KEYS.MODEL]: index % 6 === 5 ? '' : `M-${1000 + index}`,
    [COL_KEYS.CATEGORY]: CATEGORIES[rem4],
    [COL_KEYS.SALES_QTY]: salesQty,
    [COL_KEYS.PLAN_QTY]: planQty,
    [COL_KEYS.SALES_AMT]: salesAmt,
    [COL_KEYS.COST_AMT]: costAmt,
    warehouseN,
    warehouseS,
    warehouseE,
    [COL_KEYS.INVENTORY_TOTAL]: warehouseN + warehouseS + warehouseE,
    [COL_KEYS.SUPPLIER]: SUPPLIERS[rem4],
    [COL_KEYS.RATING]: rng(5) + 1,
    reviewCount: rng(5000),
    [COL_KEYS.LOGISTICS_MODE]: LOGISTICS[rem4],
    [COL_KEYS.TRANSPORT_DAYS]: rng(15) + 1,
    [COL_KEYS.MARKET_SHARE]: frng(30),
    [COL_KEYS.CREDIT_LEVEL]: CREDITS[rem4],
    [COL_KEYS.SERVICE_STATION]: STATIONS[index % 6],
    [COL_KEYS.STATUS]: STATUSES[index % 3],
    qtyDiff: salesQty - planQty,
    [COL_KEYS.PROFIT_AMT]: profitAmt,
    profitRate:
      salesAmt > 0 ? Math.round((profitAmt / salesAmt) * 10000) / 100 : 0,
  };

  const rowType = index % 12;

  if (!compact) enrichFullRow(item, index, rem4, rowType);

  // 名称溢出文案与是否精简无关，避免虚拟滚动大数据下 suffixCount 无演示样本
  applyNameOverflowDemo(item, rowType);

  for (let i = 0; i < extraFieldCount; i += 1) {
    item[`_ext_${i}`] = rng(10000);
  }

  return item;
}

/**
 * 按全局索引生成一批平铺、树形、懒加载或可重复的透视明细
 * @param {{mode?: string, extraFieldCount?: number, compact?: boolean}} options - 数据模式、扩展字段与精简开关
 * @param {number} start - 批次起始索引，树形模式按父节点计数
 * @param {number} length - 批次行数
 * @returns {object[]} 当前批次的记录
 */
export function generateRows(options, start, length) {
  const { mode = 'flat', extraFieldCount = 0, compact = false } = options;

  const rows = new Array(length);

  for (let i = 0; i < length; i += 1) {
    const index = start + i;

    if (mode === 'pivot') {
      rows[i] = {
        id: index + 1,
        region: REGIONS[Math.floor(index / 32) % 3],
        category: PIVOT_CATEGORIES[Math.floor(index / 16) % 2],
        quarter: `Q${(Math.floor(index / 4) % 4) + 1}`,
        date: new Date(
          Date.UTC(
            2025 + (index % 2),
            Math.floor(index / 4) % 12,
            (index % 28) + 1,
          ),
        )
          .toISOString()
          .slice(0, 10),
        amount: 1000 + ((index * 137) % 9000),
        quantity: 1 + ((index * 7) % 30),
      };
    } else {
      rows[i] = makeRow(
        mode === 'tree' ? index * 4 : index,
        extraFieldCount,
        compact,
      );
      if (mode === 'tree') {
        rows[i].children = Array.from({ length: 3 }, (_, childIndex) => {
          const child = makeRow(
            index * 4 + childIndex + 1,
            extraFieldCount,
            compact,
          );

          child.id = `child-${child.id}`;

          return child;
        });
      } else if (mode === 'lazy') {
        rows[i].hasChildren = true;
        rows[i].children = [];
      }
    }
  }

  return rows;
}
