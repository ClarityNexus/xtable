import {
  VIRTUAL_EXPAND_ATTR,
  isVirtualExpandRow,
} from '../../src/utils/dom-attr';
import {
  measureVirtualRowHeight,
  resolveVirtualMeasureRow,
} from '../../src/hooks/use-virtual-scroll/measure-virtual-row';

describe('measureVirtualRowHeight', () => {
  it('adds the following expand row height to the data row', () => {
    const row = document.createElement('tr');
    const expand = document.createElement('tr');
    expand.setAttribute(VIRTUAL_EXPAND_ATTR, '');
    row.getBoundingClientRect = () => ({ height: 40 });
    expand.getBoundingClientRect = () => ({ height: 80 });
    const body = document.createElement('tbody');
    body.append(row, expand);

    expect(isVirtualExpandRow(expand)).toBe(true);
    expect(resolveVirtualMeasureRow(expand)).toBe(row);
    expect(measureVirtualRowHeight(row, 40)).toBe(120);
    expect(measureVirtualRowHeight(expand)).toBe(120);
  });
});
