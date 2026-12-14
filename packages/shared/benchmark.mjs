import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import assert from 'node:assert/strict';
import { shallowRef, createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { loadBenchmarkSource } from '@claritynexus/devkit/benchmark-source';

const { FenwickTree } = await loadBenchmarkSource(
  new URL('./src/utils/fenwick-tree.js', import.meta.url),
);
const { useRowVirtual } = await loadBenchmarkSource(
  new URL('./src/hooks/use-virtual-scroll/use-row-virtual.js', import.meta.url),
);
const { formatNumber } = await loadBenchmarkSource(
  new URL('./src/utils/number-format.js', import.meta.url),
);
const implementation = 'owner-source-v1';

const directory = dirname(fileURLToPath(import.meta.url));

const args = process.argv.slice(2);
const command = args[0] || 'all';
const baselinePath =
  process.env.SHARED_BENCH_BASELINE ||
  join(directory, 'benchmark-baseline.json');
const outputPath =
  process.env.SHARED_BENCH_OUTPUT || join(directory, 'benchmark-results.json');
const repeats = Number(process.env.SHARED_BENCH_REPEATS || 3);
assert.ok(
  Number.isSafeInteger(repeats) && repeats > 0,
  'SHARED_BENCH_REPEATS must be a positive integer',
);

const THRESHOLDS = {
  fenwickBuildP95Ms: { max: 100, label: 'FenwickTree 构建 P95' },
  fenwickQueryP95Ms: { max: 1, label: 'FenwickTree 查询 P95' },
  virtualScrollP95Ms: { max: 16, label: '虚拟滚动计算 P95' },
  measureTextP95Ms: { max: 5, label: '文本测量 P95' },
  formatNumberP95Ms: { max: 0.1, label: '数字格式化 P95' },
};

/**
 * 测量树状数组构建及最多一千次前缀和查询的平均查询耗时
 * @param {number} size - 正整数数组长度
 * @param {number} repeatCount - 正整数采样次数
 * @returns {{ size: number, buildP50Ms: number, buildP95Ms: number, queryP50Ms: number, queryP95Ms: number, checksum: number }} 耗时分位数（毫秒）及首个样本的查询校验和
 */
function benchmarkFenwickTree(size, repeatCount) {
  const samples = [];

  for (let i = 0; i < repeatCount; i++) {
    global.gc?.();
    const data = new Float64Array(size);
    for (let j = 0; j < size; j++) data[j] = (j % 100) + 1;

    const start = performance.now();

    const tree = new FenwickTree(size);
    tree.rebuild(data);

    const buildMs = performance.now() - start;

    const queryStart = performance.now();
    let sum = 0;
    for (let j = 0; j < Math.min(1000, size); j++) {
      sum += tree.query(j + 1);
    }
    const queryMs = (performance.now() - queryStart) / Math.min(1000, size);
    let prefix = 0;
    let expected = 0;
    for (let j = 0; j < Math.min(1000, size); j++) {
      prefix += data[j];
      expected += prefix;
    }
    assert.equal(sum, expected);
    assert.equal(
      tree.query(size),
      data.reduce((total, value) => total + value, 0),
    );

    samples.push({ buildMs, queryMs, checksum: sum });
  }

  /**
   * 按最近秩法读取指定数值字段的分位数
   * @param {'buildMs' | 'queryMs' | 'checksum'} field - 样本数值字段
   * @param {number} percent - 分位比例，范围为 (0, 1]
   * @returns {number} 对应分位值
   */
  const percentile = (field, percent) =>
    samples.map((s) => s[field]).sort((a, b) => a - b)[
      Math.ceil(samples.length * percent) - 1
    ];

  return {
    size,
    buildP50Ms: percentile('buildMs', 0.5),
    buildP95Ms: percentile('buildMs', 0.95),
    queryP50Ms: percentile('queryMs', 0.5),
    queryP95Ms: percentile('queryMs', 0.95),
    checksum: samples[0].checksum,
  };
}

/**
 * 测量固定行高的可见项位置计算，不包含浏览器渲染
 * @param {number} totalRows - 总行数
 * @param {number} viewportSize - 视口高度（像素）
 * @param {number} repeatCount - 正整数采样次数
 * @returns {{ totalRows: number, viewportSize: number, computeP50Ms: number, computeP95Ms: number }} 计算耗时分位数（毫秒）
 */
async function benchmarkVirtualScroll(totalRows, viewportSize, repeatCount) {
  const samples = [];
  let virtual;
  await renderToString(
    createSSRApp({
      setup() {
        virtual = useRowVirtual({
          data: shallowRef(
            Array.from({ length: totalRows }, (_, id) => ({ id })),
          ),
          isVirtualScrollY: true,
          itemHeight: 40,
          buffer: 200,
          getScrollEl: () => null,
          getActualEl: () => null,
          getInnerEl: () => null,
        });
        virtual.initRowFT();
        return () => null;
      },
    }),
  );

  for (let i = 0; i < repeatCount; i++) {
    const rowHeight = 40;
    const scrollTop = Math.floor(totalRows / 2) * rowHeight;

    const start = performance.now();

    const range = virtual.calcVisibleRowRange(scrollTop, viewportSize);

    const computeMs = performance.now() - start;
    assert.deepEqual(range, {
      start: Math.floor(totalRows / 2) - 5,
      end: Math.floor(totalRows / 2) + Math.ceil(viewportSize / rowHeight) + 5,
    });

    samples.push({ computeMs, visibleCount: range.end - range.start });
  }

  /**
   * 按最近秩法读取指定数值字段的分位数
   * @param {'computeMs' | 'visibleCount'} field - 样本数值字段
   * @param {number} percent - 分位比例，范围为 (0, 1]
   * @returns {number} 对应分位值
   */
  const percentile = (field, percent) =>
    samples.map((s) => s[field]).sort((a, b) => a - b)[
      Math.ceil(samples.length * percent) - 1
    ];

  return {
    totalRows,
    viewportSize,
    computeP50Ms: percentile('computeMs', 0.5),
    computeP95Ms: percentile('computeMs', 0.95),
  };
}

/**
 * 测量真实共享数字格式器两位小数格式化的单次平均耗时
 * @param {number} size - 正整数待格式化数字数量
 * @param {number} repeatCount - 正整数采样次数
 * @returns {{ size: number, formatP50Ms: number, formatP95Ms: number }} 单次格式化耗时分位数（毫秒）
 */
function benchmarkNumberFormat(size, repeatCount) {
  const samples = [];
  const numbers = Array.from({ length: size }, (_, index) => index + 0.5);

  for (let i = 0; i < repeatCount; i++) {
    const start = performance.now();

    let formatted = '';
    for (const num of numbers) {
      formatted = formatNumber(num, { type: 'number', digits: 2 });
    }

    const formatMs = (performance.now() - start) / size;
    assert.equal(
      formatted,
      new Intl.NumberFormat('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(numbers.at(-1)),
    );

    samples.push({ formatMs, sample: formatted });
  }

  /**
   * 按最近秩法读取格式化耗时的分位数
   * @param {'formatMs'} field - 样本耗时字段
   * @param {number} percent - 分位比例，范围为 (0, 1]
   * @returns {number} 对应耗时分位值
   */
  const percentile = (field, percent) =>
    samples.map((s) => s[field]).sort((a, b) => a - b)[
      Math.ceil(samples.length * percent) - 1
    ];

  return {
    size,
    formatP50Ms: percentile('formatMs', 0.5),
    formatP95Ms: percentile('formatMs', 0.95),
  };
}

/**
 * 执行共享工具的预设基准并打印逐项耗时
 * @returns {{ fenwick: Array<ReturnType<typeof benchmarkFenwickTree>>, virtualScroll: Array<ReturnType<typeof benchmarkVirtualScroll>>, numberFormat: Array<ReturnType<typeof benchmarkNumberFormat>> }} 分组基准结果
 */
async function runBenchmarks() {
  console.log('\n▶ Shared 工具库基准测试...\n');

  const results = {
    fenwick: [],
    virtualScroll: [],
    numberFormat: [],
  };

  const sizes = [1000, 10000, 100000, 1000000];

  console.log('── FenwickTree 基准 ──');
  for (const size of sizes) {
    const result = benchmarkFenwickTree(size, repeats);
    results.fenwick.push(result);
    console.log(
      `  大小=${size.toString().padEnd(8)} ` +
        `构建=${result.buildP50Ms.toFixed(2)}ms(p50)/${result.buildP95Ms.toFixed(2)}ms(p95) ` +
        `查询=${result.queryP50Ms.toFixed(4)}ms(p50)/${result.queryP95Ms.toFixed(4)}ms(p95)`,
    );
  }

  console.log('\n── 虚拟滚动计算基准 ──');
  const scrollConfigs = [
    { total: 10000, viewport: 600 },
    { total: 100000, viewport: 600 },
    { total: 1000000, viewport: 600 },
  ];
  for (const config of scrollConfigs) {
    const result = await benchmarkVirtualScroll(
      config.total,
      config.viewport,
      repeats,
    );
    results.virtualScroll.push(result);
    console.log(
      `  总行数=${config.total.toString().padEnd(8)} ` +
        `计算=${result.computeP50Ms.toFixed(4)}ms(p50)/${result.computeP95Ms.toFixed(4)}ms(p95)`,
    );
  }

  console.log('\n── 数字格式化基准 ──');
  const formatSizes = [100, 1000, 10000];
  for (const size of formatSizes) {
    const result = benchmarkNumberFormat(size, repeats);
    results.numberFormat.push(result);
    console.log(
      `  数量=${size.toString().padEnd(6)} ` +
        `格式化=${result.formatP50Ms.toFixed(4)}ms(p50)/${result.formatP95Ms.toFixed(4)}ms(p95)`,
    );
  }

  return results;
}

/**
 * 检查构建、查询、虚拟滚动和格式化的 P95 耗时阈值
 * @param {ReturnType<typeof runBenchmarks>} results - 分组基准结果
 * @returns {{ checks: ThresholdCheck[], violations: ThresholdCheck[] }} 全部检查项及超限项
 */
function checkThresholds(results) {
  const violations = [];
  const checks = [];

  for (const item of results.fenwick) {
    const buildCheck = {
      name: `fenwick.${item.size}.buildP95Ms`,
      value: item.buildP95Ms,
      threshold: THRESHOLDS.fenwickBuildP95Ms.max,
      passed: item.buildP95Ms <= THRESHOLDS.fenwickBuildP95Ms.max,
      label: THRESHOLDS.fenwickBuildP95Ms.label,
    };
    checks.push(buildCheck);
    if (!buildCheck.passed) violations.push(buildCheck);

    const queryCheck = {
      name: `fenwick.${item.size}.queryP95Ms`,
      value: item.queryP95Ms,
      threshold: THRESHOLDS.fenwickQueryP95Ms.max,
      passed: item.queryP95Ms <= THRESHOLDS.fenwickQueryP95Ms.max,
      label: THRESHOLDS.fenwickQueryP95Ms.label,
    };
    checks.push(queryCheck);
    if (!queryCheck.passed) violations.push(queryCheck);
  }

  for (const item of results.virtualScroll) {
    const check = {
      name: `virtualScroll.${item.totalRows}.computeP95Ms`,
      value: item.computeP95Ms,
      threshold: THRESHOLDS.virtualScrollP95Ms.max,
      passed: item.computeP95Ms <= THRESHOLDS.virtualScrollP95Ms.max,
      label: THRESHOLDS.virtualScrollP95Ms.label,
    };
    checks.push(check);
    if (!check.passed) violations.push(check);
  }

  for (const item of results.numberFormat) {
    const check = {
      name: `numberFormat.${item.size}.formatP95Ms`,
      value: item.formatP95Ms,
      threshold: THRESHOLDS.formatNumberP95Ms.max,
      passed: item.formatP95Ms <= THRESHOLDS.formatNumberP95Ms.max,
      label: THRESHOLDS.formatNumberP95Ms.label,
    };
    checks.push(check);
    if (!check.passed) violations.push(check);
  }

  return { checks, violations };
}

/**
 * 打印运行环境和阈值检查摘要
 * @param {{ node: string, platform: string, architecture: string, timestamp: string, checks?: ThresholdCheck[], violations?: ThresholdCheck[] }} report - 报告环境与可选检查结果
 */
function printReport(report) {
  console.log('\n═══════════════════════════════════════════════════');
  console.log('  Shared 工具库基准测试报告');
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
  if (['check', 'ci'].includes(command) && existsSync(baselinePath)) {
    assert.equal(
      JSON.parse(readFileSync(baselinePath, 'utf8')).implementation,
      implementation,
      'Synthetic Shared baseline is incompatible; run save to establish owner-source-v1 timings.',
    );
  }
  const results = await runBenchmarks();
  const { checks, violations } = checkThresholds(results);
  const timestamp = new Date().toISOString();

  const report = {
    implementation,
    baselineCompatibility:
      'Synthetic Fenwick, window and Intl timings are not comparable to owner implementations.',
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
      implementation,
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

  console.log(violations.length ? '存在阈值违规，详见报告' : '所有检查通过');
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
