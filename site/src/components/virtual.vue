<script setup>
import { usePanelState, useSiteContext } from '../hooks/site-key';
import { INFINITE_MAX as infiniteMax } from '../hooks/state/data-generator';
import Layout from './layout.vue';
import PanelGroup from './panel-group.vue';
import SwitchRow from './switch-row.vue';
import ButtonGroup from './button-group.vue';
import FieldBlock from './field-block.vue';

const pg = useSiteContext();

const {
  dataSize,
  extraColumnCount,
  generatingData,
  generationProgress,
  generationCompleted,
  generationTotal,
  generationError,
  useInfiniteScroll,
  infiniteRows,
  infiniteNoMore,
  infiniteLoadingText,
  computedInfiniteDistance,
  onDataSizeChange,
  onInfiniteSwitch,
  handleResetInfinite,
  useVirtualized,
  virtualScrollY,
  virtualScrollX,
  headerVirtualScrollX,
  estimateRowHeightMode,
  demoColumnBuffer,
  scrollBuffer,
  headerHeight,
  updateInterval,
  handleScrollToRow,
  handleScrollToCell,
  handleScrollToCenter,
  useIndexAutoWidth,
} = usePanelState(pg, [
  'dataSize',
  'extraColumnCount',
  'generatingData',
  'generationProgress',
  'generationCompleted',
  'generationTotal',
  'generationError',
  'useInfiniteScroll',
  'infiniteRows',
  'infiniteNoMore',
  'infiniteLoadingText',
  'computedInfiniteDistance',
  'onDataSizeChange',
  'onInfiniteSwitch',
  'handleResetInfinite',
  'useVirtualized',
  'virtualScrollY',
  'virtualScrollX',
  'headerVirtualScrollX',
  'estimateRowHeightMode',
  'demoColumnBuffer',
  'scrollBuffer',
  'headerHeight',
  'updateInterval',
  'handleScrollToRow',
  'handleScrollToCell',
  'handleScrollToCenter',
  'useIndexAutoWidth',
]);
</script>

<template>
  <Layout title="虚拟滚动">
    <PanelGroup title="数据规模">
      <div
        v-if="generatingData"
        class="generation-status"
        role="status"
        aria-live="polite"
      >
        <div class="generation-status__title">
          正在生成数据：{{ Math.round(generationProgress * 100) }}%
        </div>
        <div class="generation-status__meta">
          {{ generationCompleted.toLocaleString('zh-CN') }} /
          {{ generationTotal.toLocaleString('zh-CN') }} 行
        </div>
        <div
          class="generation-status__bar"
          aria-hidden="true"
        >
          <span
            :style="{ width: `${Math.min(100, generationProgress * 100)}%` }"
          />
        </div>
        <div
          v-if="generationTotal >= 100000"
          class="generation-status__hint"
        >
          10
          万行及以上使用精简行对象与更小批次，降低内存峰值；请保持页面在前台。
        </div>
      </div>
      <p
        v-if="generationError"
        class="generation-error"
        role="alert"
      >
        数据生成失败：{{ generationError }}
      </p>
      <FieldBlock label="数据量">
        <ui-select
          v-model="dataSize"
          size="small"
          class="w-full"
          :disabled="generatingData"
          @update:model-value="onDataSizeChange"
        >
          <ui-option
            label="50 条"
            value="50"
          />
          <ui-option
            label="1000 条"
            value="1000"
          />
          <ui-option
            label="5000 条"
            value="5000"
          />
          <ui-option
            label="20000 条"
            value="20000"
          />
          <ui-option
            label="10万条 (大数据)"
            value="100000"
          />
          <ui-option
            label="50万条 (大数据)"
            value="500000"
          />
          <ui-option
            label="100万条 (极端)"
            value="1000000"
          />
        </ui-select>
      </FieldBlock>
      <SwitchRow
        v-model="useIndexAutoWidth"
        label="序号列按最大序号自适应宽度"
      />
      <template v-if="useIndexAutoWidth">
        <div class="control-hint">
          去掉固定 52px，按当前页最大序号位数估算列宽
        </div>
      </template>
      <FieldBlock
        label="额外列数"
        detail="横向虚拟滚动"
      >
        <ui-select
          v-model="extraColumnCount"
          size="small"
          class="w-full"
          :disabled="generatingData"
        >
          <ui-option
            label="默认"
            value="0"
          />
          <ui-option
            label="10 列"
            value="10"
          />
          <ui-option
            label="50 列"
            value="50"
          />
          <ui-option
            label="100 列"
            value="100"
          />
          <ui-option
            label="500 列 (大数据)"
            value="500"
          />
        </ui-select>
      </FieldBlock>
      <SwitchRow
        v-model="useInfiniteScroll"
        label="无限滚动"
        @update:model-value="onInfiniteSwitch"
      />
      <template v-if="useInfiniteScroll">
        <FieldBlock label="加载中文案 (infiniteLoadingText)">
          <ui-input
            v-model="infiniteLoadingText"
            size="small"
            class="w-full"
          />
        </FieldBlock>
        <FieldBlock label="infiniteDistance">
          <span class="control-hint">{{ computedInfiniteDistance }}</span>
        </FieldBlock>
        <ButtonGroup>
          <ui-button
            size="small"
            @click="handleResetInfinite"
          >
            重置数据
          </ui-button>
          <span class="control-hint">
            已加载 {{ infiniteRows.length }}/{{ infiniteMax }} 条
            <template v-if="infiniteNoMore">
              （已无更多，infinite-disabled 生效）
            </template>
          </span>
        </ButtonGroup>
      </template>
    </PanelGroup>
    <PanelGroup title="虚拟滚动">
      <SwitchRow
        v-model="useVirtualized"
        label="双向虚拟滚动 (virtualized)"
      />
      <SwitchRow
        v-model="virtualScrollY"
        label="纵向虚拟滚动"
      />
      <SwitchRow
        v-model="virtualScrollX"
        label="横向虚拟滚动"
      />
      <SwitchRow
        v-model="headerVirtualScrollX"
        label="表头列虚拟化 (headerVirtualScrollX)"
        :disabled="!virtualScrollX && !useVirtualized"
      />

      <FieldBlock
        label="行高估算"
        detail="estimateRowHeight"
      >
        <ui-select
          v-model="estimateRowHeightMode"
          size="small"
          class="w-full"
        >
          <ui-option
            label="fixed"
            value="fixed"
          />
          <ui-option
            label="average"
            value="average"
          />
          <ui-option
            label="firstMeasured"
            value="firstMeasured"
          />
        </ui-select>
      </FieldBlock>

      <FieldBlock
        label="列缓冲数"
        detail="columnBuffer"
      >
        <ui-input
          v-model="demoColumnBuffer"
          size="small"
          class="w-full"
          placeholder="默认 5"
        />
      </FieldBlock>

      <FieldBlock
        label="缓冲像素"
        detail="buffer"
      >
        <ui-input
          v-model.number="scrollBuffer"
          size="small"
          class="w-full"
        />
      </FieldBlock>

      <FieldBlock
        label="表头高度"
        detail="headerHeight"
      >
        <ui-input
          v-model="headerHeight"
          size="small"
          class="w-full"
          placeholder="默认自动计算"
        />
      </FieldBlock>

      <FieldBlock
        label="更新间隔"
        detail="updateInterval · ms"
      >
        <ui-input
          v-model.number="updateInterval"
          size="small"
          class="w-full"
          placeholder="默认 0（每帧更新）"
        />
      </FieldBlock>

      <ButtonGroup>
        <ui-button
          size="small"
          :disabled="!virtualScrollY || useInfiniteScroll"
          @click="handleScrollToRow"
        >
          滚到行25
        </ui-button>
        <ui-button
          size="small"
          :disabled="!virtualScrollY"
          @click="handleScrollToCell"
        >
          滚到(10,5)
        </ui-button>
        <ui-button
          size="small"
          :disabled="!virtualScrollY"
          @click="handleScrollToCenter"
        >
          scrollTo(index=30, center)
        </ui-button>
      </ButtonGroup>
    </PanelGroup>
  </Layout>
</template>

<style scoped>
.w-full {
  width: 100%;
  margin-top: 2px;
}

.control-hint {
  align-self: center;
  font-size: 12px;
}

.generation-status {
  display: grid;
  gap: 6px;
  padding: 10px 12px;
  margin-bottom: 10px;
  background: rgb(245 247 250);
  border: 1px solid rgb(220 223 230);
}

.generation-status__title {
  font-size: 13px;
  font-weight: 600;
  color: rgb(48 49 51);
}

.generation-status__meta,
.generation-status__hint {
  font-size: 12px;
  color: var(--site-faint);
}

.generation-status__bar {
  height: 6px;
  overflow: hidden;
  background: rgb(228 231 237);
}

.generation-status__bar > span {
  display: block;
  height: 100%;
  background: rgb(64 158 255);
  transition: width 120ms linear;
}

.generation-error {
  margin-bottom: 10px;
  font-size: 12px;
  color: rgb(245 108 108);
}
</style>
