import { mount } from '@vue/test-utils';
import { UI_ADAPTER_KEY } from '@claritynexus/shared';
import { XTable } from '@claritynexus/xtable';
import { globalConfig, testUiAdapter } from './ui-adapter';

export const makeRows = (count, prefix = 'r') =>
  Array.from({ length: count }, (_, index) => ({
    id: `${prefix}${index}`,
    name: `n${index}`,
  }));

export const baseColumns = [
  { prop: 'name', label: '名称', key: 'name' },
  { prop: 'id', label: 'ID', key: 'id' },
];

/** 使用统一测试 adapter 挂载 XTable */
export const mountTable = (props, options = {}, tableComponent = XTable) =>
  mount(tableComponent, {
    ...options,
    props: {
      rowKey: 'id',
      pager: false,
      plugins: [],
      ...props,
    },
    global: {
      ...globalConfig,
      ...options.global,
      provide: {
        [UI_ADAPTER_KEY]: testUiAdapter,
        ...globalConfig.provide,
        ...options.global?.provide,
      },
    },
    attachTo: options.attachTo ?? document.body,
  });

export const autoCleanupDom = () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });
};
