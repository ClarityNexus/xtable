import { describe, expect, it, afterEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { ref, nextTick, h } from 'vue';
import {
  Popper,
  Tooltip,
  createPopper,
  THEME_SCOPE_KEY,
  normalizeOffset,
  resolvePopperOptions,
} from '@claritynexus/shared';

describe('Popper / Tooltip', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('inherits a reactive scope across Teleport without theming unrelated poppers', async () => {
    const scope = ref({
      theme: 'spreadsheet',
      size: 'small',
    });
    const themed = mount(Popper, {
      props: { visible: true, content: 'Themed' },
      global: { provide: { [THEME_SCOPE_KEY]: scope } },
      attachTo: document.body,
    });
    const plain = mount(Popper, {
      props: { visible: true, content: 'Plain' },
      attachTo: document.body,
    });
    try {
      await flushPromises();
      const panels = document.querySelectorAll('.clarity-popper');
      expect(panels[0].getAttribute('data-clarity-theme')).toBe('spreadsheet');
      expect(panels[1].hasAttribute('data-clarity-theme')).toBe(false);
      scope.value = {
        theme: 'default',
        size: 'large',
      };
      await nextTick();
      expect(panels[0].getAttribute('data-clarity-theme')).toBe('default');
      expect(panels[0].classList.contains('clarity-popper--large')).toBe(true);
      expect(panels[0].classList.contains('clarity-popper--small')).toBe(false);
      scope.value = { theme: 'default', size: 'default' };
      await nextTick();
      expect(panels[0].classList.contains('clarity-popper--default')).toBe(
        true,
      );
      expect(panels[0].classList.contains('clarity-popper--large')).toBe(false);
      scope.value = {};
      await nextTick();
      expect(panels[0].hasAttribute('data-clarity-theme')).toBe(false);
      expect(panels[0].classList.contains('clarity-popper--default')).toBe(
        false,
      );
    } finally {
      themed.unmount();
      plain.unmount();
    }
  });

  it('command-created poppers follow the reference scope and clean up on disposal', async () => {
    const scope = document.createElement('div');
    scope.setAttribute('data-clarity-theme', 'spreadsheet');
    scope.classList.add('clarity-xtable--small');
    const trigger = document.createElement('button');
    scope.append(trigger);
    document.body.append(scope);
    const cleanup = createPopper({
      trigger,
      app: { appContext: null },
      props: { content: 'Command' },
    });
    try {
      await flushPromises();
      const panel = document.querySelector('.clarity-popper');
      expect(panel.getAttribute('data-clarity-theme')).toBe('spreadsheet');
      expect(panel.classList.contains('clarity-popper--small')).toBe(true);
      scope.classList.replace('clarity-xtable--small', 'clarity-xtable--large');
      scope.setAttribute('data-clarity-theme', 'default');
      await flushPromises();
      expect(panel.getAttribute('data-clarity-theme')).toBe('default');
      expect(panel.classList.contains('clarity-popper--large')).toBe(true);
    } finally {
      cleanup();
    }
    expect(document.querySelector('.clarity-popper')).toBeNull();
  });

  it('normalizeOffset 支持数字与元组', () => {
    expect(normalizeOffset(8)).toEqual([0, 8]);
    expect(normalizeOffset([2, 6])).toEqual([2, 6]);
    expect(normalizeOffset()).toEqual([0, 12]);
  });

  it('resolvePopperOptions 始终包含 offset / flip', () => {
    const options = resolvePopperOptions({
      placement: 'top',
      strategy: 'fixed',
      offset: 5,
      maxWidth: true,
    });

    const names = options.modifiers.map((item) => item.name);

    expect(names).toEqual(
      expect.arrayContaining(['offset', 'flip', 'preventOverflow', 'maxWidth']),
    );
  });

  it('Tooltip hover 显示内容', async () => {
    const wrapper = mount(Tooltip, {
      props: {
        content: '提示文案',
        placement: 'top',
        showAfter: 0,
        hideAfter: 0,
      },
      slots: {
        default: () => h('button', { type: 'button' }, '触发'),
      },
      attachTo: document.body,
    });

    await flushPromises();

    const trigger = wrapper.find('button');

    await trigger.trigger('mouseenter');
    await nextTick();
    await flushPromises();

    expect(document.body.textContent).toContain('提示文案');

    wrapper.unmount();
  });

  it('Popper 受控 visible + effect none', async () => {
    const visible = ref(false);

    const wrapper = mount(
      {
        setup() {
          return () =>
            h(
              Popper,
              {
                visible: visible.value,
                'onUpdate:visible': (value) => {
                  visible.value = value;
                },
                effect: 'none',
                showArrow: false,
                maxWidth: false,
                trigger: 'manual',
                content: '面板',
              },
              {
                default: () => h('button', { type: 'button' }, '开'),
              },
            );
        },
      },
      { attachTo: document.body },
    );

    expect(document.querySelector('.clarity-popper')).toBeNull();

    visible.value = true;
    await nextTick();
    await flushPromises();

    expect(document.querySelector('.clarity-popper--plain')).toBeTruthy();
    expect(document.body.textContent).toContain('面板');

    wrapper.unmount();
  });
});
