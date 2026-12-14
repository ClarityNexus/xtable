<script setup>
import { computed, ref } from 'vue';
import { useUI } from '@claritynexus/shared';
import {
  serializePivotView,
  deserializePivotView,
} from '@claritynexus/plugin-pivot/utils/pivot-view';
import PanelGroup from './panel-group.vue';
import FieldBlock from './field-block.vue';
import ButtonGroup from './button-group.vue';

const { MessageBox } = useUI();

const props = defineProps({
  /**
   * 待保存、导出或被恢复视图替换的透视配置草稿
   * @type {{
   *   rows: Array<string>,
   *   columns: Array<string>,
   *   values: Array<object>,
   *   pageFields?: string|Array<string>,
   *   calculatedFields?: Array<object>,
   *   calculatedMembers?: Array<object>,
   *   totals?: boolean,
   *   totalLabel?: string,
   *   limits?: object,
   *   filters?: Array<object>,
   *   sort?: object,
   *   dateGroups?: object,
   *   dimensionGroups?: object,
   *   dimensionMembers?: object,
   *   rowHierarchy?: object|false|null,
   *   columnHierarchy?: object|false|null,
   *   axisAnalysis?: object,
   *   worker?: boolean,
   *   workerThreshold?: number,
   *   lazyCells?: boolean,
   *   layout?: 'compact'|'outline'|'tabular',
   *   valuesAxis?: 'columns'|'rows',
   *   repeatLabels?: boolean,
   *   rowTotals?: boolean,
   *   columnTotals?: boolean,
   *   nullDisplay?: string,
   *   errorDisplay?: string
   * }}
   */
  config: { type: Object, required: true },
  /**
   * 用于校验视图兼容性的销售明细字段名列表
   * @type {Array<string>}
   */
  fields: { type: Array, required: true },
  /** 草稿是否存在未应用改动，恢复视图前据此请求确认 */
  dirty: { type: Boolean, default: false },
  /** 是否禁用视图管理操作 */
  disabled: { type: Boolean, default: false },
  /** 草稿是否有效，无效时禁止保存和生成共享 JSON */
  valid: { type: Boolean, default: true },
});

const emit = defineEmits([
  /**
   * 将本地视图或共享 JSON 的透视配置载入父组件草稿，不自动应用
   * @param {{
   *   rows: string[],
   *   columns: string[],
   *   values: object[],
   *   filters?: object[],
   *   totals?: boolean|object,
   *   sort?: object,
   *   dateGroups?: object,
   *   axisAnalysis?: object,
   *   dimensionMembers?: object,
   *   limits?: object,
   *   worker?: boolean,
   *   workerThreshold?: number,
   *   dimensionGroups?: {[field: string]: object},
   *   rowHierarchy?: object|null,
   *   columnHierarchy?: object|null
   * }} pivot 通过视图校验的透视配置
   * @param {string[]} pivot.rows 行轴维度字段名及排列顺序
   * @param {string[]} pivot.columns 列轴维度字段名及排列顺序
   * @param {object[]} pivot.values 指标配置列表，包含字段或计算公式及显示方式
   * @param {object[]} [pivot.filters] 明细过滤条件，不包含原始明细数据
   * @param {boolean|object} [pivot.totals] 行列与全局合计设置
   * @param {object} [pivot.sort] 行列维度排序规则
   * @param {object} [pivot.dateGroups] 字段日期分组规则
   * @param {object} [pivot.axisAnalysis] 行列轴排名、数量与数值边界规则
   * @param {object} [pivot.dimensionMembers] 维度成员显示与排序设置
   * @param {object} [pivot.limits] 透视规模限制
   * @param {boolean} [pivot.worker] 工作线程开关
   * @param {number} [pivot.workerThreshold] 工作线程启用行数阈值
   * @param {{[field: string]: object}} [pivot.dimensionGroups] 按字段保存的维度分组规则
   * @param {{collapsed?: Array<Array<string|number|boolean|null>>}|null} [pivot.rowHierarchy] 行层级、小计和折叠配置
   * @param {Array<Array<string|number|boolean|null>>} [pivot.rowHierarchy.collapsed] 保存视图时记录的行轴折叠层级前缀
   * @param {{collapsed?: Array<Array<string|number|boolean|null>>}|null} [pivot.columnHierarchy] 列层级、小计和折叠配置
   * @param {Array<Array<string|number|boolean|null>>} [pivot.columnHierarchy.collapsed] 保存视图时记录的列轴折叠层级前缀
   */
  'restore',
]);

const storageKey = 'clarity-xtable:pivot-views:sales:v1';

const source = 'sales-demo-v1';

const saved = ref([]);

const selected = ref('');

const name = ref('');

const json = ref('');

const message = ref('');

const failed = ref(false);

const pending = ref(false);

const locked = computed(() => props.disabled || pending.value);

const options = computed(() =>
  saved.value.map((item) => ({ value: item.name, label: item.name })),
);

/**
 * 读取本地视图并校验版本、大小、字段兼容性与名称唯一性
 * @returns {Array<{
 *   type: 'clarity-xtable-pivot-view',
 *   version: 1,
 *   name: string,
 *   source: string,
 *   pivot: object,
 *   chart?: object
 * }>} 校验通过的视图列表；无存储时为空数组
 * @throws {Error} 存储格式、视图内容或数量大小不符合限制时抛出
 */
function readSaved() {
  const input = window.localStorage.getItem(storageKey);

  if (input === null) return [];

  if (input.length > 5000000) throw new Error('本地视图存储过大');

  const store = JSON.parse(input);

  if (
    store?.version !== 1 ||
    !Array.isArray(store.views) ||
    store.views.length > 50
  )
    throw new Error('本地视图存储格式或版本无效');

  const views = store.views.map((item) =>
    deserializePivotView(JSON.stringify(item), {
      source,
      fields: props.fields,
    }),
  );

  if (new Set(views.map((item) => item.name)).size !== views.length)
    throw new Error('本地视图存在重复名称');

  return views;
}

/**
 * 更新视图操作提示及其失败状态
 * @param {string} text 提示文本
 * @param {boolean} [error] 是否显示为失败提示，默认显示普通提示
 */
function notify(text, error = false) {
  message.value = text;
  failed.value = error;
}

/**
 * 序列化当前草稿及名称，仅包含视图配置而不包含销售明细
 * @returns {string} 可共享的视图 JSON 文本
 */
function currentJson() {
  return serializePivotView(props.config, {
    name: name.value,
    source,
    fields: props.fields,
  });
}

/**
 * 校验视图数量与序列化大小后写入本地存储并更新面板列表
 * @param {Array<{
 *   type: 'clarity-xtable-pivot-view',
 *   version: 1,
 *   name: string,
 *   source: string,
 *   pivot: object,
 *   chart?: object
 * }>} views 待保存的完整视图列表
 */
function writeSaved(views) {
  if (views.length > 50) throw new Error('最多保存 50 个本地视图');

  const output = JSON.stringify({ version: 1, views });

  if (output.length > 5000000) throw new Error('本地视图总大小超过限制');

  window.localStorage.setItem(storageKey, output);
  saved.value = views;
}

/**
 * 检查确认操作期间本地视图是否已被其他页面修改
 * @param {Array<{
 *   type: 'clarity-xtable-pivot-view',
 *   version: 1,
 *   name: string,
 *   source: string,
 *   pivot: object,
 *   chart?: object
 * }>} views 操作开始时读取的视图列表
 */
function checkUnchanged(views) {
  if (JSON.stringify(readSaved()) !== JSON.stringify(views))
    throw new Error('本地视图已在其他页面修改，请重新操作');
}

/**
 * 请求用户确认视图操作，将取消或弹窗失败视为不批准
 * @param {string} text 确认提示文本
 * @returns {Promise<boolean>} 用户是否确认继续
 */
async function approve(text) {
  try {
    await MessageBox.confirm(text, '确认视图操作', {
      confirmButtonText: '继续',
      cancelButtonText: '取消',
      autofocus: false,
      closeOnClickModal: false,
    });

    return true;
  } catch {
    return false;
  }
}

/**
 * 保存有效草稿，覆盖同名视图前确认并检查存储是否发生并发修改
 * @returns {Promise<void>} 保存或取消处理完成后的任务，不应用表格配置
 */
async function save() {
  if (locked.value || !props.valid) return;

  pending.value = true;
  try {
    const document = deserializePivotView(currentJson());

    const views = readSaved();

    const existing = views.findIndex((item) => item.name === document.name);

    if (existing >= 0 && !(await approve(`覆盖本地视图“${document.name}”？`)))
      return;

    checkUnchanged(views);
    if (existing >= 0) views[existing] = document;
    else views.push(document);

    writeSaved(views);
    selected.value = document.name;
    name.value = document.name;
    notify('草稿已保存到当前浏览器，表格尚未应用。');
  } catch (error) {
    notify(`保存失败：${error.message}`, true);
  } finally {
    pending.value = false;
  }
}

/**
 * 将本地视图或共享 JSON 载入草稿，替换未应用改动前请求确认
 * @param {boolean} [importing] 是否从共享 JSON 读取，默认读取所选本地视图
 * @returns {Promise<void>} 载入或取消处理完成后的任务，不自动应用或保存
 */
async function restore(importing = false) {
  if (locked.value) return;

  pending.value = true;
  try {
    const document = importing
      ? deserializePivotView(json.value, { source, fields: props.fields })
      : readSaved().find((item) => item.name === selected.value);

    if (!document) throw new Error('请选择仍存在的本地视图');

    if (
      props.dirty &&
      !(await approve('替换未应用的配置草稿？明细规模与已应用表格保持不变。'))
    )
      return;

    name.value = document.name;
    emit('restore', document.pivot);
    notify('视图已载入草稿，请检查后应用；导入不会自动保存到本地。');
  } catch (error) {
    notify(`载入失败：${error.message}`, true);
  } finally {
    pending.value = false;
  }
}

/**
 * 重命名所选本地视图或确认后删除它，保持当前草稿与表格不变
 * @param {boolean} [deleting] 是否执行删除，默认执行重命名
 * @returns {Promise<void>} 本地视图操作完成后的任务
 */
async function editSaved(deleting = false) {
  if (locked.value) return;

  pending.value = true;
  try {
    const views = readSaved();

    const index = views.findIndex((item) => item.name === selected.value);

    if (index < 0) throw new Error('请选择仍存在的本地视图');

    if (deleting) {
      if (!(await approve(`删除本地视图“${selected.value}”？`))) return;

      checkUnchanged(views);
      views.splice(index, 1);
    } else {
      const document = deserializePivotView(
        serializePivotView(views[index].pivot, {
          name: name.value,
          source,
          fields: props.fields,
        }),
      );

      if (
        views.some(
          (item, position) => position !== index && item.name === document.name,
        )
      )
        throw new Error('名称已存在，请使用另一个名称');

      views[index] = document;
    }

    writeSaved(views);
    selected.value = deleting ? '' : views[index].name;
    notify(
      deleting
        ? '本地视图已删除，当前草稿和表格保持不变。'
        : '本地视图已重命名。',
    );
  } catch (error) {
    notify(`操作失败：${error.message}`, true);
  } finally {
    pending.value = false;
  }
}

/**
 * 将有效草稿生成到共享 JSON 输入框并显示操作结果
 */
function exportJson() {
  if (locked.value || !props.valid) return;

  try {
    json.value = currentJson();
    notify('共享 JSON 已生成，仅含分析配置，不含销售明细。');
  } catch (error) {
    notify(`导出失败：${error.message}`, true);
  }
}

try {
  saved.value = readSaved();
} catch (error) {
  notify(`本地视图读取失败，原存储未修改：${error.message}`, true);
}

defineExpose({
  editSaved,
  exportJson,
  failed,
  json,
  message,
  name,
  restore,
  save,
  saved,
  selected,
});
</script>

<template>
  <PanelGroup title="保存与共享视图">
    <FieldBlock label="本地视图">
      <ui-select-v2
        v-model="selected"
        :options="options"
        clearable
        size="small"
        class="w-full"
        aria-label="本地视图"
        placeholder="选择已保存视图"
        :disabled="locked"
        @update:model-value="name = $event || ''"
      />
    </FieldBlock>
    <FieldBlock label="视图名称">
      <ui-input
        v-model="name"
        :maxlength="80"
        size="small"
        class="w-full"
        aria-label="视图名称"
        placeholder="输入名称，最多 80 字符"
        :disabled="locked"
      />
    </FieldBlock>
    <ButtonGroup>
      <ui-button
        size="small"
        :disabled="locked || !valid || !name.trim()"
        @click="save"
      >
        保存草稿
      </ui-button>
      <ui-button
        size="small"
        :disabled="locked || !selected"
        @click="restore()"
      >
        载入草稿
      </ui-button>
      <ui-button
        size="small"
        :disabled="locked || !selected || !name.trim()"
        @click="editSaved()"
      >
        重命名
      </ui-button>
      <ui-button
        size="small"
        :disabled="locked || !selected"
        @click="editSaved(true)"
      >
        删除
      </ui-button>
    </ButtonGroup>
    <FieldBlock label="共享 JSON">
      <ui-input
        v-model="json"
        type="textarea"
        :rows="4"
        :maxlength="1000000"
        resize="vertical"
        class="w-full"
        aria-label="共享视图 JSON"
        placeholder="生成或粘贴视图 JSON"
        :disabled="locked"
      />
    </FieldBlock>
    <ButtonGroup>
      <ui-button
        size="small"
        :disabled="locked || !valid || !name.trim()"
        @click="exportJson"
      >
        生成 JSON
      </ui-button>
      <ui-button
        size="small"
        :disabled="locked || !json.trim()"
        @click="restore(true)"
      >
        导入草稿
      </ui-button>
    </ButtonGroup>
    <p class="control-hint">
      仅保存分析配置，不保存明细、数据规模、选择、分页或列宽。本地记录仅当前浏览器可用，JSON
      可手动共享，不是多人协作服务。
    </p>
    <p
      v-if="message"
      :role="failed ? 'alert' : 'status'"
      class="control-hint"
    >
      {{ message }}
    </p>
  </PanelGroup>
</template>
