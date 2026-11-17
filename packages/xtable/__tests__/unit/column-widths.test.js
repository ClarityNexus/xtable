import { defineComponent, ref, reactive, nextTick, h } from 'vue';
import { mount } from '@vue/test-utils';
import { useColumnWidths } from '../../src/hooks/use-column-widths';
import {
  resolveColumnWidthBounds,
  resolveColumnWidth,
  getCellWidthStyle,
  toPxWidth,
} from '../../src/utils/column-width';
import { mountTable, makeRows, autoCleanupDom } from './helpers/mount-table';
import { flush } from './helpers/async';

describe('flex column widths', () => {
  it.each([
    [{}, {}, { min: 80, max: Infinity }],
    [{ minWidth: 0, maxWidth: 0 }, {}, { min: 0, max: 0 }],
    [
      { minWidth: 'invalid', maxWidth: 'invalid' },
      { fallbackMax: 480 },
      { min: 80, max: 480 },
    ],
    [{ minWidth: '20px', maxWidth: '100px' }, {}, { min: 20, max: 100 }],
    [
      { type: 'selection', minWidth: 5, maxWidth: 10 },
      { measuredWidth: 30 },
      { min: 30, max: 30 },
    ],
    [
      { type: 'index', width: 10, minWidth: 5, maxWidth: 20 },
      { measuredWidth: 34 },
      { min: 5, max: 20 },
    ],
    [{ minWidth: -1, maxWidth: -5 }, {}, { min: 0, max: 0 }],
    [{ minWidth: '20%', maxWidth: '100%' }, {}, { min: 80, max: Infinity }],
    [{ minWidth: NaN, maxWidth: Infinity }, {}, { min: 80, max: Infinity }],
  ])('normalizes width bounds for %j', (column, options, expected) => {
    expect(resolveColumnWidthBounds(column, options)).toEqual(expected);
  });

  it.each([
    [{ width: 0 }, 0],
    [{ width: NaN }, 80],
    [{ width: Infinity }, 80],
    [{ width: -10 }, 0],
    [{ width: 20, minWidth: 40, maxWidth: 100 }, 40],
    [{ width: 20, minWidth: 'invalid' }, 20],
    [{ width: 20, minWidth: '50%' }, 20],
    [{ width: '0x10' }, 16],
    [{ width: 220, maxWidth: 'invalid' }, 220],
    [{ width: 220, maxWidth: '50%' }, 220],
    [{ width: '50%', maxWidth: 100 }, '50%'],
    [{ width: 220, maxWidth: 64 }, 64],
  ])('keeps rendering and cell widths consistent for %j', (col, expected) => {
    expect(resolveColumnWidth(col)).toBe(expected);
    expect(getCellWidthStyle({ col }).width).toBe(toPxWidth(expected));
  });

  it.each([NaN, Infinity, -Infinity])(
    'omits non-finite CSS widths (%s)',
    (width) => {
      expect(toPxWidth(width)).toBeUndefined();
    },
  );

  it('does not expand a clipped viewport width to the full-column minimum', () => {
    expect(
      getCellWidthStyle({
        col: { width: 200, minWidth: 100 },
        visibleWidth: 20,
      }),
    ).toEqual({ width: '20px' });
  });

  autoCleanupDom();

  let observers;

  beforeEach(() => {
    observers = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback) {
          this.callback = callback;
          this.targets = new Set();
          observers.push(this);
        }
        observe(target) {
          this.targets.add(target);
        }
        unobserve(target) {
          this.targets.delete(target);
        }
        disconnect() {
          this.targets.clear();
        }
      },
    );
  });

  afterEach(() => vi.unstubAllGlobals());

  function notifyResize(target) {
    for (const observer of observers) {
      if (observer.targets.has(target)) {
        observer.callback([
          { target, contentRect: { width: target.clientWidth, height: 80 } },
        ]);
      }
    }
  }

  function setupWidths(columns, width = 600, options = {}) {
    const leafColumns = ref(columns);
    const bodyWrapperRef = ref(null);
    const props = reactive({ fit: false, ...options });
    let api;

    const wrapper = mount(
      defineComponent({
        setup() {
          api = useColumnWidths({ leafColumns, bodyWrapperRef, props });

          return () => h('div');
        },
      }),
    );

    const resize = async (clientWidth = width) => {
      bodyWrapperRef.value = document.createElement('div');
      Object.defineProperty(bodyWrapperRef.value, 'clientWidth', {
        configurable: true,
        value: clientWidth,
      });
      await nextTick();
    };

    return { wrapper, api, leafColumns, props, resize };
  }

  it('ignores invalid user widths without clearing valid previews or commits', () => {
    const { wrapper, api } = setupWidths([{ prop: 'name', width: 100 }]);
    try {
      api.commitColumnWidth('name', 120);
      api.setPreviewWidth('name', 140);
      for (const width of [NaN, Infinity, -Infinity, -1, '150px']) {
        api.commitColumnWidth('name', width);
        api.setPreviewWidth('name', width);
        expect(api.getResizableWidth('name')).toBe(120);
        expect(api.getLayoutWidth('name')).toBe(140);
      }
      api.commitColumnWidth('name', 0);
      expect(api.virtualColumnWidths.value).toEqual([0]);
    } finally {
      wrapper.unmount();
    }
  });

  it('fills by weight without changing fixed or special columns', async () => {
    const { wrapper, api, resize } = setupWidths([
      { prop: 'code', width: 100, fixed: 'left', flex: 1 },
      { type: 'selection', width: 50, flex: 1 },
      { prop: 'name', minWidth: 100, flex: 1, resizable: false },
      { prop: 'note', minWidth: 100, flex: 2 },
      { prop: 'actions', width: 150, fixed: 'right', flex: 1 },
    ]);

    await resize(600);
    expect(api.virtualColumnWidths.value).toEqual([100, 50, 100, 200, 150]);
    expect(api.resizableWidths.value).toEqual({});
    await resize(900);
    expect(api.virtualColumnWidths.value).toEqual([100, 50, 200, 400, 150]);
    await resize(400);
    expect(api.virtualColumnWidths.value).toEqual([100, 50, 100, 100, 150]);
    wrapper.unmount();
  });

  it('clamps special-column previews and committed widths to the reactive content minimum', () => {
    const autoWidths = ref({ sel: 30 });
    let api;
    const wrapper = mount(
      defineComponent({
        setup() {
          api = useColumnWidths({
            leafColumns: ref([
              { type: 'selection', key: 'sel', width: 10, maxWidth: 20 },
            ]),
            autoWidths,
          });
          return () => h('div');
        },
      }),
    );
    expect(api.getMinimumWidth('sel')).toBe(30);
    expect(api.virtualColumnWidths.value).toEqual([30]);
    api.setPreviewWidth('sel', 5);
    expect(api.virtualColumnWidths.value).toEqual([30]);
    api.commitColumnWidth('sel', 15);
    autoWidths.value = { sel: 45 };
    expect(api.virtualColumnWidths.value).toEqual([45]);
    expect(api.getMinimumWidth('sel')).toBe(45);
    wrapper.unmount();
  });

  it('preserves explicit special widths above measured content and ignores non-finite configuration', () => {
    const wrapper = mount(
      defineComponent({
        setup() {
          const api = useColumnWidths({
            leafColumns: ref([
              { type: 'selection', key: 'sel', width: 100 },
              { type: 'index', key: 'index', width: Infinity },
            ]),
            autoWidths: ref({ sel: 30, index: 45 }),
          });
          expect(api.virtualColumnWidths.value).toEqual([100, 45]);
          return () => h('div');
        },
      }),
    );
    wrapper.unmount();
  });

  it('preserves user widths across container changes and restores flex on reset', async () => {
    const { wrapper, api, resize } = setupWidths([
      { prop: 'code', width: 100 },
      { prop: 'name', minWidth: 100, flex: 1 },
      { prop: 'note', minWidth: 100, flex: 1 },
    ]);

    await resize(600);
    api.setPreviewWidth('name', 150);
    expect(api.virtualColumnWidths.value).toEqual([100, 150, 350]);
    expect(api.resizableWidths.value).toEqual({});
    api.setPreviewWidth(null);
    expect(api.virtualColumnWidths.value).toEqual([100, 250, 250]);
    api.commitColumnWidth('name', 150);
    await resize(800);
    expect(api.virtualColumnWidths.value).toEqual([100, 150, 550]);
    api.commitColumnWidth('note', 150);
    expect(api.virtualColumnWidths.value).toEqual([100, 150, 150]);
    api.resetColumnWidths();
    expect(api.virtualColumnWidths.value).toEqual([100, 350, 350]);
    wrapper.unmount();
  });

  it('reallocates on visibility changes and honors maximum widths', async () => {
    const { wrapper, api, leafColumns, resize } = setupWidths([
      { prop: 'code', width: 100 },
      { prop: 'name', minWidth: 100, maxWidth: 200, flex: 1 },
      { prop: 'note', minWidth: 100, flex: 1 },
    ]);

    await resize(700);
    expect(api.virtualColumnWidths.value).toEqual([100, 200, 400]);
    leafColumns.value = leafColumns.value.slice(0, 2);
    expect(api.virtualColumnWidths.value).toEqual([100, 200]);
    wrapper.unmount();
  });

  it('leaves existing non-flex column sizing unchanged', async () => {
    const { wrapper, api, resize } = setupWidths([
      { prop: 'code', width: 100 },
      { prop: 'name', minWidth: 150 },
    ]);

    await resize(800);
    expect(api.virtualColumnWidths.value).toEqual([100, 150]);
    wrapper.unmount();
  });

  it('skips container reads until fit or flex is enabled and resumes on changes', async () => {
    const readWidth = vi.fn(() => 600);
    const widthSpy = vi
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockImplementation(readWidth);
    const { wrapper, api, props, leafColumns, resize } = setupWidths([
      { prop: 'name', minWidth: 100 },
    ]);
    try {
      await resize();
      const target = observers.flatMap((observer) => [...observer.targets])[0];
      Object.defineProperty(target, 'clientWidth', { get: readWidth });
      wrapper.vm.$forceUpdate();
      await nextTick();
      expect(api.virtualColumnWidths.value).toEqual([100]);
      expect(readWidth).not.toHaveBeenCalled();
      props.fit = true;
      await nextTick();
      expect(api.virtualColumnWidths.value).toEqual([600]);
      expect(readWidth).toHaveBeenCalled();
      props.fit = false;
      await nextTick();
      readWidth.mockClear();
      wrapper.vm.$forceUpdate();
      await nextTick();
      expect(api.virtualColumnWidths.value).toEqual([100]);
      expect(readWidth).not.toHaveBeenCalled();
      leafColumns.value[0].flex = 1;
      await nextTick();
      expect(api.virtualColumnWidths.value).toEqual([600]);
      expect(readWidth).toHaveBeenCalled();
      readWidth.mockReturnValue(800);
      notifyResize(target);
      await nextTick();
      expect(api.virtualColumnWidths.value).toEqual([800]);
    } finally {
      wrapper.unmount();
      widthSpy.mockRestore();
    }
  });

  it('remeasures the same container on resize and releases observer subscriptions', async () => {
    const { wrapper, api, resize } = setupWidths([
      { prop: 'name', minWidth: 100, flex: 1 },
    ]);
    try {
      await resize(600);
      const target = observers.flatMap((observer) => [...observer.targets])[0];
      const readWidth = vi.fn(() => 800);
      Object.defineProperty(target, 'clientWidth', {
        configurable: true,
        get: readWidth,
      });
      expect(api.virtualColumnWidths.value).toEqual([600]);
      notifyResize(target);
      await nextTick();
      expect(api.virtualColumnWidths.value).toEqual([800]);
    } finally {
      wrapper.unmount();
    }
    expect(observers.every((observer) => observer.targets.size === 0)).toBe(
      true,
    );
  });

  it('keeps render-based width updates when ResizeObserver is unavailable', async () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const { wrapper, api, resize } = setupWidths([
      { prop: 'name', minWidth: 100, flex: 1 },
    ]);
    try {
      await resize(600);
      expect(api.virtualColumnWidths.value).toEqual([600]);
      await resize(800);
      wrapper.vm.$forceUpdate();
      await nextTick();
      expect(api.virtualColumnWidths.value).toEqual([800]);
    } finally {
      wrapper.unmount();
    }
  });

  it('fit 按基础宽度比例填充，切换和缩小容器不压缩基础宽度', async () => {
    const { wrapper, api, props, resize } = setupWidths([
      { prop: 'code', width: 100 },
      { prop: 'name', minWidth: 200 },
      { prop: 'note', minWidth: 300 },
    ]);

    try {
      await resize(1000);
      expect(api.virtualColumnWidths.value).toEqual([100, 200, 300]);
      props.fit = true;
      expect(api.virtualColumnWidths.value).toEqual([100, 360, 540]);
      await resize(400);
      expect(api.virtualColumnWidths.value).toEqual([100, 200, 300]);
      await resize(800);
      expect(api.virtualColumnWidths.value).toEqual([100, 280, 420]);
      props.fit = false;
      expect(api.virtualColumnWidths.value).toEqual([100, 200, 300]);
    } finally {
      wrapper.unmount();
    }
  });

  it('fit 遵守上限并重新分配，保留特殊、固定和用户覆盖列', async () => {
    const { wrapper, api, leafColumns, resize } = setupWidths(
      [
        { type: 'selection', width: 50 },
        { prop: 'code', minWidth: 100, fixed: 'left' },
        { prop: 'name', minWidth: 100, maxWidth: 200 },
        { prop: 'note', minWidth: 100, resizable: false },
      ],
      800,
      { fit: true },
    );

    try {
      await resize();
      expect(api.virtualColumnWidths.value).toEqual([50, 100, 200, 450]);
      api.setPreviewWidth('note', 150);
      expect(api.virtualColumnWidths.value).toEqual([50, 100, 200, 150]);
      expect(api.resizableWidths.value).toEqual({});
      api.setPreviewWidth(null);
      expect(api.virtualColumnWidths.value).toEqual([50, 100, 200, 450]);
      api.commitColumnWidth('note', 150);
      await resize(1000);
      expect(api.virtualColumnWidths.value).toEqual([50, 100, 200, 150]);
      api.resetColumnWidths();
      expect(api.virtualColumnWidths.value).toEqual([50, 100, 200, 650]);
      leafColumns.value = leafColumns.value.slice(0, 2);
      expect(api.virtualColumnWidths.value).toEqual([50, 100]);
    } finally {
      wrapper.unmount();
    }
  });

  it('fit 不叠加显式 flex，也不在 flex 被拖拽锁定后启用兜底分配', async () => {
    const { wrapper, api, resize } = setupWidths(
      [
        { prop: 'name', minWidth: 100 },
        { prop: 'note', flex: 1, minWidth: 100 },
      ],
      600,
      { fit: true },
    );

    try {
      await resize();
      expect(api.virtualColumnWidths.value).toEqual([100, 500]);
      api.commitColumnWidth('note', 150);
      expect(api.virtualColumnWidths.value).toEqual([100, 150]);
    } finally {
      wrapper.unmount();
    }
  });

  it.each([false, true])(
    'synchronizes grouped headers, body and virtual widths (virtualX=%s)',
    async (virtualX) => {
      let clientWidth = 600;
      const widthSpy = vi
        .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
        .mockImplementation(() => clientWidth);
      const wrapper = mountTable({
        data: makeRows(2),
        virtualScrollX: virtualX,
        showSummary: true,
        columns: [
          {
            label: 'Details',
            children: [
              { prop: 'id', width: 100 },
              { prop: 'name', minWidth: 100, flex: 1 },
            ],
          },
          { prop: 'note', width: 120, fixed: 'right' },
          { prop: 'actions', width: 80, fixed: 'right' },
        ],
      });

      try {
        await flush();
        expect(
          wrapper.find('.clarity-xtable--header-wrapper').classes(),
        ).toContain('clarity-xtable--header-multi');
        expect(
          wrapper.findAll('col[data-v-col-key="name"]').length,
        ).toBeGreaterThanOrEqual(2);
        wrapper.findAll('col[data-v-col-key="name"]').forEach((col) => {
          expect(col.element.style.width).toBe('300px');
        });
        expect(
          wrapper.find('th[data-v-col-key="name"]').element.style.width,
        ).toBe('300px');
        expect(wrapper.find('td[data-v-col-key="name"]').exists()).toBe(true);
        expect(
          wrapper.find('th[data-v-col-key="note"]').element.style.right,
        ).toBe('80px');
        wrapper
          .findAll('table')
          .forEach((table) => expect(table.element.style.width).toBe('600px'));

        const nameCol = wrapper.vm.getFullColumns()[0].children[1];
        wrapper.vm.onHeaderDragend(180, 300, nameCol);
        await flush();
        clientWidth = 800;
        await wrapper.setProps({ stripe: true });
        notifyResize(wrapper.find('.clarity-xtable--body-wrapper').element);
        await flush();
        expect(
          wrapper.find('col[data-v-col-key="name"]').element.style.width,
        ).toBe('180px');
        wrapper.vm.resetColumnWidths();
        await flush();
        expect(
          wrapper.find('col[data-v-col-key="name"]').element.style.width,
        ).toBe('500px');
      } finally {
        wrapper.unmount();
        widthSpy.mockRestore();
      }
    },
  );

  it('previews mouse dragging, preserves the committed width and restores canceled drags', async () => {
    let paint;
    const raf = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((callback) => {
        paint = callback;

        return 1;
      });
    const cancel = vi
      .spyOn(window, 'cancelAnimationFrame')
      .mockImplementation(() => {});
    const widthSpy = vi
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockReturnValue(600);
    const wrapper = mountTable({
      data: makeRows(1),
      columns: [
        { prop: 'id', width: 100 },
        { prop: 'name', flex: 1, minWidth: 100 },
        { prop: 'note', flex: 1, minWidth: 100 },
      ],
    });

    try {
      await flush();
      expect(
        wrapper.find('.clarity-xtable--header-wrapper').classes(),
      ).not.toContain('clarity-xtable--header-multi');
      const th = wrapper.find('th[data-v-col-key="name"]');
      const handle = th.find('.clarity-xtable--column-resize-handle');
      Object.defineProperty(th.element, 'offsetWidth', { value: 250 });
      await handle.trigger('mousedown', { clientX: 100 });
      document.dispatchEvent(new MouseEvent('mousemove', { clientX: 50 }));
      paint();
      await flush();
      expect(
        wrapper.find('col[data-v-col-key="name"]').element.style.width,
      ).toBe('200px');
      expect(
        wrapper.find('col[data-v-col-key="note"]').element.style.width,
      ).toBe('300px');
      expect(wrapper.emitted('header-dragend')).toBeUndefined();
      document.dispatchEvent(new MouseEvent('mouseup', { clientX: 50 }));
      await flush();
      expect(wrapper.emitted('header-dragend')[0].slice(0, 2)).toEqual([
        200, 250,
      ]);
      expect(
        wrapper.find('col[data-v-col-key="name"]').element.style.width,
      ).toBe('200px');

      wrapper.vm.resetColumnWidths();
      await flush();
      await handle.trigger('mousedown', { clientX: 100 });
      document.dispatchEvent(new MouseEvent('mousemove', { clientX: 50 }));
      paint();
      await flush();
      window.dispatchEvent(
        new CustomEvent('appstate-change', {
          detail: { appState: 'afterhidden' },
        }),
      );
      await flush();
      expect(
        wrapper.find('col[data-v-col-key="name"]').element.style.width,
      ).toBe('250px');
    } finally {
      wrapper.unmount();
      widthSpy.mockRestore();
      raf.mockRestore();
      cancel.mockRestore();
    }
  });

  it('clears resize readout when pointer leaves the header', async () => {
    const wrapper = mountTable({
      data: makeRows(2),
      columns: [
        { prop: 'id', width: 100 },
        { prop: 'name', width: 171 },
      ],
    });

    await flush();

    const th = wrapper.find('th[data-v-col-key="name"]');
    const handle = th.find('.clarity-xtable--column-resize-handle');
    const header = wrapper.find('.clarity-xtable--header-wrapper').element;
    const guide = wrapper.find('.clarity-xtable--col-resize-guide').element;
    const readout = guide.querySelector('.clarity-xtable--resize-readout');

    expect(handle.exists()).toBe(true);
    Object.defineProperty(th.element, 'offsetWidth', {
      configurable: true,
      value: 171,
    });

    handle.element.dispatchEvent(
      new MouseEvent('mousemove', { bubbles: true }),
    );
    expect(
      guide.classList.contains('clarity-xtable--col-resize-guide-hover'),
    ).toBe(true);
    expect(readout.textContent).toBe('171');

    header.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));
    expect(
      guide.classList.contains('clarity-xtable--col-resize-guide-hover'),
    ).toBe(false);

    wrapper.unmount();
  });
});
