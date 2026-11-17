import { playElementsFlash } from '../../src/utils/motion.js';

describe('playElementsFlash', () => {
  it('用 box-shadow 叠色闪烁且结束后取消，不把 background 改成 transparent', async () => {
    const el = document.createElement('td');

    el.className = 'clarity-xtable--body-cell-fixed';
    el.style.backgroundColor = 'rgb(255, 252, 248)';
    document.body.appendChild(el);

    const cancel = vi.fn();

    const finished = Promise.resolve();

    const animate = vi.fn(() => ({
      finished,
      cancel,
      playState: 'finished',
    }));

    // jsdom 无 WAAPI；挂到原型上供 shouldSkipMotion / animateAll 使用
    const previous = Element.prototype.animate;

    Element.prototype.animate = animate;

    try {
      await playElementsFlash(el, 'rgba(64, 158, 255, 0.2)');

      const [keyframes, options] = animate.mock.calls[0];

      expect(options).toEqual(expect.objectContaining({ fill: 'none' }));
      expect(keyframes.every((frame) => frame.boxShadow)).toBe(true);
      expect(
        keyframes.some((frame) => frame.backgroundColor === 'transparent'),
      ).toBe(false);
      expect(cancel).toHaveBeenCalled();
      expect(el.style.boxShadow).toBe('');
      expect(el.classList.contains('clarity-xtable--flash')).toBe(false);
    } finally {
      Element.prototype.animate = previous;
      el.remove();
    }
  });
});
