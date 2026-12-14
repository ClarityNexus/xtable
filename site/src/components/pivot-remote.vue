<script setup>
import {
  ref,
  shallowRef,
  computed,
  toRaw,
  onActivated,
  onDeactivated,
  onBeforeUnmount,
} from 'vue';
import { ClarityXTable } from '@claritynexus/xtable';
import { PivotEditor } from '@claritynexus/plugin-pivot';
import {
  createPivotRemoteSession,
  createPivotRemoteHttpAdapter,
  createLocalPivotRemoteAdapter,
} from '@claritynexus/plugin-pivot/utils/pivot-remote';
import { generateCsv } from '@claritynexus/plugin-export/utils/csv';
import { saveBlob } from '@claritynexus/plugin-export/utils/download';
import Layout from './layout.vue';
import PanelGroup from './panel-group.vue';
import FieldBlock from './field-block.vue';
import ButtonGroup from './button-group.vue';

/** 远程透视数据源的维度与销售额字段定义 */
const columns = [
  { prop: 'region', label: '地区' },
  { prop: 'category', label: '品类' },
  { prop: 'quarter', label: '季度' },
  { prop: 'amount', label: '销售额' },
];

// 仅本地参考服务持有明细；HTTP 模式只发送报表配置与查询条件。
const referenceData = Array.from({ length: 96 }, (_, index) => ({
  region: ['华东', '华南', '华北'][Math.floor(index / 32)],
  category: ['空调', '冰箱'][Math.floor(index / 16) % 2],
  quarter: `Q${(Math.floor(index / 4) % 4) + 1}`,
  amount: 1000 + ((index * 137) % 9000),
}));

/** 已应用的报表配置，按地区、品类和季度聚合销售额并按行组分页 */
const applied = shallowRef({
  rows: ['region', 'category'],
  columns: ['quarter'],
  values: [{ id: 'amount', field: 'amount', format: '#,##0.00' }],
  rowHierarchy: { paginateGroups: true, subtotals: true },
});

const mode = ref('reference');

const endpoint = ref('/api/pivot');

const status = ref('idle');

const error = ref('');

const snapshot = shallowRef(null);

const details = shallowRef(null);

const detailOffset = ref(0);

const detailLimit = ref(10);

let detailCell = null;

let generation = null;

const offset = ref(0);

const limit = ref(1);

const region = ref('');

const order = ref('');

const modeOptions = [
  { value: 'reference', label: '本地参考服务' },
  { value: 'http', label: 'HTTP 服务' },
];

const limitOptions = [1, 2, 10].map((value) => ({
  value,
  label: String(value),
}));

const detailLimitOptions = [10, 25, 100].map((value) => ({
  value,
  label: `${value} / 页`,
}));

const regionOptions = ['', '华东', '华南', '华北'].map((value) => ({
  value,
  label: value || '全部',
}));

const orderOptions = [
  { value: '', label: '默认' },
  { value: 'ascending', label: '地区升序' },
  { value: 'descending', label: '地区降序' },
];

let session;

const busy = computed(() => status.value === 'pending');

const pageCount = computed(() =>
  Math.max(1, Math.ceil((snapshot.value?.unitCount || 0) / limit.value)),
);

const pageIndex = computed(
  () => Math.floor(offset.value / Number(limit.value)) + 1,
);

const statusLabel = computed(() => {
  if (busy.value) return '请求中';

  if (status.value === 'idle') return '待连接';

  if (status.value === 'ready') return '已就绪';

  return status.value;
});

/**
 * 释放旧会话并连接所选服务，仅接收当前会话的状态通知
 */
function connect() {
  generation = null;
  session?.dispose();
  snapshot.value = null;
  details.value = null;
  const connected = createPivotRemoteSession({
    source: 'sales',
    adapter:
      mode.value === 'http'
        ? createPivotRemoteHttpAdapter(endpoint.value)
        : createLocalPivotRemoteAdapter(() => ({
            data: referenceData,
            columns,
            dataVersion: 'demo-v1',
          })),
    /**
     * 仅同步当前远程会话的状态
     * @param {{status: string}} state 远程会话状态通知
     * @param {string} state.status 当前请求状态
     */
    onState: (state) => {
      if (session === connected) status.value = state.status;
    },
  });

  session = connected;
}

/**
 * 查询报表或续取结果页，忽略已被新请求替代的响应与错误
 * @param {number} [nextOffset] 查询结果的起始偏移，默认为零
 * @param {boolean} [continuation] 是否沿用已有条件分页，默认启动新查询
 * @returns {Promise<void>} 查询与状态更新完成后的任务
 */
async function query(nextOffset = 0, continuation = false) {
  if (!session) {
    try {
      connect();
    } catch (reason) {
      error.value = reason.message;

      return;
    }
  }

  const token = {};

  generation = token;
  error.value = '';
  details.value = null;
  detailCell = null;
  offset.value = nextOffset;
  snapshot.value = null;

  try {
    const options = {
      offset: nextOffset,
      limit: Number(limit.value),
      filters: region.value
        ? [{ field: 'region', operator: 'in', values: [region.value] }]
        : [],
      sort: order.value ? [{ field: 'region', order: order.value }] : [],
    };

    const next = continuation
      ? await session.page({ offset: nextOffset, limit: Number(limit.value) })
      : await session.query(toRaw(applied.value), options);

    if (!Object.is(generation, token)) return;

    snapshot.value = next;
  } catch (reason) {
    if (!Object.is(generation, token)) return;

    error.value = reason.message || String(reason);
  }
}

/**
 * 重建会话并启动首屏查询，将连接错误显示在面板中
 */
function reconnect() {
  try {
    connect();
  } catch (reason) {
    error.value = reason.message;

    return;
  }

  query();
}

/**
 * 沿用当前报表查询条件加载指定结果页
 * @param {number} nextOffset 结果页的起始偏移
 * @returns {Promise<void>} 分页查询完成后的任务
 */
function page(nextOffset) {
  return query(nextOffset, true);
}

/**
 * 加载当前钻取单元格的明细页，仅更新当前查询代次的结果
 * @param {number} [nextOffset] 明细页的起始偏移，默认为零
 * @returns {Promise<void>} 明细查询与状态更新完成后的任务
 */
async function detailPage(nextOffset = 0) {
  if (!detailCell || !session) return;

  const token = generation;

  detailOffset.value = nextOffset;

  try {
    const next = await session.drilldown(detailCell.row, detailCell.column, {
      offset: nextOffset,
      limit: Number(detailLimit.value),
    });

    if (!Object.is(generation, token)) return;

    details.value = next;
  } catch (reason) {
    if (!Object.is(generation, token)) return;

    error.value = reason.message || String(reason);
  }
}

/**
 * 记录有效的结果单元格并加载其第一页构成明细
 * @param {object} row 透视结果行
 * @param {object} column 含指标字段的结果列
 * @returns {Promise<void>} 首次明细查询完成后的任务
 */
async function drilldown(row, column) {
  if (!row || !column?.pivot || !session || !snapshot.value) return;

  detailCell = { row, column };

  await detailPage(0);
}

/**
 * 替换已应用的报表配置并启动新查询
 * @param {object} next 编辑器提交的报表配置
 */
function apply(next) {
  applied.value = next;
  query();
}

/**
 * 请求当前报表的完整结果并下载 CSV，忽略过期查询的导出响应
 * @returns {Promise<void>} 导出处理完成后的任务
 */
async function exportResult() {
  if (!snapshot.value || !session) return;

  const token = generation;

  try {
    const full = await session.export();

    if (!Object.is(generation, token)) return;

    const csv = generateCsv({
      columns: full.columns,
      data: full.rows,
    });

    await saveBlob({
      fileName: 'remote-pivot',
      blob: new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
      extension: 'csv',
      mime: 'text/csv',
      description: 'CSV 文件',
    });
  } catch (reason) {
    if (!Object.is(generation, token)) return;

    error.value = reason.message || String(reason);
  }
}

onActivated(() => {
  if (!session) reconnect();
});

onDeactivated(() => {
  generation = null;
  session?.cancel?.();
});

onBeforeUnmount(() => {
  generation = null;
  session?.dispose?.();
});

defineExpose({
  /**
   * 查询报表或续取结果页，忽略被新请求替代的响应与错误
   * @param {number} [nextOffset=0] 结果起始偏移，按服务端返回的行或组计数
   * @param {boolean} [continuation=false] 是否沿用现有条件分页，否则使用 applied 及当前筛选排序启动新查询
   * @returns {Promise<void>} 查询与状态更新完成后的任务，连接或查询失败时更新错误提示而不返回结果
   */
  query,
  /**
   * 沿用当前报表查询条件加载指定结果页
   * @param {number} nextOffset 结果页起始偏移，按服务端返回的行或组计数
   * @returns {Promise<void>} 分页查询与 snapshot 更新完成后的任务，不返回结果页
   */
  page,
  /**
   * 加载当前钻取单元格的明细页，未选定单元格或未连接时不执行查询
   * @param {number} [nextOffset=0] 明细记录的起始偏移
   * @returns {Promise<void>} 明细查询与状态更新完成后的任务，不返回明细数据
   */
  detailPage,
  /**
   * 替换已应用的报表配置并启动首屏查询
   * @param {{
   *   rows: string[],
   *   columns: string[],
   *   values: object[],
   *   rowHierarchy?: object
   * }} next 编辑器提交的完整报表配置，直接作为 applied 的新值
   * @param {string[]} next.rows 行轴维度字段名及排列顺序
   * @param {string[]} next.columns 列轴维度字段名及排列顺序
   * @param {object[]} next.values 指标配置列表，包含指标标识、字段及格式等设置
   * @param {object} [next.rowHierarchy] 行层级配置，包含按组分页和小计等设置
   */
  apply,
  /**
   * 请求当前报表的完整结果并下载 CSV；无已接受快照或会话时不执行导出
   * @returns {Promise<void>} 导出和下载处理完成后的任务，忽略过期响应并将失败写入错误提示
   */
  exportResult,
  /**
   * 记录有效结果单元格并加载其第一页构成明细
   * @param {object} row 透视结果行，缺少行、有效指标列、会话或快照时不执行钻取
   * @param {{prop: string}} column 待钻取的结果列
   * @param {string} column.prop 指标值在结果行中的字段名，必须为非空值
   * @returns {Promise<void>} 首次明细查询与状态更新完成后的任务，不返回明细数据
   */
  drilldown,
  /**
   * 当前查询已接受的服务端结果快照，连接或新查询开始时为 null
   * 包含 rows、columns、rowCount、unitCount、unit 和 dataVersion 等结果字段
   * 公开实例访问时自动解包引用
   * @type {import('vue').ShallowRef<object|null>}
   */
  snapshot,
  /**
   * 当前已应用的完整报表配置，包含 rows、columns、values 和可选 rowHierarchy 等设置
   * apply 替换其值，query 在启动新查询时读取；公开实例访问时自动解包引用
   * @type {import('vue').ShallowRef<object>}
   */
  applied,
  detailLimit,
  details,
  error,
  mode,
  order,
  region,
});
</script>

<template>
  <Layout
    title="远程透视"
    class="remote-workbench"
  >
    <template #table>
      <section
        class="remote-report"
        aria-label="远程透视结果"
      >
        <header class="remote-heading">
          <div>
            <h2>服务端分页结果</h2>
            <p>点击指标单元格查询服务端明细；筛选与排序不改变全局合计。</p>
          </div>
          <div
            class="remote-status"
            role="status"
            aria-live="polite"
          >
            <span
              class="remote-pill"
              :class="{ 'is-busy': busy }"
            >
              {{ statusLabel }}
            </span>
            <span class="remote-pill is-muted">
              {{ snapshot?.dataVersion || '无已接受版本' }}
            </span>
            <span
              v-if="snapshot"
              class="remote-pill is-muted"
            >
              {{ snapshot.rowCount }} 行 · {{ snapshot.unitCount }}
              {{ snapshot.unit === 'groups' ? '组' : '行' }}
            </span>
          </div>
        </header>

        <p
          v-if="error"
          class="remote-error"
          role="alert"
        >
          {{ error }}
        </p>

        <div class="remote-surface">
          <div class="remote-toolbar">
            <nav
              class="remote-pager"
              aria-label="远程分页"
            >
              <ui-button
                size="small"
                :disabled="busy || !snapshot || offset === 0"
                @click="page(Math.max(0, offset - Number(limit)))"
              >
                上一页
              </ui-button>
              <span class="remote-page-index">
                {{ pageIndex }} / {{ pageCount }}
              </span>
              <ui-button
                size="small"
                :disabled="
                  busy ||
                  !snapshot ||
                  offset + Number(limit) >= snapshot.unitCount
                "
                @click="page(offset + Number(limit))"
              >
                下一页
              </ui-button>
            </nav>
            <ButtonGroup>
              <ui-button
                size="small"
                :disabled="busy || !snapshot"
                @click="exportResult"
              >
                导出 CSV
              </ui-button>
              <ui-button
                v-if="busy"
                size="small"
                @click="session.cancel()"
              >
                取消请求
              </ui-button>
            </ButtonGroup>
          </div>

          <ClarityXTable
            :data="snapshot?.rows || []"
            :columns="snapshot?.columns || []"
            :pivot="false"
            :pagination="false"
            :pager="false"
            :loading="busy"
            fit
            @cell-click="drilldown"
          />
        </div>

        <section
          v-if="details"
          class="remote-surface remote-details"
          aria-label="服务端明细"
        >
          <header class="remote-detail-head">
            <div>
              <h3>单元格明细</h3>
              <p>
                共 {{ details.detailCount }} 条，显示
                {{ details.details.length ? detailOffset + 1 : 0 }}–{{
                  detailOffset + details.details.length
                }}
              </p>
            </div>
            <nav
              class="remote-pager"
              aria-label="明细分页"
            >
              <ui-button
                size="small"
                :disabled="busy || detailOffset === 0"
                @click="
                  detailPage(Math.max(0, detailOffset - Number(detailLimit)))
                "
              >
                上一页
              </ui-button>
              <ui-button
                size="small"
                :disabled="
                  busy ||
                  detailOffset + Number(detailLimit) >= details.detailCount
                "
                @click="detailPage(detailOffset + Number(detailLimit))"
              >
                下一页
              </ui-button>
              <ui-select-v2
                v-model="detailLimit"
                size="small"
                :disabled="busy"
                aria-label="明细每页"
                style="width: 96px"
                :options="detailLimitOptions"
                @change="detailPage()"
              />
            </nav>
          </header>
          <ClarityXTable
            :data="details.details"
            :columns="columns"
            :pagination="false"
            :pager="false"
            fit
          />
        </section>
      </section>
    </template>

    <PanelGroup title="执行与查询">
      <FieldBlock label="传输模式">
        <ui-select-v2
          v-model="mode"
          size="small"
          aria-label="传输模式"
          :options="modeOptions"
        />
      </FieldBlock>
      <FieldBlock
        v-if="mode === 'http'"
        label="服务地址"
      >
        <ui-input
          v-model="endpoint"
          size="small"
          aria-label="服务地址"
        />
      </FieldBlock>
      <ButtonGroup>
        <ui-button
          type="primary"
          size="small"
          @click="reconnect"
        >
          连接并查询
        </ui-button>
        <ui-button
          size="small"
          :disabled="busy"
          @click="query()"
        >
          刷新源版本
        </ui-button>
      </ButtonGroup>
      <FieldBlock label="每页行 / 组">
        <ui-select-v2
          v-model="limit"
          size="small"
          aria-label="每页行或组"
          :options="limitOptions"
          @change="query()"
        />
      </FieldBlock>
      <FieldBlock label="结果地区">
        <ui-select-v2
          v-model="region"
          size="small"
          aria-label="结果地区"
          :options="regionOptions"
          @change="query()"
        />
      </FieldBlock>
      <FieldBlock label="结果排序">
        <ui-select-v2
          v-model="order"
          size="small"
          aria-label="地区结果排序"
          :options="orderOptions"
          @change="query()"
        />
      </FieldBlock>
      <p class="remote-hint">
        本地参考服务仍使用稠密引擎，不是大数据后端；HTTP 错误不会回退。
      </p>
    </PanelGroup>

    <PanelGroup title="报表草稿">
      <PivotEditor
        :pivot="applied"
        :columns="columns"
        @apply="apply"
      />
    </PanelGroup>
  </Layout>
</template>

<style scoped>
.remote-workbench {
  min-height: 0;
  color: var(--site-ink);
  background: var(--site-bg);
}

.remote-report {
  display: grid;
  gap: 14px;
  min-width: 0;
  padding: 16px 18px 18px;
}

.remote-heading {
  display: flex;
  flex-wrap: wrap;
  gap: 14px 20px;
  align-items: flex-start;
  justify-content: space-between;
}

.remote-heading h2 {
  margin: 0 0 4px;
  font-size: 18px;
  font-weight: 650;
  letter-spacing: -0.02em;
}

.remote-heading p {
  max-width: 42ch;
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
  color: var(--site-muted);
}

.remote-status {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  justify-content: flex-end;
}

.remote-pill {
  display: inline-flex;
  align-items: center;
  min-height: 26px;
  padding: 0 10px;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--site-ink);
  background: var(--site-paper);
  border: 1px solid var(--site-line);
  border-radius: 999px;
}

.remote-pill.is-muted {
  color: var(--site-muted);
}

.remote-pill.is-busy {
  color: var(--site-accent);
  background: color-mix(in srgb, var(--site-accent) 8%, var(--site-paper));
  border-color: color-mix(in srgb, var(--site-accent) 35%, var(--site-line));
}

.remote-error {
  padding: 10px 12px;
  margin: 0;
  font-size: 13px;
  color: var(--site-ink);
  background: color-mix(in srgb, rgb(225 29 72) 8%, var(--site-paper));
  border: 1px solid color-mix(in srgb, rgb(225 29 72) 28%, var(--site-line));
  border-radius: 8px;
}

.remote-surface {
  overflow: hidden;
  background: var(--site-paper);
  border: 1px solid var(--site-line);
  border-radius: 12px;
  box-shadow: 0 10px 28px color-mix(in srgb, var(--site-ink) 5%, transparent);
}

.remote-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  background: color-mix(in srgb, var(--site-bg) 55%, var(--site-paper));
  border-bottom: 1px solid var(--site-line);
}

.remote-pager {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.remote-page-index {
  min-width: 4.5ch;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--site-muted);
  text-align: center;
}

.remote-detail-head {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  border-bottom: 1px solid var(--site-line);
}

.remote-detail-head h3 {
  margin: 0 0 2px;
  font-size: 14px;
  font-weight: 650;
}

.remote-detail-head p {
  margin: 0;
  font-size: 12px;
  color: var(--site-muted);
}

.remote-hint {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.55;
  color: var(--site-faint);
}

.remote-workbench :deep(.ant-btn + .ant-btn),
.remote-workbench :deep(.el-button + .el-button) {
  margin-left: 0;
}

@media (width <= 900px) {
  .remote-report {
    padding: 12px;
  }
}
</style>
