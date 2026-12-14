<script setup>
import { ref, shallowRef, computed, watch, onMounted, h } from 'vue';
import { ClarityXTable, createTableActionHost } from '@claritynexus/xtable';
import { createTableActionRuntime, formatNumber } from '@claritynexus/shared';
import {
  createPivotQuestionPlan,
  isPivotQuestionConfig,
  validatePivotQuestionSource,
} from '@claritynexus/manufacturing-scenes';
import Layout from '../components/layout.vue';
import PanelGroup from '../components/panel-group.vue';
import ButtonGroup from '../components/button-group.vue';
import ConfigurationDiff from './configuration-diff.vue';
import AuditHistory from './audit-history.vue';
import ActionError from './action-error.vue';
import { accessSceneAudit } from './audit-store';
import { createScene } from './index';

const scene = createScene('pivot-ask');

const source = validatePivotQuestionSource(scene.data);

const tableRef = ref(null);

const question = ref(scene.questions[0]);

const state = ref({ filters: {}, sorts: {}, rules: [], pivot: scene.pivot });

const pending = shallowRef(null);

const receipt = shallowRef(null);

const busy = ref(true);

const message = ref(
  '当前按仓库汇总。选择登记问题后先预览配置差异，再确认应用。',
);

const drillRows = shallowRef(null);

const audits = ref([]);

const auditError = ref('');

const actionError = shallowRef(null);

const context = {
  actorId: 'synthetic-demo-user',
  resourceId: 'synthetic-pivot-ask',
  dataVersion: 'fixture-outbound-v1',
};

const pivotError = ref('');

const pivotStatus = ref('idle');

const blocked = computed(() => busy.value || pivotStatus.value === 'pending');

const host = createTableActionHost(tableRef, {
  state,
  getContext: () => context,
  authorize: (plan) =>
    plan.actions.every(
      (action) =>
        action.type === 'setPivot' && isPivotQuestionConfig(action.pivot),
    ),
  audit: async (event) => {
    await accessSceneAudit(event);
    audits.value.push(event);
  },
});

const runtime = createTableActionRuntime(host);

/**
 * 渲染可访问的指标按钮，通过插件读取真实构成明细
 * @param {object} context - 透视单元格上下文
 * @param {object} context.row - 当前透视行
 * @param {object} context.column - 当前指标列
 * @returns {import('vue').VNode} 指标按钮
 */
function renderMetric({ row, column }) {
  return h(
    'button',
    {
      type: 'button',
      class: 'ask-metric',
      'aria-label': `查看${column.label}构成明细`,
      disabled: blocked.value || !!pivotError.value,
      onClick: () => {
        if (blocked.value || pivotError.value) return;

        drillRows.value = tableRef.value
          .getPivotDrilldown(row, column)
          .map((item) => ({ ...item }));
      },
    },
    formatNumber(row[column.prop], column.format),
  );
}

const pivot = computed(() => ({
  ...state.value.pivot,
  values: state.value.pivot.values.map((value) => ({
    ...value,
    renderCell: renderMetric,
  })),
}));

/** 只生成登记模板计划，不改变当前结果 */
function previewQuestion() {
  if (blocked.value) return;

  pending.value = null;
  try {
    validatePivotQuestionSource(scene.data);
    pending.value = runtime.preview(createPivotQuestionPlan(question.value));
    message.value = '配置差异已生成，当前结果尚未改变。';
  } catch (error) {
    message.value = error.message;
  }
}

/** 放弃尚未应用的页面预览，保留当前结果、下钻及回执 */
function cancelPreview() {
  if (blocked.value || !pending.value) return;

  pending.value = null;
  message.value = '已取消预览，当前配置未改变。';
}

/** 应用已预览计划或恢复上次配置，不修改源明细 */
async function changeView() {
  if (blocked.value || (!pending.value && !receipt.value)) return;

  busy.value = true;
  actionError.value = null;
  drillRows.value = null;
  try {
    validatePivotQuestionSource(scene.data);
    if (pending.value)
      receipt.value = await runtime.apply(pending.value, { confirmed: true });
    else {
      await runtime.rollback(receipt.value);
      receipt.value = null;
    }

    pending.value = null;
    message.value = '受控配置已更新；计算状态及错误以表格通知为准。';
  } catch (error) {
    actionError.value = error;
    message.value = error.message;
  } finally {
    busy.value = false;
  }
}

/** 重新读取本场景审计，保留当前问数配置、下钻与回执 */
async function loadAudits() {
  busy.value = true;
  try {
    audits.value = (await accessSceneAudit()).filter(
      (event) => event?.context?.resourceId === context.resourceId,
    );
    auditError.value = '';
  } catch (error) {
    auditError.value = `本地审计读取失败：${error.message}`;
  } finally {
    busy.value = false;
  }
}

/** 读取失败后允许重试，避免与配置提交或计算交错 */
async function retryAudits() {
  if (blocked.value || !auditError.value) return;

  await loadAudits();
}

watch(question, () => {
  pending.value = null;
});

onMounted(loadAudits);
</script>

<template>
  <Layout title="受控透视问数">
    <template #table>
      <ClarityXTable
        ref="tableRef"
        :data="scene.data"
        :columns="scene.columns"
        :pivot="pivot"
        :pivot-panel="false"
        :pager="false"
        flex-height
        @pivot-state-change="pivotStatus = $event.status"
        @pivot-error="pivotError = $event?.message || ''"
      />
    </template>
    <PanelGroup title="登记问题模板">
      <label for="pivot-question">分析问题</label>
      <input
        id="pivot-question"
        v-model="question"
        class="ask-input"
        :disabled="blocked"
      />
      <ButtonGroup>
        <ui-button
          v-for="text in scene.questions"
          :key="text"
          size="small"
          :disabled="blocked"
          @click="question = text"
          >{{ text }}</ui-button
        >
        <ui-button
          size="small"
          :disabled="blocked"
          @click="previewQuestion"
          >预览问数</ui-button
        >
      </ButtonGroup>
      <p role="status">{{ message }}</p>
      <ActionError
        v-if="actionError"
        :error="actionError"
      />
      <p
        v-if="pivotError"
        role="alert"
      >
        {{ pivotError }}
      </p>
      <ConfigurationDiff
        v-if="pending"
        :diff="pending.diff"
        :columns="scene.columns"
        label="问数配置差异"
      />
      <ButtonGroup>
        <ui-button
          size="small"
          :disabled="blocked || !pending"
          @click="changeView"
          >确认应用问数</ui-button
        >
        <ui-button
          size="small"
          :disabled="blocked || !pending"
          @click="cancelPreview"
          >取消预览</ui-button
        >
        <ui-button
          size="small"
          :disabled="blocked || !receipt || !!pending"
          @click="changeView"
          >还原上次问数</ui-button
        >
      </ButtonGroup>
    </PanelGroup>
    <PanelGroup title="口径与来源">
      <p>
        合成出库明细 {{ scene.data.length }} 行，已过账
        {{ source.length }}
        行。仅已过账参与求和，草稿不参与；数量单位为件，金额单位为人民币元。
      </p>
      <p>
        出库数量与金额不是库存余额或财务收入。固定问题映射为受限 Pivot
        DSL，无大模型、SQL、远程查询或单元格写入。
      </p>
      <p>
        合计从符合口径的完整源明细聚合；点击指标查看构成明细。宿主生产接入仍须校验字段权限、数据版本和
        ERP 口径，并持久化审计。
      </p>
      <p>计算状态：{{ pivotStatus }}。</p>
    </PanelGroup>
    <PanelGroup title="版本与本地审计">
      <p>
        合成操作者：{{ context.actorId }}；固定样例源版本：{{
          context.dataVersion
        }}。
      </p>
      <p aria-label="问数本地审计记录数">
        本地配置记录：{{ audits.length }} 条
      </p>
      <p
        v-if="auditError"
        role="alert"
      >
        {{ auditError }}
      </p>
      <ui-button
        v-if="auditError"
        size="small"
        :disabled="blocked"
        @click="retryAudits"
        >重试读取审计</ui-button
      >
      <p>
        IndexedDB 只记录配置应用与回滚，不记录查询完成或下钻结果。
        刷新保留记录，但不恢复配置、回执或结果；浏览器存储可修改或清除，不是生产可信审计。
      </p>
      <AuditHistory
        :events="audits"
        label="问数本地配置审计详情"
      />
    </PanelGroup>
    <PanelGroup
      v-if="drillRows"
      title="构成明细"
    >
      <p>当前指标对应 {{ drillRows.length }} 条已过账明细。</p>
      <pre
        class="ask-json"
        aria-label="问数构成明细"
        >{{ JSON.stringify(drillRows, null, 2) }}</pre
      >
      <ui-button
        size="small"
        @click="drillRows = null"
        >关闭构成明细</ui-button
      >
    </PanelGroup>
  </Layout>
</template>

<style scoped>
label,
p {
  font-size: 12px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.ask-input {
  box-sizing: border-box;
  width: 100%;
  padding: 8px;
  margin: 8px 0;
  color: var(--site-ink);
  background: var(--site-paper);
  border: 1px solid var(--site-line);
}

.ask-json {
  max-height: 220px;
  padding: 8px;
  overflow: auto;
  font-size: 11px;
  background: var(--site-paper);
}

:deep(.ask-metric) {
  padding: 4px;
  color: inherit;
  text-decoration: underline;
  cursor: pointer;
  background: transparent;
  border: 0;
}
</style>
