import { inject } from 'vue';
import {
  BODY_SHELL_KEY,
  BODY_LAYOUT_KEY,
  BODY_SELECTION_KEY,
  BODY_EDIT_KEY,
  BODY_NAV_KEY,
  BODY_EXPAND_KEY,
} from '../constants/inject';

/**
 * 读取表体领域 inject（不摊平为兼容袋）
 * @returns {{
 *   shell: object,
 *   layout: object,
 *   selection: object,
 *   edit: object,
 *   nav: object,
 *   expand: object
 * }} 领域上下文
 */
export function useInjectedBodyCtx() {
  return {
    shell: inject(BODY_SHELL_KEY),
    layout: inject(BODY_LAYOUT_KEY),
    selection: inject(BODY_SELECTION_KEY),
    edit: inject(BODY_EDIT_KEY),
    nav: inject(BODY_NAV_KEY),
    expand: inject(BODY_EXPAND_KEY),
  };
}
