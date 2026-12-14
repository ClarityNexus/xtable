import { mount } from '@vue/test-utils';
import { UI_ADAPTER_KEY } from '@claritynexus/shared';
import ClarityTable from '../../../src/main';
import { globalConfig, testUiAdapter } from './stubs';

export const makeRows = (n, prefix = 'r') =>
  Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}`, name: `n${i}` }));

export const baseColumns = [
  { prop: 'name', label: '名称', key: 'name' },
  { prop: 'id', label: 'ID', key: 'id' },
];

export const selColumns = [
  { type: 'selection', key: 'sel' },
  { prop: 'name', label: '名称', key: 'name' },
];

export const mountTable = (
  props,
  options = {},
  tableComponent = ClarityTable,
) =>
  mount(tableComponent, {
    props: {
      rowKey: 'id',
      pager: false,
      plugins: [],
      ...props,
    },
    global: {
      ...globalConfig,
      provide: {
        [UI_ADAPTER_KEY]: testUiAdapter,
      },
    },
    attachTo: document.body,
    ...options,
  });

export { autoCleanupDom } from '../../../../../devkit/helpers/unit/dom';
