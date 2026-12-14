<script setup>
import { ref, shallowRef, computed, onMounted, h, resolveComponent } from 'vue';
import { ClarityXTable, createTableActionHost } from '@claritynexus/xtable';
import { createTableActionRuntime } from '@claritynexus/shared';
import {
  isDocLineReadonly,
  validateDocLineField,
  createDocLineSubmission,
} from '@claritynexus/manufacturing-scenes';
import Layout from '../components/layout.vue';
import PanelGroup from '../components/panel-group.vue';
import ButtonGroup from '../components/button-group.vue';
import ConfigurationDiff from './configuration-diff.vue';
import AuditHistory from './audit-history.vue';
import ActionError from './action-error.vue';
import { accessSceneAudit } from './audit-store';
import { createScene } from './index';

// 原生数字输入显式输出数字，空值保留为无效输入，不自动修正业务数量。
const QuantityInput = {
  props: ['modelValue', 'disabled'],
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    return () =>
      h('input', {
        type: 'number',
        value: props.modelValue,
        disabled: props.disabled,
        class: 'doc-quantity-input',
        onInput: (event) => {
          const { value, valueAsNumber } = event.target;

          emit('update:modelValue', value === '' ? '' : valueAsNumber);
        },
      });
  },
};

const scene = createScene('doc-line');

const allowedActions = [
  [{ type: 'setFilters', filters: {} }],
  [{ type: 'setFilters', filters: { status: ['待审核'] } }],
].map((actions) => JSON.stringify(actions));

const tableRef = ref(null);

const state = ref({ filters: {}, sorts: {}, rules: scene.rules });

const pending = shallowRef(null);

const receipt = shallowRef(null);

const submitted = shallowRef(null);

const busy = ref(true);

const sourceRevision = ref(0);

const audits = ref([]);

const auditError = ref('');

const actionError = shallowRef(null);

const message = ref('首行缺少供应商且数量超计划，请修正后生成提交快照。');

const columns = computed(() =>
  scene.columns.map((column) => {
    if (!['supplier', 'quantity'].includes(column.prop)) return column;

    return {
      ...column,
      trigger: 'blur',
      showMessage: true,
      component: ({ error }) =>
        h(
          column.prop === 'quantity'
            ? QuantityInput
            : resolveComponent('ui-input'),
          {
            'aria-label': `编辑${column.label}`,
            'aria-invalid': error ? 'true' : undefined,
          },
        ),
      rules: [
        {
          trigger: 'blur',
          validator: (...args) => {
            const [, , callback, , , row] = args;

            const error = validateDocLineField(row, column.prop);

            callback(error ? new Error(error) : undefined);
          },
        },
      ],
    };
  }),
);

const runtime = createTableActionRuntime(
  createTableActionHost(tableRef, {
    state,
    authorize: (plan) => allowedActions.includes(JSON.stringify(plan.actions)),
    getContext: () => ({
      actorId: 'synthetic-demo-user',
      resourceId: 'synthetic-doc-line',
      dataVersion: `local-revision-${sourceRevision.value}`,
    }),
    audit: async (event) => {
      await accessSceneAudit(event);
      audits.value.push(event);
    },
  }),
);

/**
 * 生成白名单筛选动作，不自动写入单元格
 * @param {boolean} onlyPending - 是否仅查看待审核行
 */
function previewView(onlyPending) {
  if (busy.value) return;

  pending.value = runtime.preview({
    id: onlyPending ? 'doc-pending' : 'doc-all',
    source: 'template',
    intent: onlyPending ? '只显示待审核行' : '显示全部单据行',
    confidence: 1,
    actions: [
      {
        type: 'setFilters',
        filters: onlyPending ? { status: ['待审核'] } : {},
      },
    ],
  });
}

/** 放弃尚未应用的页面预览，保留提交快照与回滚回执 */
function cancelPreview() {
  if (busy.value || !pending.value) return;

  pending.value = null;
  message.value = '已取消预览，当前配置未改变。';
}

/** 应用或恢复已预览的配置 */
async function changeView() {
  if (busy.value || (!pending.value && !receipt.value)) return;

  busy.value = true;
  actionError.value = null;
  try {
    if (pending.value)
      receipt.value = await runtime.apply(pending.value, { confirmed: true });
    else {
      await runtime.rollback(receipt.value);
      receipt.value = null;
    }

    pending.value = null;
    message.value = '视图已更新，提交仍校验完整源数据。';
  } catch (error) {
    actionError.value = error;
    message.value = error.message;
  } finally {
    busy.value = false;
  }
}

/** 校验完整源数据，成功时仅生成本地快照，不写入 ERP */
function submit() {
  if (busy.value) return;

  submitted.value = null;
  try {
    submitted.value = createDocLineSubmission(tableRef.value.dataSource.data);
    message.value = `校验通过，已生成 ${submitted.value.length} 行本地提交快照（未写入 ERP）。`;
  } catch (error) {
    message.value = error.message;
  }
}

/**
 * 暂停配置提交期间的编辑，不扩大业务编辑权限
 * @param {object} row - 当前单据行
 * @param {object} [column] - 当前字段配置
 * @returns {boolean} 是否禁止编辑
 */
function readonly(row, column) {
  return busy.value || isDocLineReadonly(row, column);
}

/** 编辑历史通知递增本地版本，废弃旧快照、预览及回执 */
function invalidateSubmission() {
  sourceRevision.value += 1;
  submitted.value = null;
  if (pending.value || receipt.value) {
    message.value = '源数据已变化，旧预览和回执已失效，请重新预览视图。';
  }

  pending.value = null;
  receipt.value = null;
}

/** 重新读取本场景审计，保留当前单据、预览与回执 */
async function loadAudits() {
  busy.value = true;
  try {
    audits.value = (await accessSceneAudit()).filter(
      (event) => event?.context?.resourceId === 'synthetic-doc-line',
    );
    auditError.value = '';
  } catch (error) {
    auditError.value = `本地审计读取失败：${error.message}`;
  } finally {
    busy.value = false;
  }
}

/** 读取失败后允许重试，避免与进行中的配置提交交错 */
async function retryAudits() {
  if (busy.value || !auditError.value) return;

  await loadAudits();
}

onMounted(loadAudits);
</script>

<template>
  <Layout title="单据行工作台">
    <template #table>
      <ClarityXTable
        ref="tableRef"
        row-key="id"
        :data="scene.data"
        :columns="columns"
        editable="ALL"
        :readonly="readonly"
        :filter-option-values="state.filters"
        :sort-orders="state.sorts"
        :cell-rules="state.rules"
        :pager="false"
        flex-height
        @values-change="invalidateSubmission"
        @edit-history-change="invalidateSubmission"
      />
    </template>
    <PanelGroup title="提交门禁">
      <p role="status">{{ message }}</p>
      <ButtonGroup>
        <ui-button
          size="small"
          :disabled="busy"
          @click="submit"
          >生成提交快照</ui-button
        >
        <ui-button
          size="small"
          :disabled="busy"
          @click="tableRef.undo()"
          >撤销编辑</ui-button
        >
        <ui-button
          size="small"
          :disabled="busy"
          @click="tableRef.redo()"
          >重做编辑</ui-button
        >
      </ButtonGroup>
      <pre
        v-if="submitted"
        class="doc-preview"
        >{{ JSON.stringify(submitted, null, 2) }}</pre
      >
    </PanelGroup>
    <PanelGroup title="受控视图">
      <ActionError
        v-if="actionError"
        :error="actionError"
      />
      <ButtonGroup>
        <ui-button
          size="small"
          :disabled="busy"
          @click="previewView(true)"
          >预览待审核</ui-button
        >
        <ui-button
          size="small"
          :disabled="busy"
          @click="previewView(false)"
          >预览全部</ui-button
        >
      </ButtonGroup>
      <ConfigurationDiff
        v-if="pending"
        :diff="pending.diff"
        :columns="scene.columns"
        label="单据配置差异"
      />
      <ButtonGroup>
        <ui-button
          size="small"
          :disabled="busy || !pending"
          @click="changeView"
          >应用视图</ui-button
        >
        <ui-button
          size="small"
          :disabled="busy || !pending"
          @click="cancelPreview"
          >取消预览</ui-button
        >
        <ui-button
          size="small"
          :disabled="busy || !receipt || !!pending"
          @click="changeView"
          >还原上次</ui-button
        >
      </ButtonGroup>
    </PanelGroup>
    <PanelGroup title="版本与本地审计">
      <p aria-label="单据源版本">源版本：local-revision-{{ sourceRevision }}</p>
      <p aria-label="单据本地审计记录数">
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
        :disabled="busy"
        @click="retryAudits"
        >重试读取审计</ui-button
      >
      <p>
        本地版本随编辑、撤销和重做通知递增，仅用于本次页面会话，不是 ERP 版本。
        IndexedDB 仅记录配置应用与回滚，刷新保留记录但不恢复单据、版本或回执。
        合成身份与浏览器存储不具备生产审计可信性；单元格编辑未持久化审计。
      </p>
      <AuditHistory
        :events="audits"
        label="单据本地配置审计详情"
      />
    </PanelGroup>
    <PanelGroup title="业务约定">
      <p>
        仅草稿行的供应商与数量可编辑。待审核、已审核及未知状态只读，单据号、物料、计划数量不可修改。
      </p>
      <p>
        供应商必填，数量必须大于 0
        且不超过计划数量。筛选隐藏的行也参与提交校验。
      </p>
      <p>
        合成采购行样例。本地快照不是审批或落库；宿主服务仍须校验权限、状态和数据版本。
      </p>
    </PanelGroup>
  </Layout>
</template>

<style scoped>
p {
  font-size: 12px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.doc-preview {
  max-height: 200px;
  padding: 8px;
  overflow: auto;
  font-size: 11px;
  background: var(--site-paper);
}

:deep(.doc-quantity-input) {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  padding: 6px 8px;
  color: var(--site-ink);
  background: var(--site-paper);
  border: 1px solid color-mix(in srgb, var(--site-ink) 20%, transparent);
  border-radius: 4px;
}

:deep(.doc-quantity-input:disabled) {
  opacity: 0.6;
}
</style>
