import { createApp, ref, shallowRef, reactive, nextTick, h } from 'vue';

const engine = new URLSearchParams(location.search).get('engine') || 'xtable';

const adapter =
  engine === 'tanstack'
    ? await import('./comparisons.mjs')
    : engine === 'ag-grid'
      ? await import('./ag-grid.mjs')
      : null;

const [tableModule, sharedModule] =
  engine === 'xtable'
    ? await Promise.all([
        import('../../../packages/xtable/es/index.mjs'),
        import('../../../packages/shared/es/index.mjs'),
        import('../../../packages/shared/theme/index.css'),
        import('../../../packages/xtable/theme/index.css'),
      ])
    : [];

const table = ref(null);

window.nativeHost = {
  entry: 'production-bundle',
  vue: { shallowRef, reactive, h, nextTick },
  createTableActionRuntime: sharedModule?.createTableActionRuntime,
  createTableActionHost: tableModule?.createTableActionHost,

  async enableActionAudit() {
    const { accessSceneAudit } = await import(
      '../../../playground/src/scenes/audit-store.js'
    );

    window.nativeHost.accessSceneAudit = accessSceneAudit;
  },
  async enablePivot() {
    const { PivotPlugin } = await import(
      '../../../packages/plugin-pivot/es/index.mjs'
    );

    await import('../../../packages/plugin-pivot/theme/index.css');

    window.nativeHost.pivotPlugins = [PivotPlugin];

    const { createPivotQuestionConfig } = await import(
      '../../../packages/manufacturing-scenes/src/pivot-ask.js'
    );

    window.nativeHost.createPivotQuestionConfig = createPivotQuestionConfig;
  },
  table,
  engine,
  versions: { tanstack: '3.13.51', 'ag-grid': '36.2.0' },
  selectors:
    engine === 'tanstack'
      ? {
          root: '.comparison-root',
          scroller: '.comparison-scroll',
          rows: '[data-bench-row]',
          headers: '[data-bench-header]',
          cells: '[data-bench-cell]',
        }
      : engine === 'ag-grid'
        ? {
            root: '.comparison-root',
            scroller: '.ag-grid-viewport',
            rows: '.ag-grid-scrolling-container .ag-row',
            headers: '.ag-header-cell',
            cells: '.ag-grid-scrolling-container .ag-cell',
          }
        : {
            root: '.clarity-xtable',
            scroller: '.clarity-xtable--body-wrapper',
            rows: 'tr[data-v-row-key]',
            headers: 'th[data-v-col-key]',
            cells: 'td[data-v-col-key]',
          },
  mount(props, state = null) {
    if (engine !== 'xtable') {
      window.nativeHost.app = adapter.mount(props);

      return;
    }

    const app = createApp({
      setup: () => () =>
        h(tableModule.default, {
          rowKey: 'id',
          pager: false,
          ...(window.nativeHost.pivotPlugins
            ? { plugins: window.nativeHost.pivotPlugins }
            : {}),
          ...props,
          ...(state
            ? {
                filterOptionValues: state.value.filters,
                sortOrders: state.value.sorts,
                cellRules: state.value.rules,
                ...(Object.hasOwn(state.value, 'pivot')
                  ? { pivot: state.value.pivot }
                  : {}),
              }
            : {}),
          ref: table,
        }),
    }).provide(sharedModule.UI_ADAPTER_KEY, {});

    app.mount(document.querySelector('#native-host'));
    window.nativeHost.app = app;
  },
};
