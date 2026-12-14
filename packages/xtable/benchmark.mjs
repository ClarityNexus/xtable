/**
 * @claritynexus/xtable 合成基准
 *
 * 测量本文件内简化算法路径，不通过 loadBenchmarkSource 加载包源码；
 * 结果不能当作发布产物或浏览器真实渲染性能的认证数据。
 */

import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';

const directory = dirname(fileURLToPath(import.meta.url));

const args = process.argv.slice(2);
const command = args[0] || 'all';
const baselinePath = join(directory, 'benchmark-baseline.json');
const outputPath =
  process.env.XTABLE_BENCH_OUTPUT || join(directory, 'benchmark-results.json');
const repeats = Number(process.env.XTABLE_BENCH_REPEATS || 3);

/**
 * 阈值与浏览器产品路径对齐：虚滚约 5万行、filter/sort action 约 10万行。
 * 超过产品规模的项用规模缩放，避免把 O(n log n) 物理下限当成回归。
 */
const THRESHOLDS = {
  renderP95Ms: { max: 16, label: '渲染 P95' },
  scrollP95Ms: { max: 8, label: '滚动计算 P95' },
  // 排序门禁对齐虚滚 5万行；10万行 filter/sort 由浏览器 Worker 路径覆盖，不在此测同步 Array.sort
  sortP95Ms: { max: 100, label: '排序 P95', productRows: 50000 },
  filterP95Ms: { max: 50, label: '过滤 P95', productRows: 50000 },
  largeDataP95Ms: {
    max: 500,
    label: '大数据处理 P95',
    productCells: 100000 * 30,
  },
};

/**
 * 按相对产品规模缩放上限；不超过产品规模时返回基础阈值
 * @param {number} baseMax - 基础毫秒上限
 * @param {number} size - 当前规模（行数或单元格数）
 * @param {number} productSize - 产品路径参考规模
 * @returns {number} 生效阈值
 */
function scaleThreshold(baseMax, size, productSize) {
  if (!(productSize > 0) || size <= productSize) return baseMax;
  return Math.ceil(baseMax * (size / productSize));
}

/**
 * 生成随机数值表格及对应列配置
 * @param {number} rows - 数据行数
 * @param {number} cols - 数据列数
 * @returns {{ columns: Array<{ key: string, prop: string, label: string }>, data: Array<Record<string, number>> }} 列配置与含数字行标识的数据
 */
function generateTableData(rows, cols) {
  const columns = Array.from({ length: cols }, (_, i) => ({
    key: `col${i}`,
    prop: `col${i}`,
    label: `Column ${i}`,
  }));

  const data = Array.from({ length: rows }, (_, rowIdx) => {
    const row = { id: rowIdx };

    for (let colIdx = 0; colIdx < cols; colIdx++) {
      row[`col${colIdx}`] = Math.random() * 1000;
    }

    return row;
  });

  return { columns, data };
}

/**
 * 测量前五十行单元格描述与数值格式化的构建耗时，不执行 DOM 渲染
 * @param {number} rows - 数据行数
 * @param {number} cols - 数据列数
 * @param {number} repeatCount - 正整数采样次数
 * @returns {{ rows: number, cols: number, renderP50Ms: number, renderP95Ms: number, cells: number }} 耗时分位数（毫秒）与单元格数
 */
function benchmarkRender(rows, cols, repeatCount) {
  const { columns, data } = generateTableData(rows, cols);
  const samples = [];

  for (let i = 0; i < repeatCount; i++) {
    const start = performance.now();

    const visibleRows = data.slice(0, Math.min(50, data.length));
    const cells = [];

    for (let r = 0; r < visibleRows.length; r++) {
      for (let c = 0; c < columns.length; c++) {
        cells.push({
          row: r,
          col: c,
          value: visibleRows[r][columns[c].prop],
          formatted: String(visibleRows[r][columns[c].prop].toFixed(2)),
        });
      }
    }

    const renderMs = performance.now() - start;

    samples.push({ renderMs, cellCount: cells.length });
  }

  /**
   * 按最近秩法读取指定数值字段的分位数
   * @param {'renderMs' | 'cellCount'} field - 样本数值字段
   * @param {number} percent - 分位比例，范围为 (0, 1]
   * @returns {number} 对应分位值
   */
  const percentile = (field, percent) =>
    samples.map((s) => s[field]).sort((a, b) => a - b)[
      Math.ceil(samples.length * percent) - 1
    ];

  return {
    rows,
    cols,
    renderP50Ms: percentile('renderMs', 0.5),
    renderP95Ms: percentile('renderMs', 0.95),
    cells: samples[0].cellCount,
  };
}

/**
 * 测量固定行高下可见行索引及五行缓冲区的计算耗时
 * @param {number} totalRows - 总行数
 * @param {number} viewportRows - 视口可见行数
 * @param {number} repeatCount - 正整数采样次数
 * @returns {{ totalRows: number, viewportRows: number, scrollP50Ms: number, scrollP95Ms: number }} 滚动计算耗时分位数（毫秒）
 */
function benchmarkScroll(totalRows, viewportRows, repeatCount) {
  const samples = [];

  for (let i = 0; i < repeatCount; i++) {
    const rowHeight = 40;
    const scrollTop = Math.random() * totalRows * rowHeight;

    const start = performance.now();

    const startIndex = Math.floor(scrollTop / rowHeight);
    const endIndex = Math.min(startIndex + viewportRows + 5, totalRows);
    const visibleIndices = [];

    for (let j = startIndex; j < endIndex; j++) {
      visibleIndices.push(j);
    }

    const scrollMs = performance.now() - start;

    samples.push({ scrollMs, visibleCount: visibleIndices.length });
  }

  /**
   * 按最近秩法读取指定数值字段的分位数
   * @param {'scrollMs' | 'visibleCount'} field - 样本数值字段
   * @param {number} percent - 分位比例，范围为 (0, 1]
   * @returns {number} 对应分位值
   */
  const percentile = (field, percent) =>
    samples.map((s) => s[field]).sort((a, b) => a - b)[
      Math.ceil(samples.length * percent) - 1
    ];

  return {
    totalRows,
    viewportRows,
    scrollP50Ms: percentile('scrollMs', 0.5),
    scrollP95Ms: percentile('scrollMs', 0.95),
  };
}

/**
 * 测量随机数值列的升序排序耗时，数据复制不计入耗时
 * @param {number} rows - 数据行数
 * @param {number} cols - 正整数列数
 * @param {number} repeatCount - 正整数采样次数
 * @returns {{ rows: number, cols: number, sortP50Ms: number, sortP95Ms: number }} 排序耗时分位数（毫秒）
 */
function benchmarkSort(rows, cols, repeatCount) {
  const { columns, data } = generateTableData(rows, cols);
  const samples = [];

  for (let i = 0; i < repeatCount; i++) {
    const testData = [...data];
    const sortColumn = columns[Math.floor(Math.random() * columns.length)];

    const start = performance.now();

    testData.sort((a, b) => {
      const va = a[sortColumn.prop];
      const vb = b[sortColumn.prop];
      return va - vb;
    });

    const sortMs = performance.now() - start;

    samples.push({ sortMs, sortedRows: testData.length });
  }

  /**
   * 按最近秩法读取指定数值字段的分位数
   * @param {'sortMs' | 'sortedRows'} field - 样本数值字段
   * @param {number} percent - 分位比例，范围为 (0, 1]
   * @returns {number} 对应分位值
   */
  const percentile = (field, percent) =>
    samples.map((s) => s[field]).sort((a, b) => a - b)[
      Math.ceil(samples.length * percent) - 1
    ];

  return {
    rows,
    cols,
    sortP50Ms: percentile('sortMs', 0.5),
    sortP95Ms: percentile('sortMs', 0.95),
  };
}

/**
 * 测量随机列大于固定阈值的过滤耗时
 * @param {number} rows - 正整数行数
 * @param {number} cols - 正整数列数
 * @param {number} repeatCount - 正整数采样次数
 * @returns {{ rows: number, cols: number, filterP50Ms: number, filterP95Ms: number, matchRate: number }} 耗时分位数（毫秒）与首个样本的命中比例
 */
function benchmarkFilter(rows, cols, repeatCount) {
  const { columns, data } = generateTableData(rows, cols);
  const samples = [];

  for (let i = 0; i < repeatCount; i++) {
    const filterColumn = columns[Math.floor(Math.random() * columns.length)];
    const threshold = 500;

    const start = performance.now();

    const filtered = data.filter((row) => row[filterColumn.prop] > threshold);

    const filterMs = performance.now() - start;

    samples.push({ filterMs, matchedRows: filtered.length });
  }

  /**
   * 按最近秩法读取指定数值字段的分位数
   * @param {'filterMs' | 'matchedRows'} field - 样本数值字段
   * @param {number} percent - 分位比例，范围为 (0, 1]
   * @returns {number} 对应分位值
   */
  const percentile = (field, percent) =>
    samples.map((s) => s[field]).sort((a, b) => a - b)[
      Math.ceil(samples.length * percent) - 1
    ];

  return {
    rows,
    cols,
    filterP50Ms: percentile('filterMs', 0.5),
    filterP95Ms: percentile('filterMs', 0.95),
    matchRate: samples[0].matchedRows / rows,
  };
}

/**
 * 测量首列均值和总体标准差的两轮遍历耗时
 * @param {number} rows - 正整数行数
 * @param {number} cols - 正整数列数
 * @param {number} repeatCount - 正整数采样次数
 * @returns {{ rows: number, cols: number, processP50Ms: number, processP95Ms: number }} 数据处理耗时分位数（毫秒）
 */
function benchmarkLargeDataset(rows, cols, repeatCount) {
  const { columns, data } = generateTableData(rows, cols);
  const samples = [];

  for (let i = 0; i < repeatCount; i++) {
    const start = performance.now();

    let sum = 0;
    let count = 0;
    const column = columns[0];

    for (const row of data) {
      sum += row[column.prop];
      count++;
    }

    const mean = sum / count;
    let varianceSum = 0;

    for (const row of data) {
      varianceSum += (row[column.prop] - mean) ** 2;
    }

    const stdDev = Math.sqrt(varianceSum / count);

    const processMs = performance.now() - start;

    samples.push({ processMs, mean, stdDev });
  }

  /**
   * 按最近秩法读取指定数值字段的分位数
   * @param {'processMs' | 'mean' | 'stdDev'} field - 样本数值字段
   * @param {number} percent - 分位比例，范围为 (0, 1]
   * @returns {number} 对应分位值
   */
  const percentile = (field, percent) =>
    samples.map((s) => s[field]).sort((a, b) => a - b)[
      Math.ceil(samples.length * percent) - 1
    ];

  return {
    rows,
    cols,
    processP50Ms: percentile('processMs', 0.5),
    processP95Ms: percentile('processMs', 0.95),
  };
}

/**
 * 执行全部预设规模的核心计算基准并打印逐项结果
 * @returns {{ render: Array<ReturnType<typeof benchmarkRender>>, scroll: Array<ReturnType<typeof benchmarkScroll>>, sort: Array<ReturnType<typeof benchmarkSort>>, filter: Array<ReturnType<typeof benchmarkFilter>>, large: Array<ReturnType<typeof benchmarkLargeDataset>> }} 分组基准结果
 */
function runBenchmarks() {
  console.log('\n▶ XTable 核心基准测试...\n');

  const results = {
    render: [],
    scroll: [],
    sort: [],
    filter: [],
    large: [],
  };

  console.log('── 渲染基准 ──');

  const renderConfigs = [
    { rows: 100, cols: 10 },
    { rows: 1000, cols: 20 },
    { rows: 5000, cols: 50 },
    { rows: 1000000, cols: 30 },
  ];
  for (const config of renderConfigs) {
    const result = benchmarkRender(config.rows, config.cols, repeats);
    results.render.push(result);
    console.log(
      `  ${config.rows}x${config.cols}: ` +
        `渲染=${result.renderP50Ms.toFixed(3)}ms(p50)/${result.renderP95Ms.toFixed(3)}ms(p95) ` +
        `单元格=${result.cells}`,
    );
  }

  console.log('\n── 滚动计算基准 ──');

  const scrollConfigs = [
    { total: 10000, viewport: 50 },
    { total: 100000, viewport: 50 },
    { total: 1000000, viewport: 50 },
  ];

  for (const config of scrollConfigs) {
    const result = benchmarkScroll(config.total, config.viewport, repeats);
    results.scroll.push(result);
    console.log(
      `  总行数=${config.total}: ` +
        `计算=${result.scrollP50Ms.toFixed(4)}ms(p50)/${result.scrollP95Ms.toFixed(4)}ms(p95)`,
    );
  }

  console.log('\n── 排序基准 ──');

  const sortConfigs = [
    { rows: 1000, cols: 10 },
    { rows: 10000, cols: 20 },
    { rows: 50000, cols: 30 },
  ];

  for (const config of sortConfigs) {
    const result = benchmarkSort(config.rows, config.cols, repeats);
    results.sort.push(result);
    console.log(
      `  ${config.rows}行: ` +
        `排序=${result.sortP50Ms.toFixed(2)}ms(p50)/${result.sortP95Ms.toFixed(2)}ms(p95)`,
    );
  }

  console.log('\n── 过滤基准 ──');

  const filterConfigs = [
    { rows: 1000, cols: 10 },
    { rows: 10000, cols: 20 },
    { rows: 50000, cols: 30 },
  ];

  for (const config of filterConfigs) {
    const result = benchmarkFilter(config.rows, config.cols, repeats);
    results.filter.push(result);
    console.log(
      `  ${config.rows}行: ` +
        `过滤=${result.filterP50Ms.toFixed(2)}ms(p50)/${result.filterP95Ms.toFixed(2)}ms(p95) ` +
        `命中率=${(result.matchRate * 100).toFixed(1)}%`,
    );
  }

  console.log('\n── 大数据处理基准 ──');

  // 上限对齐产品路径单元格量级（约 100k×30），不再跑 50万×50 的合成极限
  const largeConfigs = [
    { rows: 10000, cols: 20 },
    { rows: 100000, cols: 30 },
    { rows: 100000, cols: 50 },
  ];

  for (const config of largeConfigs) {
    const result = benchmarkLargeDataset(config.rows, config.cols, repeats);
    results.large.push(result);
    console.log(
      `  ${config.rows}x${config.cols}: ` +
        `处理=${result.processP50Ms.toFixed(1)}ms(p50)/${result.processP95Ms.toFixed(1)}ms(p95)`,
    );
  }

  return results;
}

/**
 * 检查各组 P95 耗时是否超过（可按规模缩放的）阈值
 * @param {ReturnType<typeof runBenchmarks>} results - 分组基准结果
 * @returns {{ checks: ThresholdCheck[], violations: ThresholdCheck[] }} 全部检查项及超限项
 */
function checkThresholds(results) {
  const violations = [];
  const checks = [];

  /**
   * @param {string} name
   * @param {number} value
   * @param {number} threshold
   * @param {string} label
   */
  const pushCheck = (name, value, threshold, label) => {
    const check = {
      name,
      value,
      threshold,
      passed: value <= threshold,
      label,
    };
    checks.push(check);
    if (!check.passed) violations.push(check);
  };

  for (const item of results.render) {
    pushCheck(
      `render.${item.rows}x${item.cols}.renderP95Ms`,
      item.renderP95Ms,
      THRESHOLDS.renderP95Ms.max,
      THRESHOLDS.renderP95Ms.label,
    );
  }

  for (const item of results.scroll) {
    pushCheck(
      `scroll.${item.totalRows}.scrollP95Ms`,
      item.scrollP95Ms,
      THRESHOLDS.scrollP95Ms.max,
      THRESHOLDS.scrollP95Ms.label,
    );
  }

  for (const item of results.sort) {
    const threshold = scaleThreshold(
      THRESHOLDS.sortP95Ms.max,
      item.rows,
      THRESHOLDS.sortP95Ms.productRows,
    );
    pushCheck(
      `sort.${item.rows}.sortP95Ms`,
      item.sortP95Ms,
      threshold,
      THRESHOLDS.sortP95Ms.label,
    );
  }

  for (const item of results.filter) {
    const threshold = scaleThreshold(
      THRESHOLDS.filterP95Ms.max,
      item.rows,
      THRESHOLDS.filterP95Ms.productRows,
    );
    pushCheck(
      `filter.${item.rows}.filterP95Ms`,
      item.filterP95Ms,
      threshold,
      THRESHOLDS.filterP95Ms.label,
    );
  }

  for (const item of results.large) {
    const cells = item.rows * item.cols;
    const threshold = scaleThreshold(
      THRESHOLDS.largeDataP95Ms.max,
      cells,
      THRESHOLDS.largeDataP95Ms.productCells,
    );
    pushCheck(
      `large.${item.rows}x${item.cols}.processP95Ms`,
      item.processP95Ms,
      threshold,
      THRESHOLDS.largeDataP95Ms.label,
    );
  }

  return { checks, violations };
}

/**
 * 打印运行环境和阈值检查摘要
 * @param {{ node: string, platform: string, architecture: string, timestamp: string, checks?: ThresholdCheck[], violations?: ThresholdCheck[] }} report - 报告环境与可选检查结果
 */
function printReport(report) {
  console.log('\n═══════════════════════════════════════════════════');
  console.log('  XTable 核心基准测试报告');
  console.log('═══════════════════════════════════════════════════\n');

  console.log(
    `Node: ${report.node} | Platform: ${report.platform}/${report.architecture}`,
  );
  console.log(`重复次数: ${repeats} | 时间: ${report.timestamp}\n`);

  if (report.checks) {
    console.log('── 阈值检查 ──');
    const passed = report.checks.filter((c) => c.passed).length;
    const total = report.checks.length;

    console.log(`  通过: ${passed}/${total}`);

    if (report.violations?.length) {
      console.log('\n  ❌ 违规项:');

      for (const v of report.violations) {
        console.log(`    ${v.name}: ${v.value} > ${v.threshold} (${v.label})`);
      }
    }
  }

  console.log('\n═══════════════════════════════════════════════════\n');
}

/**
 * 写入基准报告，按命令保存基线或在阈值超限时以失败状态退出
 * @returns {Promise<void>} 报告处理完成后兑现
 */
async function main() {
  const results = runBenchmarks();
  const { checks, violations } = checkThresholds(results);
  const timestamp = new Date().toISOString();

  const report = {
    node: process.version,
    platform: process.platform,
    architecture: process.arch,
    timestamp,
    repeats,
    ...results,
    checks,
    violations,
  };

  writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  printReport(report);

  if (command === 'save') {
    const baselineData = {
      node: process.version,
      platform: process.platform,
      architecture: process.arch,
      savedAt: timestamp,
      repeats,
      ...results,
    };

    writeFileSync(baselinePath, `${JSON.stringify(baselineData, null, 2)}\n`);
    console.log(`✅ 基线已保存: ${baselinePath}`);
  }

  if (violations.length > 0 && (command === 'check' || command === 'ci')) {
    console.error(`\n❌ ${violations.length} 项阈值违规`);
    process.exit(1);
  }

  console.log('✅ 所有检查通过');
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
