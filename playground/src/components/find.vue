<script setup>
import { usePlaygroundContext } from '../hooks/playground-key';
import Layout from './layout.vue';
import Table from './table.vue';
import PanelGroup from './panel-group.vue';
import ButtonGroup from './button-group.vue';

const pg = usePlaygroundContext();

/**
 * 打开表格查找栏并聚焦查找输入框
 */
function handleOpenFind() {
  pg.tableRef.openFind('find');
}

/**
 * 打开表格替换栏并聚焦替换输入框
 */
function handleOpenReplace() {
  pg.tableRef.openFind('replace');
}

/**
 * 关闭表格查找替换栏
 */
function handleClose() {
  pg.tableRef.closeFind();
}

/**
 * 定位到下一处查找命中
 */
function handleNext() {
  pg.tableRef.findNext();
}

/**
 * 定位到上一处查找命中
 */
function handlePrevious() {
  pg.tableRef.findPrev();
}
</script>

<template>
  <Layout title="查找替换">
    <template #table>
      <Table find />
    </template>
    <PanelGroup title="打开查找栏">
      <ButtonGroup>
        <ui-button
          size="small"
          @click="handleOpenFind"
        >
          打开查找 (Ctrl/Cmd+F)
        </ui-button>
        <ui-button
          size="small"
          @click="handleOpenReplace"
        >
          打开替换 (Ctrl/Cmd+H)
        </ui-button>
        <ui-button
          size="small"
          @click="handleClose"
        >
          关闭查找栏
        </ui-button>
      </ButtonGroup>
    </PanelGroup>
    <PanelGroup title="步进导航">
      <ButtonGroup>
        <ui-button
          size="small"
          @click="handlePrevious"
        >
          上一个
        </ui-button>
        <ui-button
          size="small"
          @click="handleNext"
        >
          下一个
        </ui-button>
      </ButtonGroup>
    </PanelGroup>
    <PanelGroup title="使用说明">
      <div class="control-hint">
        <p>在表格右上角的查找栏输入关键字，命中数和当前位置会实时更新。</p>
        <p>
          查找当前页已加载数据（包含虚拟滚动未渲染的行），不跨页请求数据。
          匹配字段原始值转成的文本，不区分大小写，关键字两端空格会被忽略。
          不支持正则、整词或按 formatter / render 的显示结果查找。
        </p>
        <p>每个单元格计为一处命中；替换当前会替换该单元格内所有匹配文本。</p>
        <p>
          安装 RangePlugin 并启用区域框选后，可切换“仅在选区内查找”。
          多格选区打开查找时自动启用此范围；当前只使用主选区。
          操作期间需保留选区，选区消失会回到整页范围。
        </p>
        <p>查找框内 Enter 下一条，Shift+Enter 上一条；Escape 关闭。</p>
        <p>替换框内 Enter 替换当前单元格，Ctrl/Cmd+Enter 替换全部命中。</p>
        <p>输入框内 F3 下一条，Shift+F3 上一条。</p>
        <p>
          替换结果是字符串，当前不检查 readonly 或执行普通编辑校验；
          请仅在可修改的文本数据上使用。分组头和汇总行可查找，但不会替换。
        </p>
      </div>
    </PanelGroup>
    <PanelGroup title="API 说明">
      <div class="control-hint">
        <p>
          安装 FindPlugin 且表格初始化时 find 不为 false，实例暴露以下方法。
          find 默认 true；初始 false 后动态改为 true 不会安装能力。
        </p>
        <ul>
          <li>
            <code>openFind('find' | 'replace')</code>
            ：打开并聚焦对应输入框，省略参数默认 find，参数不是关键字
          </li>
          <li>
            <code>closeFind()</code>
            ：关闭查找栏
          </li>
          <li>
            <code>findNext()</code>
            ：下一处命中，末尾循环到第一处，无命中时不操作
          </li>
          <li>
            <code>findPrev()</code>
            ：上一处命中，首处循环到末尾，无命中时不操作
          </li>
        </ul>
        <p>表格内快捷键：Ctrl/Cmd+F 打开查找，Ctrl/Cmd+H 打开替换。</p>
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

.control-hint code {
  padding: 2px 6px;
  font-family: monospace;
  background: var(--site-bg-soft, rgb(245 247 250));
  border-radius: 3px;
}
</style>
