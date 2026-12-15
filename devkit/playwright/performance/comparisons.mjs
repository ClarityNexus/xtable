import { createApp, ref, computed, h } from 'vue';
import { useVirtualizer } from '@tanstack/vue-virtual';

/**
 * 轻量二维虚拟器宿主，不模拟完整表格功能。
 * @param {{ data: Array<object>, columns: Array<object>, dynamic?: boolean }} props - 行数据、列定义与是否动态行高
 * @returns {{ unmount: () => void }} 卸载句柄
 */
export function mount(props) {
  const app = createApp({
    setup() {
      const scroller = ref(null);
      const rows = useVirtualizer(
        computed(() => ({
          count: props.data.length,
          getScrollElement: () => scroller.value,
          estimateSize: (index) => (props.dynamic ? 53 + (index % 5) * 16 : 45),
          overscan: 5,
        })),
      );
      const columns = useVirtualizer(
        computed(() => ({
          count: props.columns.length,
          getScrollElement: () => scroller.value,
          estimateSize: () => 120,
          horizontal: true,
          overscan: 2,
        })),
      );
      return () =>
        h('div', { class: 'comparison-root' }, [
          h(
            'div',
            {
              style: {
                height: '40px',
                overflow: 'hidden',
                position: 'relative',
              },
            },
            columns.value.getVirtualItems().map((col) =>
              h(
                'div',
                {
                  'data-bench-header': '',
                  style: {
                    position: 'absolute',
                    left: `${col.start - (columns.value.scrollOffset ?? 0)}px`,
                    width: '120px',
                  },
                },
                `c${col.index}`,
              ),
            ),
          ),
          h(
            'div',
            {
              ref: scroller,
              class: 'comparison-scroll',
              style: {
                height: '440px',
                overflow: 'auto',
                overflowAnchor: 'none',
              },
            },
            [
              h(
                'div',
                {
                  style: {
                    position: 'relative',
                    height: `${rows.value.getTotalSize()}px`,
                    width: `${columns.value.getTotalSize()}px`,
                  },
                },
                rows.value.getVirtualItems().map((row) =>
                  h(
                    'div',
                    {
                      key: row.key,
                      'data-bench-row': '',
                      'data-bench-index': row.index,
                      style: {
                        position: 'absolute',
                        top: `${row.start}px`,
                        height: `${row.size}px`,
                        width: '100%',
                      },
                    },
                    columns.value.getVirtualItems().map((col) =>
                      h(
                        'div',
                        {
                          'data-bench-cell': '',
                          style: {
                            position: 'absolute',
                            left: `${col.start}px`,
                            width: '120px',
                            height: '100%',
                            boxSizing: 'border-box',
                            borderBottom: '1px solid #ddd',
                            padding: '12px',
                          },
                        },
                        props.data[row.index].value,
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ]);
    },
  });
  app.mount(document.querySelector('#native-host'));
  return app;
}
