import { withInstall } from '@claritynexus/shared';
import _ClarityXTable from './main';

import './index.scss';

export { createTableActionHost } from './hooks/create-table-action-host';

export {
  pluginApiVersion,
  registerTablePlugins,
} from './plugins/plugin-bootstrap';

/**
 * 支持通过 Vue 插件安装的表格组件
 * @type {import('./types').TableComponent}
 */
export const ClarityXTable = /* @__PURE__ */ withInstall(_ClarityXTable);

/** 表格组件的简写导出，与 ClarityXTable 引用相同 */
export const XTable = ClarityXTable;

export default ClarityXTable;
