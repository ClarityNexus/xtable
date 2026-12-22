import { UI_ADAPTER_KEY } from '@claritynexus/shared';
import { createAdapter } from './create-adapter';
import './index.scss';

export { createAdapter };

/**
 * 向 Vue 应用注入 Mdesign3 适配器
 * @param {import('vue').App} app - Vue 应用
 * @param {object} [adapter] - 可选的自定义适配器，缺省使用完整 Mdesign3 映射
 * @returns {void}
 */
function install(app, adapter = createAdapter()) {
  app.provide(UI_ADAPTER_KEY, adapter);
}

/** Mdesign3 UI 适配器插件，供 `app.use` 注册 */
export const uiAdapter = { install };

export default uiAdapter;
