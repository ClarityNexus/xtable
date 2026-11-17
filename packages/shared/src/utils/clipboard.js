let copiedText = '';

/**
 * 记录最近复制的纯文本，供无法读取系统剪贴板时回退使用
 * @param {*} text - 要记录的文本值
 */
function rememberText(text) {
  copiedText = text == null ? '' : String(text);
}

/**
 * 通过临时文本域执行浏览器复制命令，并同步本地文本缓存
 * @param {*} text - 要复制的文本值
 */
export function writeClipboard(text) {
  rememberText(text);

  const area = document.createElement('textarea');

  area.value = copiedText;
  area.setAttribute('readonly', '');
  area.style.cssText = 'position:fixed;left:-9999px;top:0';
  document.body.appendChild(area);
  area.select();
  document.execCommand('copy');
  area.remove();
}

/**
 * 尝试通过浏览器粘贴命令读取文本，失败时返回最近复制的缓存
 * @returns {string} 粘贴得到的文本或缓存文本
 */
export function readClipboard() {
  let pasted = '';

  const area = document.createElement('textarea');

  area.setAttribute('readonly', '');
  area.style.cssText = 'position:fixed;left:-9999px;top:0';
  area.addEventListener('paste', (event) => {
    pasted = event.clipboardData?.getData('text/plain') || '';
    event.preventDefault();
    event.stopPropagation();
  });
  document.body.appendChild(area);
  area.focus();
  document.execCommand('paste');

  const text = pasted || area.value || copiedText;

  area.remove();

  if (text) rememberText(text);

  return text;
}

/**
 * 仅更新本地剪贴板缓存，不执行系统剪贴板操作
 * @param {*} text - 要缓存的文本值
 */
export function noteClipboard(text) {
  rememberText(text);
}
