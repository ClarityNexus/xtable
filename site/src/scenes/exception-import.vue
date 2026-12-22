<script setup>
import { computed, ref, shallowRef } from 'vue';
import { ClarityXTable } from '@claritynexus/xtable';
import {
  createExceptionViewPlan,
  prepareExceptionImport,
} from '@claritynexus/manufacturing-scenes';
import Layout from '../components/layout.vue';
import PanelGroup from '../components/panel-group.vue';
import FieldBlock from '../components/field-block.vue';
import ButtonGroup from '../components/button-group.vue';
import {
  MAX_IMPORT_CHARS,
  MAX_IMPORT_ROWS,
  matrixToImportTable,
  textToImportTable,
} from './import-text';
import { isXlsxFile, readXlsxSheets } from './import-xlsx';
import {
  countExceptions,
  fieldLabels,
  issueLabels,
  localDateText,
  sampleText,
  summarizeIssues,
} from './exception-import-model';
import { createScene } from './index';

const MAX_LISTED = 50;

const scene = createScene('exception-board');

const columns = [
  ...scene.columns,
  { prop: 'sourceRow', label: '源行号', minWidth: 90 },
];

const fields = Object.keys(fieldLabels);

const text = ref('');

const fileRef = ref(null);

const fileName = ref('');

const asOf = ref(localDateText());

const table = shallowRef(null);

const overrides = ref({});

const view = ref('all');

const message = ref(
  '粘贴 Excel 中复制的表格，或选择 xlsx / CSV 文件。数据仅在浏览器内处理，不会上传。',
);

const sheets = shallowRef([]);

const sheetIndex = ref(0);

const loading = ref(false);

const failure = ref('');

/** 基于当前表、基准日与人工映射计算导入结果，非法基准日不抛异常 */
const result = computed(() => {
  if (!table.value || !/^\d{4}-\d{2}-\d{2}$/.test(asOf.value)) return null;

  try {
    return prepareExceptionImport(table.value, asOf.value, {
      overrides: overrides.value,
    });
  } catch {
    return null;
  }
});

const rows = computed(() => result.value?.rows ?? []);

const plan = computed(() =>
  createExceptionViewPlan({ data: rows.value, rules: scene.rules }, view.value),
);

const filters = computed(() => plan.value.actions[0].filters);

const sorts = computed(() => plan.value.actions[1].sorts);

const counts = computed(() => countExceptions(rows.value));

const issueGroups = computed(() => summarizeIssues(result.value?.issues ?? []));

const rejected = computed(() => result.value?.rejected ?? []);

const viewButtons = computed(() => [
  { id: 'all', label: '全部' },
  ...scene.rules.map((rule) => ({
    id: rule.id,
    label: `${rule.title} ${counts.value[rule.id]}`,
  })),
]);

/**
 * 把一次解析失败翻译为用户可读文案
 * @param {Error} error - 解析错误
 * @returns {string} 提示
 */
function describeFailure(error) {
  if (error instanceof RangeError) {
    return `内容超过上限（${MAX_IMPORT_ROWS} 行或 ${MAX_IMPORT_CHARS / 1024 / 1024} MB），请拆分后导入。`;
  }

  return `解析失败：${error.message}`;
}

/** 重置人工映射与视图 */
function resetMapping() {
  failure.value = '';
  overrides.value = {};
  view.value = 'all';
}

/**
 * 用当前选中的工作表生成导入表
 */
function useSheet() {
  resetMapping();

  try {
    table.value = matrixToImportTable(sheets.value[sheetIndex.value].rows);
  } catch (error) {
    table.value = null;
    failure.value = describeFailure(error);

    return;
  }

  message.value = table.value.headers.length
    ? '已读取工作表，请核对列映射与导入结果。'
    : '工作表为空，请选择其他工作表。';
}

/**
 * 切换工作表
 * @param {number} index - 工作表下标
 */
function selectSheet(index) {
  sheetIndex.value = Number(index);
  useSheet();
}

/** 解析当前文本并重置人工映射与视图 */
function analyze() {
  resetMapping();
  sheets.value = [];

  try {
    table.value = textToImportTable(text.value);
  } catch (error) {
    table.value = null;
    failure.value = describeFailure(error);

    return;
  }

  message.value = table.value.headers.length
    ? '已解析，请核对列映射与导入结果。'
    : '没有读取到表头，请确认首行为表头。';
}

/** 载入含常见脏值的假设模板示例，仅用于演示 */
function loadSample() {
  text.value = sampleText;
  fileName.value = '';
  analyze();
}

/** 清空输入与结果 */
function clearAll() {
  text.value = '';
  fileName.value = '';
  sheets.value = [];
  table.value = null;
  overrides.value = {};
  failure.value = '';
  message.value = '已清空。';
}

/**
 * 读取 xlsx 工作簿并使用第一个工作表
 * @param {File} file - xlsx 文件
 */
async function loadXlsx(file) {
  loading.value = true;
  failure.value = '';
  table.value = null;
  sheets.value = [];

  try {
    sheets.value = await readXlsxSheets(file);
    sheetIndex.value = 0;
    useSheet();
  } catch (error) {
    failure.value =
      error instanceof RangeError
        ? describeFailure(error)
        : `无法读取 xlsx 文件：${error.message}`;
  } finally {
    loading.value = false;
  }
}

/**
 * 读取用户选择的文件：xlsx 直接解析，其余按文本解析
 * @param {Event} event - 文件选择事件
 */
async function onFile(event) {
  const [file] = event.target.files;

  event.target.value = '';

  if (!file || loading.value) return;

  fileName.value = file.name;

  if (/\.xls$/i.test(file.name)) {
    failure.value =
      '暂不支持 .xls 旧格式，请在 Excel 中另存为 .xlsx 后再选择。';

    return;
  }

  if (isXlsxFile(file)) {
    await loadXlsx(file);

    return;
  }

  if (file.size > MAX_IMPORT_CHARS) {
    failure.value = describeFailure(new RangeError('too large'));

    return;
  }

  text.value = await file.text();

  analyze();
}

/**
 * 当前字段生效的列下标，人工指定优先
 * @param {string} field - 源字段
 * @returns {number|string} 列下标，未映射为空串
 */
function selectedIndex(field) {
  return overrides.value[field] ?? result.value?.columns.mapping[field] ?? '';
}

/**
 * 人工指定字段对应的列
 * @param {string} field - 源字段
 * @param {string} value - select 值
 */
function setOverride(field, value) {
  const next = { ...overrides.value };

  if (value === '' || value === null || value === undefined) delete next[field];
  else next[field] = Number(value);

  overrides.value = next;
  view.value = 'all';
}

/**
 * 字段映射状态说明
 * @param {string} field - 源字段
 * @returns {string} 状态文案
 */
function fieldState(field) {
  const columnsInfo = result.value?.columns;

  if (!columnsInfo) return '';

  if (selectedIndex(field) !== '') return '已映射';

  if (columnsInfo.conflicts.some((item) => item.field === field)) {
    return '多列冲突，请选择';
  }

  if (columnsInfo.ambiguous.some((item) => item.fields.includes(field))) {
    return '有歧义，请选择';
  }

  return field === 'material' ? '未映射（可选）' : '必填，未映射';
}

/**
 * 表头选项文案
 * @param {unknown} header - 表头
 * @param {number} index - 列下标
 * @returns {string} 文案
 */
function headerOption(header, index) {
  return `第 ${index + 1} 列：${header || '（空表头）'}`;
}

/**
 * 拒绝原因的可读文案
 * @param {{sourceRow: number, reasons: string[]}} item - 被拒行
 * @returns {string} 文案
 */
function rejectedText(item) {
  return `第 ${item.sourceRow} 行：${item.reasons
    .map((code) => issueLabels[code] ?? code)
    .join('、')}`;
}
</script>

<template>
  <Layout title="例外导入">
    <template #table>
      <ClarityXTable
        v-if="rows.length"
        row-key="sourceRow"
        :data="rows"
        :columns="columns"
        :filter-option-values="filters"
        :sort-orders="sorts"
        :cell-rules="scene.rules"
        :pager="false"
        flex-height
      />
      <p
        v-else
        class="import-empty"
        role="status"
      >
        {{ failure || message }}
      </p>
    </template>
    <PanelGroup title="1 数据来源">
      <FieldBlock label="粘贴内容">
        <ui-input
          v-model="text"
          type="textarea"
          :rows="6"
          :maxlength="MAX_IMPORT_CHARS"
          resize="vertical"
          class="w-full"
          aria-label="粘贴 Excel 内容"
          placeholder="从 Excel 复制含表头的区域后粘贴到这里"
        />
      </FieldBlock>
      <FieldBlock
        label="文件"
        detail="xlsx、CSV 或制表符文本"
      >
        <div class="import-file">
          <ui-button
            size="small"
            :disabled="loading"
            @click="fileRef?.click()"
          >
            {{ loading ? '读取中' : '选择文件' }}
          </ui-button>
          <span class="import-note">{{ fileName || '未选择文件' }}</span>
          <input
            ref="fileRef"
            type="file"
            accept=".xlsx,.csv,.tsv,.txt,text/csv,text/plain"
            aria-label="选择文件"
            class="import-file-input"
            tabindex="-1"
            @change="onFile"
          />
        </div>
      </FieldBlock>
      <FieldBlock
        v-if="sheets.length > 1"
        label="工作表"
      >
        <ui-select
          size="small"
          class="w-full"
          aria-label="工作表"
          :model-value="sheetIndex"
          @update:model-value="selectSheet"
        >
          <ui-option
            v-for="(sheet, index) in sheets"
            :key="index"
            :label="sheet.name"
            :value="index"
          />
        </ui-select>
      </FieldBlock>
      <FieldBlock
        label="基准日"
        detail="用于计算超期天数"
      >
        <ui-date-picker
          v-model="asOf"
          type="date"
          size="small"
          value-format="YYYY-MM-DD"
          :clearable="false"
          class="w-full"
          placeholder="基准日"
          aria-label="基准日"
        />
      </FieldBlock>
      <ButtonGroup>
        <ui-button
          size="small"
          :disabled="!text"
          @click="analyze"
        >
          解析
        </ui-button>
        <ui-button
          size="small"
          @click="loadSample"
        >
          载入示例
        </ui-button>
        <ui-button
          size="small"
          @click="clearAll"
        >
          清空
        </ui-button>
      </ButtonGroup>
      <p
        v-if="failure"
        role="alert"
        class="import-note"
      >
        {{ failure }}
      </p>
      <p class="import-note">
        示例为假设模板，含千分位、单位后缀、日期歧义等常见脏值，不代表真实客户数据。
      </p>
    </PanelGroup>
    <PanelGroup
      v-if="result"
      title="2 列映射确认"
    >
      <FieldBlock
        v-for="field in fields"
        :key="field"
        :label="fieldLabels[field]"
        :detail="fieldState(field)"
      >
        <ui-select
          size="small"
          class="w-full"
          :aria-label="`${fieldLabels[field]}对应列`"
          :model-value="selectedIndex(field)"
          @update:model-value="setOverride(field, $event)"
        >
          <ui-option
            label="未选择"
            value=""
          />
          <ui-option
            v-for="(header, index) in table.headers"
            :key="index"
            :label="headerOption(header, index)"
            :value="index"
          />
        </ui-select>
      </FieldBlock>
    </PanelGroup>
    <PanelGroup
      v-if="result"
      title="3 导入结果"
    >
      <p
        v-if="result.blocked"
        role="alert"
        class="import-note"
      >
        导入已阻塞：请先在上方确认列映射。缺少必填字段：{{
          result.columns.missing
            .map((field) => fieldLabels[field])
            .join('、') || '无（存在多列冲突）'
        }}。
      </p>
      <template v-else>
        <p
          role="status"
          class="import-note"
          aria-label="导入统计"
        >
          共 {{ result.summary.total }} 行：接受 {{ result.summary.accepted }}，
          拒绝 {{ result.summary.rejected }}，跳过空行
          {{ result.summary.skipped }}。
        </p>
        <ButtonGroup>
          <ui-button
            v-for="item in viewButtons"
            :key="item.id"
            size="small"
            :disabled="!rows.length"
            @click="view = item.id"
          >
            {{ item.label }}
          </ui-button>
        </ButtonGroup>
        <p class="import-note">
          按钮上的数字为命中该例外规则的行数；视图仅在本页筛选，不写入审计。
        </p>
      </template>
      <ul
        v-if="issueGroups.length"
        class="import-list"
        aria-label="问题汇总"
      >
        <li
          v-for="group in issueGroups"
          :key="`${group.severity}-${group.code}`"
        >
          {{ group.severity === 'error' ? '错误' : '提示' }} ·
          {{ group.label }}：{{ group.count }}
        </li>
      </ul>
      <template v-if="rejected.length">
        <p class="import-note">被拒绝的行（未进入看板）：</p>
        <ul
          class="import-list"
          aria-label="被拒绝的行"
        >
          <li
            v-for="item in rejected.slice(0, MAX_LISTED)"
            :key="item.sourceRow"
          >
            {{ rejectedText(item) }}
          </li>
        </ul>
        <p
          v-if="rejected.length > MAX_LISTED"
          class="import-note"
        >
          仅列出前 {{ MAX_LISTED }} 条，共 {{ rejected.length }} 条。
        </p>
      </template>
    </PanelGroup>
  </Layout>
</template>

<style scoped>
.w-full {
  width: 100%;
}

.import-empty {
  padding: 24px;
  font-size: 13px;
  line-height: 1.7;
}

.import-file {
  position: relative;
  display: flex;
  gap: 8px;
  align-items: center;
}

.import-file-input {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}

.import-note {
  font-size: 12px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.import-list {
  padding-left: 18px;
  margin: 6px 0;
  font-size: 12px;
  line-height: 1.7;
}
</style>
