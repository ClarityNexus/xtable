import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  defineComponent,
  getCurrentInstance,
  h,
  nextTick,
  reactive,
  ref,
} from 'vue';
import { render } from 'vitest-browser-vue';
import { useColumnWidths } from '../../src/hooks/use-column-widths';

describe('列宽分配和容器变化', () => {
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

  async function setupWidths(columns, width = 600, options = {}) {
    const leafColumns = ref(columns);
    const bodyWrapperRef = ref(null);
    const props = reactive({ fit: false, ...options });
    let api;
    let instance;

    const screen = await render(
      defineComponent({
        setup() {
          instance = getCurrentInstance();
          api = useColumnWidths({ leafColumns, bodyWrapperRef, props });
          return () => h('div');
        },
      }),
    );

    const resize = async (clientWidth = width) => {
      const previous = bodyWrapperRef.value;
      const target = document.createElement('div');
      target.style.width = `${clientWidth}px`;
      screen.container.appendChild(target);
      bodyWrapperRef.value = target;
      await nextTick();
      previous?.remove();
    };

    return {
      screen,
      api,
      leafColumns,
      props,
      resize,
      forceUpdate: () => instance.proxy.$forceUpdate(),
    };
  }

  it('忽略无效列宽并保留已提交和预览宽度', async () => {
    const { screen, api } = await setupWidths([{ prop: 'name', width: 100 }]);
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
      screen.unmount();
    }
  });

  it('容器变化时按权重分配弹性列且不改变固定列和特殊列', async () => {
    const { screen, api, resize } = await setupWidths([
      { prop: 'code', width: 100, fixed: 'left', flex: 1 },
      { type: 'selection', width: 50, flex: 1 },
      { prop: 'name', minWidth: 100, flex: 1, resizable: false },
      { prop: 'note', minWidth: 100, flex: 2 },
      { prop: 'actions', width: 150, fixed: 'right', flex: 1 },
    ]);
    try {
      await resize(600);
      expect(api.virtualColumnWidths.value).toEqual([100, 50, 100, 200, 150]);
      expect(api.resizableWidths.value).toEqual({});
      await resize(900);
      expect(api.virtualColumnWidths.value).toEqual([100, 50, 200, 400, 150]);
      await resize(400);
      expect(api.virtualColumnWidths.value).toEqual([100, 50, 100, 100, 150]);
    } finally {
      screen.unmount();
    }
  });

  it('特殊列的预览和提交宽度不小于变化后的内容宽度', async () => {
    const autoWidths = ref({ sel: 30 });
    let api;
    const screen = await render(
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
    try {
      expect(api.getMinimumWidth('sel')).toBe(30);
      expect(api.virtualColumnWidths.value).toEqual([30]);
      api.setPreviewWidth('sel', 5);
      expect(api.virtualColumnWidths.value).toEqual([30]);
      api.commitColumnWidth('sel', 15);
      autoWidths.value = { sel: 45 };
      expect(api.virtualColumnWidths.value).toEqual([45]);
      expect(api.getMinimumWidth('sel')).toBe(45);
    } finally {
      screen.unmount();
    }
  });

  it('特殊列保留较大的指定宽度并忽略无穷宽度', async () => {
    const screen = await render(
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
    screen.unmount();
  });

  it('容器变化时保留用户宽度并在重置后恢复弹性分配', async () => {
    const { screen, api, resize } = await setupWidths([
      { prop: 'code', width: 100 },
      { prop: 'name', minWidth: 100, flex: 1 },
      { prop: 'note', minWidth: 100, flex: 1 },
    ]);
    try {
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
    } finally {
      screen.unmount();
    }
  });

  it('列隐藏后重新分配宽度并遵守最大宽度', async () => {
    const { screen, api, leafColumns, resize } = await setupWidths([
      { prop: 'code', width: 100 },
      { prop: 'name', minWidth: 100, maxWidth: 200, flex: 1 },
      { prop: 'note', minWidth: 100, flex: 1 },
    ]);
    try {
      await resize(700);
      expect(api.virtualColumnWidths.value).toEqual([100, 200, 400]);
      leafColumns.value = leafColumns.value.slice(0, 2);
      expect(api.virtualColumnWidths.value).toEqual([100, 200]);
    } finally {
      screen.unmount();
    }
  });

  it('容器变化时不改变非弹性列宽度', async () => {
    const { screen, api, resize } = await setupWidths([
      { prop: 'code', width: 100 },
      { prop: 'name', minWidth: 150 },
    ]);
    try {
      await resize(800);
      expect(api.virtualColumnWidths.value).toEqual([100, 150]);
    } finally {
      screen.unmount();
    }
  });

  it('开启自适应或弹性列后读取容器宽度，关闭后停止读取', async () => {
    const readWidth = vi.fn(() => 600);
    const widthSpy = vi
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockImplementation(readWidth);
    const { screen, api, props, leafColumns, resize, forceUpdate } =
      await setupWidths([{ prop: 'name', minWidth: 100 }]);
    try {
      await resize();
      const target = observers.flatMap((observer) => [...observer.targets])[0];
      Object.defineProperty(target, 'clientWidth', { get: readWidth });
      forceUpdate();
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
      forceUpdate();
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
      screen.unmount();
      widthSpy.mockRestore();
    }
  });

  it('容器尺寸变化后重新测量并在卸载时取消观察', async () => {
    const { screen, api, resize } = await setupWidths([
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
      screen.unmount();
    }
    expect(observers.every((observer) => observer.targets.size === 0)).toBe(
      true,
    );
  });

  it('没有尺寸观察器时仍可在重新渲染后更新宽度', async () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const { screen, api, resize, forceUpdate } = await setupWidths([
      { prop: 'name', minWidth: 100, flex: 1 },
    ]);
    try {
      await resize(600);
      expect(api.virtualColumnWidths.value).toEqual([600]);
      await resize(800);
      forceUpdate();
      await nextTick();
      expect(api.virtualColumnWidths.value).toEqual([800]);
    } finally {
      screen.unmount();
    }
  });

  it('自适应按基础宽度比例填充且不压缩基础宽度', async () => {
    const { screen, api, props, resize } = await setupWidths([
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
      screen.unmount();
    }
  });

  it('自适应遵守宽度上限并保留特殊、固定和用户调整列', async () => {
    const { screen, api, leafColumns, resize } = await setupWidths(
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
      screen.unmount();
    }
  });

  it('自适应不叠加弹性分配，锁定弹性列后不再填充', async () => {
    const { screen, api, resize } = await setupWidths(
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
      screen.unmount();
    }
  });
});
