import { computed } from 'vue';
import {
  COLUMN_INDEX,
  getColumnKey,
  VIRTUAL_COL_KEY_ATTR,
} from '@claritynexus/shared';
import { VIRTUAL_SPACER, VIRTUAL_SPACER_WIDTH } from '../constants/column';
import { resolveColumnWidth, toPxWidth } from '../utils/column-width';

export default {
  name: 'TableColgroup',
  inheritAttrs: false,
  props: {
    /**
     * 渲染列宽的列列表，内部 Symbol 保存列索引、列键和虚拟占位信息
     * @type {Array<{
     *   prop?: string,
     *   key?: string,
     *   type?: string,
     *   width?: number|string,
     *   minWidth?: number|string,
     *   maxWidth?: number|string,
     *   [key: string]: *
     * }>}
     */
    columns: { type: Array, required: true },
    /**
     * 按动态列键保存的布局宽度映射
     * @type {{[columnKey: string]: number}|null}
     */
    layoutWidths: { type: Object, default: null },
  },
  setup(props) {
    const columnWidthList = computed(() => {
      const widthMap = props.layoutWidths;

      const getLayoutWidth = widthMap ? (k) => widthMap[k] : undefined;

      return props.columns.map((col, ci) => {
        if (col[VIRTUAL_SPACER]) {
          return {
            key: '__spacer__',
            spacerWidth: col[VIRTUAL_SPACER_WIDTH],
          };
        }

        const index = col[COLUMN_INDEX] ?? ci;

        const columnKey = getColumnKey(col, index);

        return {
          key: columnKey,
          width: resolveColumnWidth(col, columnKey, getLayoutWidth),
          minWidth: col.minWidth,
        };
      });
    });

    return () => {
      const cols = columnWidthList.value;

      const hasWidth = cols.some(
        (c) => c.spacerWidth != null || c.width != null,
      );

      if (!hasWidth) return null;

      return (
        <colgroup>
          {cols.map((c) =>
            c.spacerWidth != null ? (
              <col
                key="__spacer__"
                style={{ width: toPxWidth(c.spacerWidth) }}
              />
            ) : (
              <col
                key={c.key}
                {...{ [VIRTUAL_COL_KEY_ATTR]: c.key }}
                style={{
                  width: toPxWidth(c.width),
                  minWidth: c.minWidth ? toPxWidth(c.minWidth) : undefined,
                }}
              />
            ),
          )}
        </colgroup>
      );
    };
  },
};
