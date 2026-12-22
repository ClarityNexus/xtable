import { computed, defineComponent, provide } from 'vue';
import {
  THEME_SCOPE_KEY,
  TABLE_COMPONENT_KEY,
  useUI,
} from '@claritynexus/shared';
import { gridRootAttrs } from './utils/grid-aria';
import {
  resolveMergedProps,
  collectPluginProps,
  pickWrapperFallthroughAttrs,
} from './plugins/plugin-props';
import { resolveTablePlugins } from './plugins/plugin-bootstrap';
import { useTablePipeline } from './hooks/use-table-pipeline';
import { useI18n } from './hooks/use-i18n';
import { clarityTableProps } from './interface';
import { clarityTableEmits } from './emits';
import TableHeader from './components/header';
import TableBody from './components/body';
import TablePager from './components/pager';
import TableContextMenuHost from './components/context-menu-host';

const ClarityXTable = defineComponent({
  name: 'ClarityXTable',
  inheritAttrs: false,
  props: {
    ...clarityTableProps,
  },
  emits: clarityTableEmits,

  setup(props, { slots, emit, expose, attrs }) {
    provide(TABLE_COMPONENT_KEY, ClarityXTable);

    const plugins = resolveTablePlugins(props.plugins);

    const pluginPropDefs = collectPluginProps(plugins);

    const mergedProps = resolveMergedProps(
      attrs,
      clarityTableProps,
      pluginPropDefs,
      props,
    );

    const wrapperAttrs = () =>
      pickWrapperFallthroughAttrs(attrs, pluginPropDefs);

    const {
      host,
      wrapperRef,
      tableElRef,
      tableClass,
      tableStyle,
      renderColumns,
      headerRenderColumns,
      headerRenderRows,
      visibleTableWidth,
      headerVisibleTableWidth,
      totalColumnWidth,
      leftFixedCount,
      headerSpacerCol,
      layoutWidths,
      visibleRows,
      listStartY,
      expandedKeysSet,
      stickyGroupRow,
      pagedData,
      allLeafColumns,
    } = useTablePipeline({
      props: mergedProps,
      attrs,
      emit,
      expose,
      plugins,
      emits: clarityTableEmits,
    });

    const { t } = useI18n();

    const UI = useUI();

    const themeScope = computed(() => ({
      theme: props.theme,
      size: props.size,
    }));

    provide(THEME_SCOPE_KEY, themeScope);

    return () => {
      const fallthrough = wrapperAttrs();

      const { Loading } = UI;

      return (
        <div
          {...fallthrough}
          class={[
            'clarity-xtable',
            `clarity-xtable--${props.size}`,
            fallthrough.class,
          ]}
          data-clarity-theme={props.theme}
          ref={wrapperRef}
        >
          {slots.header?.()}

          <Loading loading={props.loading && !slots.loading}>
            <div
              ref={tableElRef}
              class={tableClass.value}
              style={tableStyle.value}
              {...gridRootAttrs({
                label: t('clarity.xtable.grid'),
                rowCount:
                  (props.showHeader ? headerRenderRows.value.length : 0) +
                  pagedData.value.length +
                  (props.showSummary ? 1 : 0) +
                  (expandedKeysSet.value?.size || 0),
                columnCount: allLeafColumns.value.length,
                multiselectable: !!props.rowSelection,
                readOnly: !props.editable,
                tree: !!props.treeProps,
              })}
            >
              <div class="clarity-xtable--col-resize-guide">
                <span class="clarity-xtable--resize-readout" />
              </div>
              {props.rowResize ? (
                <div class="clarity-xtable--row-resize-guide">
                  <span class="clarity-xtable--resize-readout" />
                </div>
              ) : null}

              {host.renderSlots('chrome')}

              <TableHeader
                renderColumns={headerRenderColumns.value}
                headerRenderRows={headerRenderRows.value}
                visibleTableWidth={headerVisibleTableWidth.value}
                totalColumnWidth={totalColumnWidth.value}
                leftFixedCount={leftFixedCount.value}
                spacerCol={headerSpacerCol.value}
                layoutWidths={layoutWidths.value}
              />

              <TableBody
                renderColumns={renderColumns.value}
                visibleTableWidth={visibleTableWidth.value}
                totalColumnWidth={totalColumnWidth.value}
                layoutWidths={layoutWidths.value}
                list={visibleRows.value}
                listStartY={listStartY.value}
                stickyGroupRow={stickyGroupRow.value}
              >
                {{
                  empty: slots.empty,
                  append: slots.append,
                  loading: slots.loading,
                }}
              </TableBody>

              <TableContextMenuHost />

              {host.renderSlots('overlay')}

              {props.loading && slots.loading ? (
                <div
                  class="clarity-xtable--loading"
                  role="status"
                >
                  {slots.loading()}
                </div>
              ) : null}

              {slots.footer && (
                <div class="clarity-xtable--footer">{slots.footer()}</div>
              )}
            </div>
          </Loading>

          <TablePager>{{ pagination: slots.pagination }}</TablePager>
        </div>
      );
    };
  },
});

export default ClarityXTable;
