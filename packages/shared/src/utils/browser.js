/**
 * 判断值是否为当前浏览器窗口，服务端环境返回 false
 * @param {*} val - 要检查的值
 * @returns {boolean} 是否为当前窗口
 */
export function isWindow(val) {
  return typeof window !== 'undefined' && val === window;
}

/**
 * 根据用户代理判断当前浏览器是否为版本低于 120 的 Firefox
 * @returns {boolean} 是否为需兼容的旧版 Firefox
 */
export function isLegacyFirefox() {
  if (typeof window === 'undefined') return false;

  const match = window.navigator.userAgent.match(/Firefox\/(\d+)/i);

  return match !== null && parseInt(match[1], 10) < 120;
}
