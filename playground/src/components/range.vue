<script setup>
import { ref, watch } from 'vue';
import { usePanelState, usePlaygroundContext } from '../hooks/playground-key';
import Layout from './layout.vue';
import Table from './table.vue';
import PanelGroup from './panel-group.vue';
import ButtonGroup from './button-group.vue';
import SwitchRow from './switch-row.vue';

const pg = usePlaygroundContext();

const { rangeSelection } = usePanelState(pg, ['rangeSelection']);

const showStats = ref(true);

const allowFill = ref(true);

const copyWithHeader = ref(false);

const statsResult = ref(null);

const actionMessage = ref('');

watch(rangeSelection, () => {
  statsResult.value = null;
  actionMessage.value = '';
});

/**
 * 检查表格是否存在选区，并更新缺少选区时的操作提示
 * @returns {boolean} 是否可以执行选区操作
 */
function hasSelection() {
  if (!pg.tableRef?.getSelectionBox()) {
    actionMessage.value = '请先启用区域框选并选择单元格';

    return false;
  }

  actionMessage.value = '';

  return true;
}

/**
 * 按表头开关复制当前选区并显示操作提示
 */
function handleCopy() {
  if (!hasSelection()) return;

  pg.tableRef.copySelection({
    withHeader: copyWithHeader.value,
  });
  actionMessage.value = '已复制选区';
}

/**
 * 将剪贴板内容粘贴到选区，读取失败时提示使用键盘粘贴
 * @returns {Promise<void>} 粘贴及提示更新完成后的任务
 */
async function handlePaste() {
  if (!hasSelection()) return;

  try {
    const result = await pg.tableRef.pasteToSelectionResult();

    if (!result.applied) {
      actionMessage.value = '未写入数据，请检查选区和单元格写入权限';

      return;
    }

    statsResult.value = null;
    actionMessage.value = result.truncated
      ? '已粘贴到选区，超出限制的内容已截断'
      : '已粘贴到选区';
  } catch {
    actionMessage.value = '无法读取剪贴板，请在表格中使用 Ctrl/Cmd+V 粘贴';
  }
}

/**
 * 在选区至少包含两行时，将首行数据向下填充
 */
function handleFillDown() {
  if (!hasSelection()) return;

  const box = pg.tableRef.getSelectionBox();

  if (box.rowStart === box.rowEnd) {
    actionMessage.value = '向下填充需要至少选择两行';

    return;
  }

  pg.tableRef.fillSelection('down');
  statsResult.value = null;

  actionMessage.value = '已将选区首行向下填充';
}

/**
 * 在选区至少包含两列时，将首列数据向右填充
 */
function handleFillRight() {
  if (!hasSelection()) return;

  const box = pg.tableRef.getSelectionBox();

  if (box.columnStart === box.columnEnd) {
    actionMessage.value = '向右填充需要至少选择两列';

    return;
  }

  pg.tableRef.fillSelection('right');
  statsResult.value = null;

  actionMessage.value = '已将选区首列向右填充';
}

/**
 * 清空当前选区的单元格数据，保留选区本身
 */
function handleClearSelection() {
  if (!hasSelection()) return;

  pg.tableRef.clearRangeValues();
  statsResult.value = null;

  actionMessage.value = '已清空选区数据';
}

/**
 * 获取当前选区统计并展示在面板中
 */
function handleGetStats() {
  if (!hasSelection()) return;

  const stats = pg.tableRef.getSelectionStats();

  statsResult.value = stats;
}

defineExpose({
  actionMessage,
  handleClearSelection,
  handleFillDown,
  handleFillRight,
  handleGetStats,
  handlePaste,
  rangeSelection,
  statsResult,
});
</script>

<template>
  <Layout title="区域框选">
    <template #table>
      <Table
        :range-stats="showStats"
        :range-fill="allowFill"
      />
    </template>
    <PanelGroup title="框选设置">
      <SwitchRow
        v-model="rangeSelection"
        label="启用区域框选"
      />
      <SwitchRow
        v-model="showStats"
        label="显示选区统计"
      />
      <SwitchRow
        v-model="allowFill"
        label="允许填充操作"
      />
      <div class="control-hint">
        安装 RangePlugin 后，可通过鼠标拖拽选择单元格区域
      </div>
      <div
        v-if="actionMessage"
        class="control-hint"
        role="status"
      >
        {{ actionMessage }}
      </div>
    </PanelGroup>
    <PanelGroup title="复制粘贴">
      <SwitchRow
        v-model="copyWithHeader"
        label="复制时包含表头"
      />
      <ButtonGroup>
        <ui-button
          size="small"
          @click="handleCopy"
        >
          复制选区
        </ui-button>
        <ui-button
          size="small"
          @click="handlePaste"
        >
          粘贴到选区
        </ui-button>
      </ButtonGroup>
      <div class="control-hint">支持 Ctrl/Cmd+C 复制，Ctrl/Cmd+V 粘贴</div>
    </PanelGroup>
    <PanelGroup title="填充">
      <ButtonGroup>
        <ui-button
          size="small"
          :disabled="!allowFill"
          @click="handleFillDown"
        >
          向下填充
        </ui-button>
        <ui-button
          size="small"
          :disabled="!allowFill"
          @click="handleFillRight"
        >
          向右填充
        </ui-button>
        <ui-button
          size="small"
          @click="handleClearSelection"
        >
          清空选区数据
        </ui-button>
      </ButtonGroup>
      <div class="control-hint">
        向下填充复制选区首行，向右填充复制选区首列；也可拖动填充手柄扩展区域
      </div>
    </PanelGroup>
    <PanelGroup
      v-if="showStats"
      title="选区统计"
    >
      <ButtonGroup>
        <ui-button
          size="small"
          @click="handleGetStats"
        >
          获取统计信息
        </ui-button>
      </ButtonGroup>
      <div
        v-if="statsResult"
        class="stats-display"
      >
        <div>
          <strong>求和：</strong>
          {{ statsResult.sum }}
        </div>
        <div>
          <strong>平均：</strong>
          {{ statsResult.avg }}
        </div>
        <div>
          <strong>计数：</strong>
          {{ statsResult.count }}
        </div>
        <div>
          <strong>最小：</strong>
          {{ statsResult.min }}
        </div>
        <div>
          <strong>最大：</strong>
          {{ statsResult.max }}
        </div>
      </div>
    </PanelGroup>
    <PanelGroup title="说明">
      <div class="control-hint">
        <p>RangePlugin 提供以下能力：</p>
        <ul>
          <li>区域选择 - 鼠标拖拽选择矩形区域</li>
          <li>复制粘贴 - 与系统剪贴板交互</li>
          <li>填充操作 - 向下或向右填充数据</li>
          <li>选区统计 - sum/avg/count/min/max</li>
          <li>选区图表 - 通过右键菜单可视化选区数据，无需额外图表插件</li>
        </ul>
      </div>
    </PanelGroup>
  </Layout>
</template>

<style scoped>
.control-hint {
  font-size: 12px;
  color: rgb(144 147 153);
}

.control-hint ul {
  padding: 0;
  margin: 8px 0 0 16px;
}

.control-hint li {
  margin: 4px 0;
}

.stats-display {
  padding: 12px;
  margin-top: 12px;
  font-size: 12px;
  background: var(--site-bg-soft, rgb(245 247 250));
  border-radius: 4px;
}

.stats-display div {
  margin: 4px 0;
}
</style>
