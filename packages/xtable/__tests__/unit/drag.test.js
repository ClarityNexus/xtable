import { effectScope } from 'vue';
import Sortable from 'sortablejs';
import { useDragSort } from '../../src/hooks/use-drag-sort';

vi.mock('sortablejs', () => ({
  default: { create: vi.fn((el) => ({ el, destroy: vi.fn() })) },
}));

describe('拖拽功能的基础保护', () => {
  it('没有可挂载元素时不会创建拖拽实例', async () => {
    const scope = effectScope();
    const { initRowDrag } = scope.run(() =>
      useDragSort({
        props: {
          rowDrag: true,
          sortableOptions: null,
        },
      }),
    );

    try {
      await initRowDrag();
      expect(Sortable.create).not.toHaveBeenCalled();
    } finally {
      scope.stop();
    }
  });
});
