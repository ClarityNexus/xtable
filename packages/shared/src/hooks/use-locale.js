import { hasInjectionContext } from 'vue';
import { useI18n } from 'vue-i18n';
import zhCN from '../locales/zh-cn';

/**
 * 按点分路径读取嵌套语言包中的消息
 * @param {Record<string, *>} messages - 嵌套语言包，消息叶值与嵌套层级由调用方定义
 * @param {string} id - 点分消息标识
 * @returns {*} 找到的消息值，路径不存在时为 undefined
 */
function resolveMessage(messages, id) {
  return id.split('.').reduce((obj, key) => obj?.[key], messages);
}

/**
 * 替换消息中的具名占位符，缺失的参数保留原占位符
 * @param {string} msg - 消息模板
 * @param {Record<string, *>} values - 占位符参数映射，值可为任意可字符串化的业务值
 * @returns {string} 插值后的消息文本
 */
function interpolate(msg, values) {
  return msg.replace(/\{(\w+)\}/g, (_, key) =>
    key in values ? String(values[key]) : `{${key}}`,
  );
}

/**
 * 获取翻译能力，优先使用全局 i18n，再回退到指定语言包与中文语言包
 * @param {Record<string, *>} [messages] - 本地回退嵌套语言包，字段与消息叶值由调用方定义，默认简体中文语言包
 * @returns {{t: (key: string, ...args: Array<*>) => string}} 包含消息翻译方法的对象
 */
export function useLocale(messages = zhCN) {
  let i18n;

  if (hasInjectionContext()) {
    try {
      i18n = useI18n({ useScope: 'global' });
    } catch (error) {
      // vue-i18n 11 的 27/31 表示应用未安装或未提供实例，其余错误必须暴露
      if (error.code !== 27 && error.code !== 31) throw error;
    }
  }

  /**
   * 翻译消息并插值，所有语言包均缺失时返回消息标识
   * @param {string} id - 消息标识
   * @param {Record<string, *>} [values] - 插值参数映射，值由调用方定义，默认为空对象
   * @returns {string} 翻译后的消息或原标识
   */
  function t(id, values = {}) {
    if (i18n) {
      const translated = i18n.t(id, values);

      if (translated !== id) return translated;
    }

    const msg = resolveMessage(messages, id) ?? resolveMessage(zhCN, id);

    return typeof msg === 'string' ? interpolate(msg, values) : id;
  }

  return { t };
}
