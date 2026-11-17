<script setup>
import { computed, nextTick } from 'vue';
import { usePanelState, usePlaygroundContext } from '../hooks/playground-key';
import Layout from './layout.vue';
import PanelGroup from './panel-group.vue';
import SwitchRow from './switch-row.vue';
import ButtonGroup from './button-group.vue';

const pg = usePlaygroundContext();

const {
  useEditable,
  useTrim,
  useReadonlyFn,
  useRowDragSort,
  useColumnDragSort,
  useColumnResize,
  resizeColumnKeys,
  useRowResize,
  useUnstableColResize,
  unstableResizeText,
  useSortableOptions,
  useDragIcon,
  editableMode,
  handleValidate,
  handleClearValidate,
  handleGetDiffSource,
  handleResetComparisonSource,
  handleSetCurrentEditingRow,
} = usePanelState(pg, [
  'useEditable',
  'useTrim',
  'useReadonlyFn',
  'useRowDragSort',
  'useColumnDragSort',
  'useColumnResize',
  'resizeColumnKeys',
  'useRowResize',
  'useUnstableColResize',
  'unstableResizeText',
  'useSortableOptions',
  'useDragIcon',
  'editableMode',
  'handleValidate',
  'handleClearValidate',
  'handleGetDiffSource',
  'handleResetComparisonSource',
  'handleSetCurrentEditingRow',
]);

const resizeColumnOptions = computed(() => {
  const options = [];

  const typeLabels = {
    index: '序号',
    selection: '多选',
    radio: '单选',
    expand: '展开',
    drag: '拖拽',
  };

  /**
   * 遍历叶子列，将业务字段或功能类型收集为列宽调整选择项
   * @param {object[]} columns 待遍历的列树
   */
  const visit = (columns) => {
    for (const column of columns) {
      if (column.children?.length) {
        visit(column.children);
      } else {
        const value = column.prop ?? column.type;

        if (value != null) {
          const label =
            typeof column.label === 'string'
              ? column.label
              : column.label?.title;

          options.push({
            label: label || typeLabels[column.type] || value,
            value,
          });
        }
      }
    }
  };

  visit(pg.tableColumns);

  return options;
});

const selectedResizeColumns = computed({
  /**
   * 读取允许调整宽度的列键，未配置时排除末列
   * @returns {string[]} 当前可调整列键列表
   */
  get: () =>
    resizeColumnKeys.value ??
    resizeColumnOptions.value.slice(0, -1).map(({ value }) => value),
  /**
   * 保存列宽调整选择器提交的列键
   * @param {string[]} value 新的可调整列键列表
   */
  set: (value) => {
    resizeColumnKeys.value = value;
  },
});

/**
 * 开启编辑模式并等待表格更新后设置当前编辑行
 * @returns {Promise<void>} 编辑模式更新并触发设置完成的任务
 */
async function onSetEditingRow() {
  pg.useEditable = true;
  await nextTick();
  handleSetCurrentEditingRow();
}
</script>

<template>
  <Layout title="编辑与拖拽">
    <PanelGroup title="编辑">
      <SwitchRow
        v-model="useEditable"
        label="可编辑"
      />
      <template v-if="useEditable">
        <ui-select-v2
          v-model="editableMode"
          size="small"
          :options="[
            { label: '单击', value: 'CLICK' },
            { label: '双击', value: 'DBLCLICK' },
            { label: '单击全部', value: 'CLICK_ALL' },
            { label: '双击全部', value: 'DBLCLICK_ALL' },
            { label: '始终', value: 'ALL' },
          ]"
          class="control-segmented-block"
        />
        <SwitchRow
          v-model="useTrim"
          label="自动去空格(Trim)"
        />
        <SwitchRow
          v-model="useReadonlyFn"
          label="readonly 函数(评分≤2行)"
        />
        <ButtonGroup>
          <ui-button
            size="small"
            @click="handleValidate"
          >
            校验
          </ui-button>
          <ui-button
            size="small"
            @click="handleClearValidate"
          >
            清除校验
          </ui-button>
          <ui-button
            size="small"
            @click="handleGetDiffSource"
          >
            查看变更
          </ui-button>
          <ui-button
            size="small"
            @click="handleResetComparisonSource"
          >
            重置比较基准
          </ui-button>
          <ui-button
            size="small"
            @click="onSetEditingRow"
          >
            setCurrentEditingRow
          </ui-button>
        </ButtonGroup>
      </template>
    </PanelGroup>
    <PanelGroup title="拖拽">
      <SwitchRow
        v-model="useRowDragSort"
        label="行拖拽排序"
      />
      <SwitchRow
        v-model="useColumnDragSort"
        label="列拖拽排序"
      />
      <SwitchRow
        v-model="useColumnResize"
        label="拖动改变列宽"
      />
      <ui-button
        size="small"
        @click="pg.tableRef?.resetColumnWidths()"
      >
        重置列宽
      </ui-button>
      <div class="control-hint">
        内容列自动承接空白，手动调整后保持宽度；重置可恢复自适应
      </div>
      <template v-if="useColumnResize">
        <ui-select-v2
          v-model="selectedResizeColumns"
          :options="resizeColumnOptions"
          multiple
          filterable
          clearable
          collapse-tags
          collapse-tags-tooltip
          size="small"
          placeholder="选择允许调整宽度的列"
          aria-label="允许调整宽度的列"
          class="control-segmented-block"
        />
        <div class="control-hint">仅选中的列可拖动调整宽度，清空后全部禁用</div>
      </template>
      <div
        v-if="!useColumnResize"
        class="control-hint"
      >
        关闭后所有列的拖拽手柄隐藏，无法调整列宽
      </div>
      <SwitchRow
        v-model="useRowResize"
        label="拖动改变行高"
      />
      <div
        v-if="useRowResize"
        class="control-hint"
      >
        拖动数据行下沿改变行高，双击下沿恢复自动高度
      </div>
      <SwitchRow
        v-model="useUnstableColResize"
        label="列宽resize回调(unstable)"
      />
      <div
        v-if="useUnstableColResize"
        class="control-hint"
      >
        型号列 maxWidth 为 64。把列宽往外拖，超过上限时这里显示被限制的宽度
      </div>
      <div
        v-if="unstableResizeText"
        class="control-hint"
      >
        {{ unstableResizeText }}
      </div>
      <SwitchRow
        v-model="useSortableOptions"
        label="sortableOptions"
      />
      <SwitchRow
        v-model="useDragIcon"
        label="renderDragIcon 拖拽图标"
      />
    </PanelGroup>
  </Layout>
</template>

<style scoped>
.control-hint {
  margin-bottom: 8px;
  font-size: 12px;
  color: rgb(144 147 153);
}

.control-segmented-block {
  margin-bottom: 8px;
}
</style>
