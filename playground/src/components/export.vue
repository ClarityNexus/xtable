<script setup>
import { ref } from 'vue';
import { usePlaygroundContext } from '../hooks/playground-key';
import Layout from './layout.vue';
import PanelGroup from './panel-group.vue';
import ButtonGroup from './button-group.vue';
import SwitchRow from './switch-row.vue';
import FieldBlock from './field-block.vue';

const pg = usePlaygroundContext();

const xlsxInput = ref(null);

const keepOriginalData = ref(false);

const csvFileName = ref('table');

const xlsxFileName = ref('table');

const xlsxSheetName = ref('Sheet1');

const exportWorker = ref('auto');

const importWorker = ref('auto');

const printTitle = ref('');

const pendingAction = ref('');

const actionMessage = ref('');

/**
 * 串行执行导出插件操作并展示完成或失败信息
 * @param {string} method - 表格实例方法名
 * @param {unknown|unknown[]} payload - 单参数或参数列表
 * @param {string|Function} message - 成功提示或根据结果生成提示的函数
 * @returns {Promise<void>} 操作及状态清理完成的任务
 */
async function runAction(method, payload, message) {
  if (pendingAction.value) return;

  pendingAction.value = method;
  actionMessage.value = '正在处理，请稍候';

  try {
    const api = pg.tableRef;

    if (typeof api?.[method] !== 'function') {
      throw new Error('表格尚未就绪或未安装 ExportPlugin');
    }

    const result = Array.isArray(payload)
      ? await api[method](...payload)
      : await api[method](payload);

    actionMessage.value =
      typeof message === 'function' ? message(result) : message;
  } catch (error) {
    actionMessage.value = `操作失败：${error?.message || String(error)}`;
  } finally {
    pendingAction.value = '';
  }
}

/**
 * 按文件名和原始数据选项发起 CSV 下载
 * @returns {Promise<void>} 下载操作与提示更新完成的任务
 */
function downloadCsv() {
  return runAction(
    'downloadCsv',
    {
      fileName: csvFileName.value || 'table',
      keepOriginalData: keepOriginalData.value,
    },
    'CSV 保存流程已结束；若取消保存，则不会生成文件',
  );
}

/**
 * 按文件名、工作表名和原始数据选项发起 XLSX 下载
 * @returns {Promise<void>} 下载操作与提示更新完成的任务
 */
function downloadXlsx() {
  return runAction(
    'downloadXlsx',
    {
      fileName: xlsxFileName.value || 'table',
      sheetName: xlsxSheetName.value || 'Sheet1',
      keepOriginalData: keepOriginalData.value,
      worker: exportWorker.value,
    },
    'Excel 保存流程已结束；若取消保存，则不会生成文件',
  );
}

/**
 * 导入选中的首个 XLSX 文件，结束后清空文件输入框
 * @param {Event} event - 文件输入框变更事件
 * @returns {Promise<void>} 导入操作与输入框清理完成的任务
 */
async function importXlsx(event) {
  const input = event.target;

  const file = input.files?.[0];

  if (!file) return;

  try {
    await runAction(
      'importXlsx',
      [
        file,
        {
          worker: importWorker.value,
        },
      ],
      (result) =>
        `已从工作表「${result.sheetName}」导入 ${result.rows.length} 行，原表格数据已替换`,
    );
  } finally {
    input.value = '';
  }
}

/**
 * 按页标题与原始数据选项请求浏览器打印表格
 * @returns {Promise<void>} 打印请求与提示更新完成的任务
 */
function printTable() {
  return runAction(
    'print',
    {
      title: printTitle.value || '',
      keepOriginalData: keepOriginalData.value,
    },
    '已请求浏览器打印；是否完成请以打印窗口为准',
  );
}

defineExpose({
  actionMessage,
  csvFileName,
  downloadCsv,
  downloadXlsx,
  exportWorker,
  importWorker,
  importXlsx,
  keepOriginalData,
  pendingAction,
  pg,
  printTable,
  printTitle,
  xlsxFileName,
  xlsxSheetName,
});
</script>

<template>
  <Layout title="数据导出">
    <PanelGroup title="通用选项">
      <SwitchRow
        v-model="keepOriginalData"
        label="使用原始数据"
      />
      <div class="control-hint">
        关闭时使用客户端过滤排序后的全部数据，不限当前页；开启时使用数据源原始行，仍应用导出回调。不会自动加载远程分页数据。
      </div>
      <div
        class="control-hint"
        role="status"
        aria-live="polite"
      >
        {{ actionMessage }}
      </div>
    </PanelGroup>

    <PanelGroup title="CSV 导出">
      <FieldBlock label="文件名">
        <ui-input
          v-model="csvFileName"
          size="small"
          placeholder="table"
          class="w-full"
        />
      </FieldBlock>
      <ButtonGroup>
        <ui-button
          size="small"
          :disabled="!!pendingAction"
          @click="downloadCsv"
        >
          下载 CSV
        </ui-button>
      </ButtonGroup>
      <div class="control-hint">
        生成 UTF-8 BOM 编码的 CSV 文件，支持 Excel 直接打开
      </div>
    </PanelGroup>

    <PanelGroup title="Excel 导出">
      <FieldBlock label="文件名">
        <ui-input
          v-model="xlsxFileName"
          size="small"
          placeholder="table"
          class="w-full"
        />
      </FieldBlock>
      <FieldBlock label="工作表名">
        <ui-input
          v-model="xlsxSheetName"
          size="small"
          placeholder="Sheet1"
          class="w-full"
        />
      </FieldBlock>
      <FieldBlock label="Worker">
        <ui-select-v2
          v-model="exportWorker"
          size="small"
          class="w-full"
          :options="[
            { label: 'auto（默认阈值）', value: 'auto' },
            { label: 'true（强制）', value: true },
            { label: 'false（同步）', value: false },
          ]"
        />
      </FieldBlock>
      <ButtonGroup>
        <ui-button
          size="small"
          :disabled="!!pendingAction"
          @click="downloadXlsx"
        >
          下载 Excel
        </ui-button>
      </ButtonGroup>
      <div class="control-hint">
        支持多级表头、单元格合并和树形缩进写入工作表；Worker
        仅后台编码，建表与保存仍在主线程。
      </div>
    </PanelGroup>

    <PanelGroup title="Excel 导入">
      <FieldBlock label="Worker">
        <ui-select-v2
          v-model="importWorker"
          size="small"
          class="w-full"
          :options="[
            { label: 'auto（≥1 MiB）', value: 'auto' },
            { label: 'true（强制）', value: true },
            { label: 'false（同步）', value: false },
          ]"
        />
      </FieldBlock>
      <ButtonGroup>
        <ui-button
          size="small"
          :disabled="!!pendingAction"
          @click="xlsxInput?.click()"
        >
          选择文件
        </ui-button>
        <input
          ref="xlsxInput"
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          hidden
          :disabled="!!pendingAction"
          @change="importXlsx"
        />
      </ButtonGroup>
      <div class="control-hint">
        导入首个工作表，按表头匹配列（label 或 prop），自动判断表头行数。
        导入会替换整表数据，请先备份并仅选择可信、表头匹配的文件；当前插件对无效工作簿的校验不完整，可能导入为空表。
        压缩文件需要浏览器支持 DecompressionStream('deflate-raw')。 auto
        按文件字节阈值启用 Worker，映射与写表仍在主线程。
      </div>
    </PanelGroup>

    <PanelGroup title="打印">
      <FieldBlock label="页标题">
        <ui-input
          v-model="printTitle"
          size="small"
          placeholder="可选"
          class="w-full"
        />
      </FieldBlock>
      <ButtonGroup>
        <ui-button
          size="small"
          :disabled="!!pendingAction"
          @click="printTable"
        >
          打印表格
        </ui-button>
      </ButtonGroup>
      <div class="control-hint">
        全表打印不使用虚拟滚动窗口；仅多单元格主选区会限制打印范围，单格选择仍打印全表。开启「使用原始数据」时忽略选区。
      </div>
    </PanelGroup>

    <PanelGroup title="API 说明">
      <div class="control-hint">
        <p>ExportPlugin 暴露的方法：</p>
        <ul>
          <li><code>downloadCsv({ fileName, keepOriginalData })</code></li>
          <li>
            <code
              >downloadXlsx({ fileName, sheetName, keepOriginalData, worker
              })</code
            >
          </li>
          <li>
            <code>importXlsx(file, { sheet, headerRows, worker })</code>
          </li>
          <li><code>print({ title, keepOriginalData })</code></li>
        </ul>
        <p style="margin-top: 8px">
          右键菜单会自动添加「导出 Excel」和「导入 Excel」操作
        </p>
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
  color: rgb(144 147 153);
}

.control-hint ul {
  padding: 0;
  margin: 8px 0 0 16px;
}

.control-hint li {
  margin: 4px 0;
}

.control-hint code {
  padding: 2px 6px;
  font-family: monospace;
  font-size: 11px;
  background: var(--site-bg-soft, rgb(245 247 250));
  border-radius: 3px;
}
</style>
