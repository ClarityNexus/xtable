import { COL_KEYS } from './column-keys';

/**
 * 品类和运输方式字段的默认筛选候选项
 * @type {object}
 */
export const filterOptions = {
  [COL_KEYS.CATEGORY]: [
    { label: '家电', value: '家电' },
    { label: '数码', value: '数码' },
    { label: '家具', value: '家具' },
    { label: '服装', value: '服装' },
  ],
  [COL_KEYS.LOGISTICS_MODE]: [
    { label: '公路', value: '公路' },
    { label: '铁路', value: '铁路' },
    { label: '空运', value: '空运' },
    { label: '海运', value: '海运' },
  ],
};

/**
 * 品类原值到带图标显示文本的映射
 * @type {object}
 */
export const categoryEnum = {
  家电: '🏠 家电',
  数码: '💻 数码',
  家具: '🪑 家具',
  服装: '👔 服装',
};

/**
 * 产品状态到标签文本和语义类型的映射
 * @type {object}
 */
export const statusTagEnum = {
  启用: { text: '启用', type: 'success' },
  禁用: { text: '禁用', type: 'danger' },
  草稿: { text: '草稿', type: 'info' },
};

/**
 * 信用等级编辑选择项
 * @type {object[]}
 */
export const creditOptions = [
  { value: 'AAA', label: '3A 级' },
  { value: 'AA', label: '2A 级' },
  { value: 'A', label: 'A 级' },
  { value: 'BBB', label: '3B 级' },
];

/**
 * 产品名称与销量校验规则
 * @type {object}
 */
export const validationRules = {
  [COL_KEYS.NAME]: [
    { required: true, message: '产品名称不能为空', trigger: 'blur' },
    {
      min: 2,
      max: 50,
      message: '产品名称长度在 2 到 50 个字符',
      trigger: 'blur',
    },
  ],
  [COL_KEYS.SALES_QTY]: [
    {
      type: 'number',
      required: true,
      message: '销量不能为空',
      trigger: 'blur',
    },
    {
      type: 'number',
      min: 0,
      max: 99999,
      message: '销量在 0-99999 之间',
      trigger: 'blur',
    },
  ],
};
