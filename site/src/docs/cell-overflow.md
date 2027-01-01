# 溢出提示

`showOverflowTooltip` 默认为 `true`。内容超出单元格时显示提示。列上可用 `tooltipFormatter` 自定义提示文案。

完整配置见[配置项](/docs/api/options)。

## 默认溢出提示

```:::demo vue
<script setup>
import { XTable } from '@claritynexus/xtable';

const rows = [
  {
    id: 1,
    orderNo: 'SO-260114',
    name: '伺服电机 750W，含编码器与刹车，适用于装配一线贴标工位',
    owner: '陈晓雯',
    qty: 12,
    amount: 12800,
    remark: '苏州精机 1 月补货，交期 1 月 18 日，需随货附出厂检验报告',
  },
  {
    id: 2,
    orderNo: 'SO-260118',
    name: '行星减速机',
    owner: '林海',
    qty: 8,
    amount: 9600,
    remark: '检测工位备件',
  },
  {
    id: 3,
    orderNo: 'SO-260121',
    name: '工业触摸屏 10寸，电容屏，支持 24V 宽压供电',
    owner: '周宁',
    qty: 20,
    amount: 18400,
    remark: '包装线改造项目，需与 PLC-1214 同批到货',
  },
  {
    id: 4,
    orderNo: 'SO-260125',
    name: '光电传感器',
    owner: '赵倩',
    qty: 60,
    amount: 7200,
    remark: '包装线安全联锁替换件，按工位分箱发货',
  },
  {
    id: 5,
    orderNo: 'SO-260129',
    name: '伺服驱动器',
    owner: '陈晓雯',
    qty: 12,
    amount: 15600,
    remark: '与伺服电机 750W 配套，禁止拆单',
  },
  {
    id: 6,
    orderNo: 'SO-260141',
    name: 'PLC 控制器',
    owner: '周宁',
    qty: 6,
    amount: 13200,
    remark: '装配二线控制柜升级',
  },
];

const columns = [
  { prop: 'orderNo', label: '订单号', width: 118 },
  { prop: 'name', label: '物料', width: 160 },
  { prop: 'owner', label: '负责人', width: 88 },
  { prop: 'qty', label: '数量', width: 72 },
  { prop: 'amount', label: '金额', width: 96 },
  { prop: 'remark', label: '备注', width: 160 },
];
</script>

<template>
  <XTable
    :data="rows"
    :columns="columns"
    :pager="false"
    row-key="id"
  />
</template>
```

## 使用说明

- 关闭提示时设置 `:show-overflow-tooltip="false"`。
- 列级 `tooltipFormatter({ row, column, cellValue })` 优先于表格级。
