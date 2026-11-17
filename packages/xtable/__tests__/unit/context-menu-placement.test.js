import { resolveContextMenuPlacement } from '../../src/utils/context-menu-placement';

describe('resolveContextMenuPlacement', () => {
  const base = {
    viewportWidth: 1000,
    viewportHeight: 800,
    menuWidth: 220,
    menuHeight: 200,
    pad: 8,
    minScrollHeight: 120,
  };

  it('右下空间足够时锚在指针处', () => {
    expect(
      resolveContextMenuPlacement({
        ...base,
        clientX: 100,
        clientY: 100,
      }),
    ).toEqual({ x: 100, y: 100, maxHeight: 0 });
  });

  it('下方不够且上方够时翻到指针上方', () => {
    expect(
      resolveContextMenuPlacement({
        ...base,
        clientX: 100,
        clientY: 700,
        menuHeight: 200,
      }),
    ).toEqual({ x: 100, y: 500, maxHeight: 0 });
  });

  it('右侧不够且左侧够时翻到指针左侧', () => {
    expect(
      resolveContextMenuPlacement({
        ...base,
        clientX: 900,
        clientY: 100,
      }),
    ).toEqual({ x: 680, y: 100, maxHeight: 0 });
  });

  it('下方空间更大时贴指针下方并限制高度', () => {
    const placed = resolveContextMenuPlacement({
      ...base,
      menuHeight: 700,
      clientX: 100,
      clientY: 100,
    });

    expect(placed).toEqual({
      x: 100,
      y: 100,
      maxHeight: 692,
    });
  });

  it('上方空间更大时贴在指针上方可滚动区域', () => {
    const placed = resolveContextMenuPlacement({
      ...base,
      menuHeight: 700,
      clientX: 100,
      clientY: 700,
    });

    expect(placed.maxHeight).toBe(692);
    expect(placed.y).toBe(700 - 692);
  });
});
