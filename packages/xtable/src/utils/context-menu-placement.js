/**
 * 按右键点相对视口的上下/左右空间，计算菜单锚点与可选最大高度
 * 优先右下；下方不够则翻到上方，右侧不够则翻到左侧；两侧都不够则贴边并限制高度
 * @param {{
 *   clientX: number,
 *   clientY: number,
 *   viewportWidth: number,
 *   viewportHeight: number,
 *   menuWidth: number,
 *   menuHeight: number,
 *   pad?: number,
 *   minScrollHeight?: number
 * }} options - 指针坐标、视口与菜单尺寸
 * @returns {{ x: number, y: number, maxHeight: number }} 菜单位置与滚动高度（0 表示不限制）
 */
export function resolveContextMenuPlacement({
  clientX,
  clientY,
  viewportWidth,
  viewportHeight,
  menuWidth,
  menuHeight,
  pad = 8,
  minScrollHeight = 120,
}) {
  const spaceBelow = viewportHeight - clientY - pad;

  const spaceAbove = clientY - pad;

  const spaceRight = viewportWidth - clientX - pad;

  const spaceLeft = clientX - pad;

  let y;

  let maxHeight = 0;

  if (menuHeight <= spaceBelow) {
    y = clientY;
  } else if (menuHeight <= spaceAbove) {
    y = clientY - menuHeight;
  } else if (spaceBelow >= spaceAbove) {
    y = clientY;
    maxHeight = Math.max(minScrollHeight, spaceBelow);
  } else {
    maxHeight = Math.max(minScrollHeight, spaceAbove);
    y = clientY - maxHeight;
  }

  let x;

  if (menuWidth <= spaceRight) {
    x = clientX;
  } else if (menuWidth <= spaceLeft) {
    x = clientX - menuWidth;
  } else {
    x = Math.min(clientX, viewportWidth - menuWidth - pad);
  }

  const maxX = Math.max(pad, viewportWidth - menuWidth - pad);

  const maxY =
    maxHeight > 0
      ? Math.max(pad, viewportHeight - maxHeight - pad)
      : Math.max(pad, viewportHeight - menuHeight - pad);

  return {
    x: Math.min(Math.max(pad, x), maxX),
    y: Math.min(Math.max(pad, y), maxY),
    maxHeight,
  };
}
