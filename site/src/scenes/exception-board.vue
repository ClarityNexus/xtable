<script setup>
import { ref, shallowRef, onMounted } from 'vue';
import { ClarityXTable, createTableActionHost } from '@claritynexus/xtable';
import { createTableActionRuntime } from '@claritynexus/shared';
import { createExceptionViewPlan } from '@claritynexus/manufacturing-scenes';
import Layout from '../components/layout.vue';
import PanelGroup from '../components/panel-group.vue';
import ButtonGroup from '../components/button-group.vue';
import ConfigurationDiff from './configuration-diff.vue';
import AuditHistory from './audit-history.vue';
import ActionError from './action-error.vue';
import { accessSceneAudit } from './audit-store';
import { createScene } from './index';

const scene = createScene('exception-board');

const allowedActions = ['all', ...scene.rules.map((rule) => rule.id)].map(
  (id) => JSON.stringify(createExceptionViewPlan(scene, id).actions),
);

const tableRef = ref(null);

const state = ref({ filters: {}, sorts: {}, rules: scene.rules });

const pending = shallowRef(null);

const receipt = shallowRef(null);

const busy = ref(true);

const message = ref('选择例外视图，先预览再应用。');

const audits = ref([]);

const auditError = ref('');

const actionError = shallowRef(null);

const context = {
  actorId: 'synthetic-demo-user',
  resourceId: 'synthetic-exception-board',
  dataVersion: `fixture-${scene.asOf}-v1`,
};

const runtime = createTableActionRuntime(
  createTableActionHost(tableRef, {
    state,
    getContext: () => context,
    authorize: (plan) => allowedActions.includes(JSON.stringify(plan.actions)),
    audit: async (event) => {
      await accessSceneAudit(event);
      audits.value.push(event);
    },
  }),
);

/**
 * 预览视图动作，不改变表格
 * @param {string} id - 例外规则标识
 */
function previewView(id) {
  if (busy.value) return;

  pending.value = runtime.preview(createExceptionViewPlan(scene, id));
  message.value = '预览已生成，表格尚未改变。';
}

/** 放弃尚未应用的页面预览，不改变当前配置或回执 */
function cancelPreview() {
  if (busy.value || !pending.value) return;

  pending.value = null;
  message.value = '已取消预览，当前配置未改变。';
}

/** 应用已展示的差异并保留回滚回执 */
async function applyView() {
  if (busy.value || !pending.value) return;

  busy.value = true;
  actionError.value = null;
  try {
    receipt.value = await runtime.apply(pending.value, { confirmed: true });
    pending.value = null;
    message.value = '视图已应用，可还原上一次配置。';
  } catch (error) {
    actionError.value = error;
    message.value = error.message;
  } finally {
    busy.value = false;
  }
}

/** 恢复上一次动作应用前的配置 */
async function rollbackView() {
  if (busy.value || !receipt.value || pending.value) return;

  busy.value = true;
  actionError.value = null;
  try {
    await runtime.rollback(receipt.value);
    receipt.value = null;
    pending.value = null;
    message.value = '已还原上一次配置。';
  } catch (error) {
    actionError.value = error;
    message.value = error.message;
  } finally {
    busy.value = false;
  }
}

/** 重新读取本场景审计，不恢复历史配置或回执 */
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

/** 读取失败后允许重试，避免与进行中的配置提交交错 */
async function retryAudits() {
  if (busy.value || !auditError.value) return;

  await loadAudits();
}

onMounted(loadAudits);
</script>

<template>
  <Layout title="例外看板">
    <template #table>
      <ClarityXTable
        ref="tableRef"
        row-key="id"
        :data="scene.data"
        :columns="scene.columns"
        :filter-option-values="state.filters"
        :sort-orders="state.sorts"
        :cell-rules="state.rules"
        :pager="false"
        flex-height
      />
    </template>
    <PanelGroup title="例外视图">
      <ButtonGroup>
        <ui-button
          v-for="rule in scene.rules"
          :key="rule.id"
          size="small"
          :disabled="busy"
          @click="previewView(rule.id)"
        >
          {{ `预览${rule.title}` }}
        </ui-button>
        <ui-button
          size="small"
          :disabled="busy"
          @click="previewView('all')"
          >预览全部</ui-button
        >
      </ButtonGroup>
      <p class="scene-note">
        合成演示数据，基准日 {{ scene.asOf }}。数量口径不代表 ERP 实时库存。
      </p>
    </PanelGroup>
    <PanelGroup title="动作预览">
      <p
        role="status"
        class="scene-note"
      >
        {{ message }}
      </p>
      <ActionError
        v-if="actionError"
        :error="actionError"
      />
      <template v-if="pending">
        <p>{{ pending.plan.intent }}</p>
        <ConfigurationDiff
          :diff="pending.diff"
          :columns="scene.columns"
          label="例外配置差异"
        />
      </template>
      <ButtonGroup>
        <ui-button
          size="small"
          :disabled="busy || !pending"
          @click="applyView"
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
          @click="rollbackView"
          >还原上次</ui-button
        >
      </ButtonGroup>
    </PanelGroup>
    <PanelGroup title="规则依据">
      <div
        v-for="rule in scene.rules"
        :key="rule.id"
        class="scene-rule"
      >
        <strong>{{ rule.title }} · {{ rule.id }}</strong>
        <p class="scene-note">{{ rule.explanation }}</p>
        <code>{{ rule.sourceFields.join(' / ') }}</code>
      </div>
    </PanelGroup>
    <PanelGroup title="审计事件">
      <p class="scene-note">
        浏览器 IndexedDB
        本地演示，刷新后保留，可被用户修改或清除；不具备生产审计可信性。操作者为合成身份，版本为固定样例版本，生产须由服务端认证、校验版本并持久化。
      </p>
      <p
        v-if="auditError"
        role="alert"
        class="scene-note"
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
      <p
        class="scene-note"
        aria-label="本地审计记录数"
      >
        本地记录：{{ audits.length }} 条
      </p>
      <AuditHistory
        :events="audits"
        label="例外本地配置审计详情"
      />
    </PanelGroup>
  </Layout>
</template>

<style scoped>
.scene-note {
  font-size: 12px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.scene-rule + .scene-rule {
  margin-top: 14px;
}

.scene-rule code {
  font-size: 11px;
  overflow-wrap: anywhere;
}
</style>
