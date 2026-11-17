<script setup>
import { ref, computed, watch } from 'vue';
import { ClarityXTable } from '@clarity/xtable';
import { MasterDetailPlugin } from '@clarity/plugin-master-detail';
import { usePlaygroundContext } from '../hooks/playground-key';
import Layout from './layout.vue';
import PanelGroup from './panel-group.vue';
import ButtonGroup from './button-group.vue';
import SwitchRow from './switch-row.vue';
import FieldBlock from './field-block.vue';

const pg = usePlaygroundContext();

const tableRef = ref(null);

const pendingAction = ref(false);

const actionMessage = ref('');

const enableMasterDetail = ref(true);

const cacheOptions = [
  { value: 'memory', label: '内存缓存' },
  { value: 'none', label: '每次展开重新加载' },
];

const columns = computed(() => [
  ...(enableMasterDetail.value ? [{ type: 'expand', width: 50 }] : []),
  { prop: 'id', label: 'ID', width: 80 },
  { prop: 'name', label: '产品名称', minWidth: 200, flex: 2 },
  { prop: 'model', label: '型号', minWidth: 120, flex: 1 },
  { prop: 'salesQty', label: '销量', minWidth: 100, flex: 1 },
]);

const cacheStrategy = ref('memory');

const detailHeight = ref(300);

const selectedRowId = ref(null);

/**
 * 随开关、缓存策略与高度生成的主从表格配置
 * @type {object}
 */
const masterDetailConfig = computed(() => {
  if (!enableMasterDetail.value) return null;

  return {
    detailColumns: [
      { prop: 'orderNo', label: '订单号', width: 120 },
      { prop: 'customer', label: '客户', width: 150 },
      { prop: 'amount', label: '金额', width: 100 },
      { prop: 'date', label: '日期', width: 120 },
    ],
    /**
     * 延迟生成所选产品的五条订单明细，用于演示异步加载与缓存
     * @param {{
     *   id: number,
     *   [field: string]: *
     * }} masterRow 包含产品标识的主行，保留其余业务字段
     * @returns {Promise<Array<{
     *   orderNo: string,
     *   customer: string,
     *   amount: number,
     *   date: string
     * }>>} 生成的订单明细数组
     */
    detailFetcher: async (masterRow) => {
      await new Promise((resolve) => {
        setTimeout(resolve, 800);
      });

      return Array.from({ length: 5 }, (_, i) => ({
        orderNo: `ORD-${masterRow.id}-${i + 1}`,
        customer: `客户${String.fromCharCode(65 + i)}`,
        amount: Math.floor(Math.random() * 10000) + 1000,
        date: `2024-01-${String(i + 1).padStart(2, '0')}`,
      }));
    },
    cacheStrategy: cacheStrategy.value,
    height: detailHeight.value,
  };
});

// 插件配置在连接时读取，变更配置时重建实例。
const tableKey = computed(
  () =>
    `${enableMasterDetail.value}-${cacheStrategy.value}-${detailHeight.value}`,
);

watch(tableKey, () => {
  selectedRowId.value = null;
  actionMessage.value = '配置已更新，展开状态与缓存已重置';
});

/**
 * 保存点击或展开的主行标识作为详情刷新目标
 * @param {{id: number}} row 操作的主行标识
 */
function selectRow(row) {
  selectedRowId.value = row.id;
}

/**
 * 校验主从能力后串行执行操作并更新反馈信息
 * @param {Function} action 接收表格 API 的操作函数
 * @param {string} message 操作成功提示
 * @returns {Promise<void>} 操作与状态清理完成的任务
 */
async function runAction(action, message) {
  if (pendingAction.value) return;

  pendingAction.value = true;
  actionMessage.value = '正在处理，请稍候';

  try {
    if (!tableRef.value?.expandDetailRow) throw new Error('请先启用主从表格');

    await action(tableRef.value);
    actionMessage.value = message;
  } catch (error) {
    actionMessage.value = `操作失败：${error?.message || String(error)}`;
  } finally {
    pendingAction.value = false;
  }
}

/**
 * 刷新当前选中且已展开主行的详情数据
 * @returns {Promise<void>} 刷新与提示更新完成的任务
 */
async function refreshDetail() {
  const row = pg.displayData.find((r) => r.id === selectedRowId.value);

  if (!row) return;

  await runAction(async (api) => {
    if (!api.isDetailRowExpanded(row)) throw new Error('请先展开当前行');

    await api.refreshDetailRow(row);
  }, '当前行详情已刷新');
}

/**
 * 发起详情缓存清理并提示重新加载方式
 */
function clearCache() {
  runAction(
    (api) => api.clearDetailCache(),
    '缓存已清除；已展开详情会变为空，刷新或重新展开可再次加载',
  );
}

/**
 * 并行展开当前已加载的全部主行并检查详情加载失败
 * @returns {Promise<void>} 批量展开与结果提示完成的任务
 */
async function expandAll() {
  await runAction(async (api) => {
    await Promise.all(pg.displayData.map((row) => api.expandDetailRow(row)));

    const failed = pg.displayData.filter((row) => api.getDetailRowError(row));

    if (failed.length)
      throw new Error(`${failed.length} 行详情加载失败，可选中后刷新重试`);
  }, `已展开当前已加载的 ${pg.displayData.length} 行`);
}

/**
 * 发起收起当前已加载全部主行的操作
 */
function collapseAll() {
  runAction((api) => {
    for (const row of pg.displayData) api.collapseDetailRow(row);
  }, '已收起全部主行');
}

defineExpose({
  actionMessage,
  cacheOptions,
  collapseAll,
  columns,
  detailHeight,
  enableMasterDetail,
  expandAll,
  masterDetailConfig,
  pg,
  refreshDetail,
  selectRow,
  selectedRowId,
  tableKey,
  tableRef,
});
</script>

<template>
  <Layout
    class="master-detail-example"
    title="主从表格"
  >
    <template #table>
      <ClarityXTable
        :key="tableKey"
        ref="tableRef"
        :data="pg.displayData"
        :columns="columns"
        :plugins="[MasterDetailPlugin]"
        :master-detail="masterDetailConfig"
        :pager="false"
        :virtual-scroll-y="false"
        row-key="id"
        flex-height
        @row-click="selectRow"
        @expand-change="selectRow"
      />
    </template>
    <PanelGroup title="启用主从表格">
      <SwitchRow
        v-model="enableMasterDetail"
        label="启用主从表格功能"
        :disabled="pendingAction"
      />
      <div class="control-hint">
        启用后，表格会自动添加展开列，点击可展开查看子表格
      </div>
      <div
        class="control-hint"
        role="status"
        aria-live="polite"
      >
        {{ actionMessage }}
      </div>
    </PanelGroup>
    <PanelGroup title="配置">
      <FieldBlock label="缓存策略">
        <ui-select-v2
          v-model="cacheStrategy"
          :options="cacheOptions"
          size="small"
          class="w-full"
          :disabled="!enableMasterDetail || pendingAction"
        />
      </FieldBlock>
      <FieldBlock label="详情高度 (px)">
        <ui-input-number
          v-model="detailHeight"
          :min="200"
          :max="600"
          size="small"
          class="w-full"
          :disabled="!enableMasterDetail || pendingAction"
        />
      </FieldBlock>
    </PanelGroup>
    <PanelGroup title="批量操作">
      <ButtonGroup>
        <ui-button
          size="small"
          :disabled="!enableMasterDetail || pendingAction"
          @click="expandAll"
        >
          全部展开
        </ui-button>
        <ui-button
          size="small"
          :disabled="!enableMasterDetail || pendingAction"
          @click="collapseAll"
        >
          全部收起
        </ui-button>
        <ui-button
          size="small"
          :disabled="!enableMasterDetail || pendingAction"
          @click="clearCache"
        >
          清除缓存
        </ui-button>
      </ButtonGroup>
    </PanelGroup>
    <PanelGroup title="当前选中">
      <div
        v-if="selectedRowId === null"
        class="placeholder"
      >
        未选中任何行
      </div>
      <div
        v-else
        class="selected-info"
      >
        <div>
          <strong>行 ID:</strong>
          {{ selectedRowId }}
        </div>
        <ButtonGroup style="margin-top: 12px">
          <ui-button
            size="small"
            :disabled="!enableMasterDetail || pendingAction"
            @click="refreshDetail"
          >
            刷新详情
          </ui-button>
        </ButtonGroup>
      </div>
    </PanelGroup>
    <PanelGroup title="使用说明">
      <div class="control-hint">
        <ol>
          <li>启用主从表格功能</li>
          <li>在左侧表格中点击展开图标查看子表格</li>
          <li>子表格会异步加载数据（模拟 800ms 延迟）</li>
          <li>可通过控制面板调整缓存策略和高度</li>
          <li>点击主行选择刷新目标；刷新要求该行已展开</li>
          <li>开关、缓存策略或高度变更会重建主表并清空展开状态与缓存</li>
          <li>
            内存缓存仅在当前表格实例内保留；重新加载策略仅跳过缓存读取，并非不保存当前详情数据
          </li>
          <li>全部展开仅处理当前已加载数据，不会获取远程分页</li>
        </ol>
      </div>
    </PanelGroup>
  </Layout>
</template>

<style scoped>
.w-full {
  width: 100%;
}

.control-hint {
  font-size: 12px;
}

.control-hint ol {
  padding: 0;
  margin: 8px 0 0 16px;
}

.control-hint li {
  margin: 4px 0;
}

.placeholder {
  padding: 20px;
  color: var(--site-faint);
  text-align: center;
}

.selected-info {
  padding: 12px;
  font-size: 13px;
  background: var(--site-bg-soft, rgb(245 247 250));
  border-radius: 4px;
}

.selected-info div {
  margin: 6px 0;
}

@media (width <= 900px) {
  .master-detail-example {
    display: block;
    overflow: auto;
  }

  .master-detail-example :deep(.playground-table-wrapper) {
    flex: none;
    width: 100%;
    height: 480px;
  }

  .master-detail-example :deep(.control-panel-wrapper) {
    width: 100%;
    overflow: visible;
    border-top: 1px solid var(--site-line);
    border-left: 0;
  }
}
</style>
