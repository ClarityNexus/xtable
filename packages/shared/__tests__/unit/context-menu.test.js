import { ref, nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { ContextMenu, THEME_SCOPE_KEY } from '@claritynexus/shared';

describe('shared context menu key boundaries', () => {
  it('updates theme and density on both open menu shells', async () => {
    const scope = ref({
      theme: 'spreadsheet',
      size: 'small',
    });
    const wrapper = mount(ContextMenu, {
      attachTo: document.body,
      props: {
        visible: true,
        items: [
          {
            key: 'parent',
            label: 'Parent',
            children: [{ key: 'child', label: 'Child' }],
          },
        ],
      },
      global: { provide: { [THEME_SCOPE_KEY]: scope } },
    });

    try {
      document
        .querySelector('[aria-haspopup="menu"]')
        .dispatchEvent(new MouseEvent('mouseenter'));
      await nextTick();
      for (const theme of ['spreadsheet', 'default']) {
        for (const size of ['small', 'large', 'default']) {
          scope.value = {
            theme,
            size,
          };
          await nextTick();
          const shells = document.querySelectorAll(
            '.clarity-xtable--context-menu-shell',
          );
          expect(shells).toHaveLength(2);
          for (const shell of shells) {
            expect(shell.getAttribute('data-clarity-theme')).toBe(theme);
            expect(
              shell.classList.contains(
                'clarity-xtable--context-menu-shell--small',
              ),
            ).toBe(size === 'small');
            expect(
              shell.classList.contains(
                'clarity-xtable--context-menu-shell--large',
              ),
            ).toBe(size === 'large');
            expect(
              shell.classList.contains(
                'clarity-xtable--context-menu-shell--default',
              ),
            ).toBe(size === 'default');
          }
        }
      }
      scope.value = {};
      await nextTick();
      for (const shell of document.querySelectorAll(
        '.clarity-xtable--context-menu-shell',
      )) {
        expect(shell.hasAttribute('data-clarity-theme')).toBe(false);
        for (const size of ['small', 'default', 'large']) {
          expect(
            shell.classList.contains(
              `clarity-xtable--context-menu-shell--${size}`,
            ),
          ).toBe(false);
        }
      }
    } finally {
      wrapper.unmount();
    }
  });

  it.each([0, ''])(
    'opens key %j and closes the submenu before the main menu on Escape',
    async (key) => {
      const onClose = vi.fn();
      const onSelect = vi.fn();
      const child = { key: 'child', label: 'Child' };
      const wrapper = mount(ContextMenu, {
        attachTo: document.body,
        props: {
          visible: true,
          items: [{ key, label: 'Parent', children: [child] }],
          onClose,
          onSelect,
        },
      });

      try {
        const parent = document.querySelector('[aria-haspopup="menu"]');
        parent.dispatchEvent(new MouseEvent('mouseenter'));
        await nextTick();
        expect(parent.getAttribute('aria-expanded')).toBe('true');
        expect(
          document.querySelector('.clarity-xtable--context-submenu')
            ?.textContent,
        ).toContain('Child');

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        await nextTick();
        expect(
          document.querySelector('.clarity-xtable--context-submenu'),
        ).toBeNull();
        expect(onClose).not.toHaveBeenCalled();

        parent.click();
        await nextTick();
        document
          .querySelector('.clarity-xtable--context-submenu button')
          .click();
        expect(onSelect).toHaveBeenCalledWith(child);

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        await nextTick();
        expect(onClose).not.toHaveBeenCalled();
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        expect(onClose).toHaveBeenCalledTimes(1);
      } finally {
        wrapper.unmount();
      }
      expect(
        document.querySelector('.clarity-xtable--context-menu'),
      ).toBeNull();
    },
  );
});
