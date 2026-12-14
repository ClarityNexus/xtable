import { useLocale } from '@claritynexus/shared';
import zhCN from '../locales/zh-cn';

/**
 * 以表格中文语言包为默认值，接入共享的响应式国际化能力
 * @returns {*} 当前语言状态与翻译函数
 */
export function useI18n() {
  return useLocale(zhCN);
}
