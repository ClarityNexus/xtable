# 国际化

核心与共享包提供 `zh-cn`、`en-us`、`it-it` 语言包。需要同时合并共享包、核心包和已启用插件的文案。

## 注册语言包

```js
import { createI18n } from 'vue-i18n';
import sharedEn from '@claritynexus/shared/locales/en-us';
import tableEn from '@claritynexus/xtable/locales/en-us';

const i18n = createI18n({
  legacy: false,
  locale: 'en-us',
  messages: { 'en-us': {} },
});

for (const messages of [sharedEn, tableEn]) {
  i18n.global.mergeLocaleMessage('en-us', messages);
}
```

切换语言时设置 `i18n.global.locale.value`。多个包共享嵌套命名空间，使用 `mergeLocaleMessage`，不要用顶层对象展开。

## 切换表格文案

文档站示例已合并中英文语言包。下面切换 `locale` 后，分页文案会跟着变化。

```:::demo vue
<script setup>
import { useI18n } from 'vue-i18n';
import { useUI } from '@claritynexus/shared';
import { XTable } from '@claritynexus/xtable';

const { Button } = useUI();

const PRODUCTS = [
  '伺服电机 750W',
  '行星减速机',
  '工业触摸屏 10寸',
  '光电传感器',
  '伺服驱动器',
  '直线导轨 800mm',
  '气动夹爪',
  'PLC 控制器',
];

const LINES = ['装配一线', '装配二线', '检测工位', '包装线'];

const OWNERS = ['陈晓雯', '林海', '周宁', '赵倩'];

const STATUSES = ['进行中', '已完成', '待发货'];

const { locale } = useI18n();

const rows = Array.from({ length: 18 }, (_, index) => ({
  id: index + 1,
  orderNo: `SO-26${String(114 + index).padStart(4, '0')}`,
  name: PRODUCTS[index % PRODUCTS.length],
  dept: LINES[index % LINES.length],
  owner: OWNERS[index % OWNERS.length],
  qty: 8 + (index % 16),
  amount: 4200 + ((index * 137) % 16800),
  status: STATUSES[index % STATUSES.length],
}));

const columns = [
  { prop: 'orderNo', label: '订单号', width: 118 },
  { prop: 'name', label: '物料', minWidth: 150 },
  { prop: 'dept', label: '产线', width: 110 },
  { prop: 'owner', label: '负责人', width: 96 },
  { prop: 'qty', label: '数量', width: 80 },
  { prop: 'amount', label: '金额', width: 110 },
  { prop: 'status', label: '状态', width: 96 },
];

/**
 * 在中英文之间切换表格语言
 */
function toggleLocale() {
  locale.value = locale.value === 'zh-cn' ? 'en-us' : 'zh-cn';
}
</script>

<template>
  <p>
    <Button @click="toggleLocale">
      {{ locale === 'zh-cn' ? 'Switch to English' : '切换到中文' }}
    </Button>
    <span>当前语言：{{ locale }}</span>
  </p>
  <XTable
    :data="rows"
    :columns="columns"
    :page-size="6"
    row-key="id"
  />
</template>
```

## 使用说明

- 语言入口不带扩展名，且为纯数据。
- `vue-i18n` 是必需依赖。
- 未注册时核心使用中文兜底。
- 适配器所用 UI 库的文案由应用另行配置。
- 更完整的共享包说明见[国际化](/docs/shared#国际化)。
