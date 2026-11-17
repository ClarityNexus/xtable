import { getRowId } from '../utils/row';
import { readValidateViewRows } from '../utils/validate-rows';

/**
 * 创建校验错误定位：切页、滚动与失败行进入编辑
 * @param {object} options - 定位依赖
 * @param {Record<string, *>} options.props - 表格属性
 * @param {import('vue').Ref<Array<object>>} options.filteredData - 筛选结果
 * @param {import('vue').Ref<Array<object>>|null|undefined} options.viewRows - 权威视图行
 * @param {object|null|undefined} options.rowIndex - 行索引
 * @param {Record<string, number>|null|undefined} options.pagination - 分页状态
 * @param {(page: number) => void|null|undefined} options.setPageNo - 切页
 * @param {(rowOrIndex: *, columnOrIndex: *) => void|null|undefined} options.scrollToCell - 滚动到单元格
 * @param {(row: object) => void|null|undefined} options.onValidationFail - 失败行编辑
 * @param {() => Array<object>} options.getValidatorData - 当前可校验行
 * @returns {{
 *   onValidationError: (error: object, scrollIntoView: boolean) => void
 * }} 错误定位接口
 */
export function createValidateNavigation({
  props,
  filteredData,
  viewRows,
  rowIndex,
  pagination,
  setPageNo,
  scrollToCell,
  onValidationFail,
  getValidatorData,
}) {
  // --- 方法 ---
  /**
   * 非全表编辑模式下按行标识通知校验失败行进入编辑状态
   * @param {string|number|undefined} id - 失败行标识
   */
  function setRequiredRowEditing(id) {
    if (props.editable === 'ALL' || id == null || id === '') return;

    const byKey = rowIndex?.index?.value?.byKey;

    const fromIndex = byKey?.get(id) ?? byKey?.get(String(id));

    if (fromIndex) {
      onValidationFail?.(fromIndex);

      return;
    }

    const key = String(id);

    const targetRow = getValidatorData().find(
      (entry) => String(getRowId(entry, props.rowKey)) === key,
    );

    if (!targetRow) return;

    onValidationFail?.(targetRow);
  }

  /**
   * 分页时将包含目标行的页切为当前页，保证后续 scrollToCell 能在 pagedData 中解析
   * @param {string|number|undefined} id - 行标识
   */
  function ensureErrorRowPage(id) {
    if (
      id == null ||
      id === '' ||
      !setPageNo ||
      !pagination ||
      !props.pager ||
      props.remote ||
      props.infiniteScroll
    )
      return;

    const rows = readValidateViewRows(viewRows) ?? filteredData.value;

    if (!Array.isArray(rows) || rows.length === 0) return;

    const key = String(id);

    const viewIndex = rows.findIndex(
      (row) => String(getRowId(row, props.rowKey)) === key,
    );

    if (viewIndex < 0) return;

    const pageSizeField = props.fields?.pageSize ?? 'pageSize';

    const pageNoField = props.fields?.pageNo ?? 'pageNo';

    const pageSize = pagination[pageSizeField];

    if (!pageSize || pageSize <= 0) return;

    const pageNo = Math.floor(viewIndex / pageSize) + 1;

    if (pagination[pageNoField] !== pageNo) setPageNo(pageNo);
  }

  /**
   * 行是否位于当前视图（可分页定位 / 滚动）
   * @param {string|number|undefined} id - 行标识
   * @returns {boolean} 是否可见
   */
  function isErrorRowInView(id) {
    if (id == null || id === '') return false;

    const rows = readValidateViewRows(viewRows) ?? filteredData.value;

    if (!Array.isArray(rows) || rows.length === 0) return false;

    const key = String(id);

    return rows.some((entry) => String(getRowId(entry, props.rowKey)) === key);
  }

  /**
   * 根据校验错误定位单元格，并通知对应行进入编辑状态
   * @param {object} error - 包含行标识、字段与规则错误的校验结果
   * @param {boolean} scrollIntoView - 是否滚动到错误单元格
   */
  function onValidationError(error, scrollIntoView) {
    const {
      id,
      prop,
      $row_index: errorRowIndex,
      $column_index: columnIndex,
    } = error;

    if (scrollIntoView && isErrorRowInView(id)) {
      ensureErrorRowPage(id);
      requestAnimationFrame(() => {
        scrollToCell?.(
          id != null && id !== '' ? id : errorRowIndex,
          prop != null && prop !== '' ? prop : columnIndex,
        );
      });
    }

    setRequiredRowEditing(id);
  }

  return { onValidationError };
}
