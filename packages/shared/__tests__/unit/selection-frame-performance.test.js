import { shallowRef, nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { SelectionFrame } from '@claritynexus/shared';
import { measured } from './performance-helper';

const columns = Array.from({ length: 20 }, (_, index) => ({
  prop: `v${index}`,
}));
const box = {
  rowStart: 0,
  rowEnd: 4999,
  columnStart: 0,
  columnEnd: 19,
  keys: columns.map(({ prop }) => prop),
};

describe('selection frame deterministic performance budgets', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('measures selection frames only against 800 rendered cells, independent of 100k logical rows', async () => {
    const host = document.createElement('div');
    const table = document.createElement('table');
    const body = document.createElement('tbody');
    table.append(body);
    host.append(table);
    document.body.append(host);
    let cellReads = 0;
    let hostReads = 0;
    host.getBoundingClientRect = () => {
      hostReads += 1;
      return { top: 0, left: 0 };
    };
    for (let rowIndex = 0; rowIndex < 40; rowIndex += 1) {
      const row = document.createElement('tr');
      row.setAttribute('data-v-index', String(rowIndex));
      columns.forEach(({ prop }, columnIndex) => {
        const cell = document.createElement('td');
        cell.setAttribute('data-v-col-key', prop);
        cell.getBoundingClientRect = () => {
          cellReads += 1;
          return {
            top: rowIndex * 24,
            bottom: (rowIndex + 1) * 24,
            left: columnIndex * 80,
            right: (columnIndex + 1) * 80,
          };
        };
        row.append(cell);
      });
      body.append(row);
    }
    const boxes = Array.from({ length: 16 }, () => ({ ...box, rowEnd: 99999 }));
    const frames = new Map();
    let frameId = 0;
    vi.stubGlobal('requestAnimationFrame', (callback) => {
      frames.set(++frameId, callback);
      return frameId;
    });
    vi.stubGlobal('cancelAnimationFrame', (id) => frames.delete(id));
    const flushScrollFrame = () => {
      const callbacks = [...frames.values()];
      frames.clear();
      callbacks.forEach((callback) => callback());
    };
    const wrapper = mount(SelectionFrame, {
      props: { hostRef: shallowRef(host), boxes },
    });
    await nextTick();
    await nextTick();
    measured(
      'frame-16-rectangles-800-visible-cells',
      () => {
        cellReads = 0;
        hostReads = 0;
        host.dispatchEvent(new Event('scroll'));
        flushScrollFrame();
      },
      100,
    );
    expect(cellReads).toBe(16 * 800);
    expect(hostReads).toBe(16);
    expect(wrapper.findAll('.clarity-xtable--selection-frame')).toHaveLength(
      16,
    );
    wrapper.unmount();
    cellReads = 0;
    hostReads = 0;
    host.dispatchEvent(new Event('scroll'));
    flushScrollFrame();
    await nextTick();
    expect(cellReads + hostReads).toBe(0);
    vi.unstubAllGlobals();
  });
});
