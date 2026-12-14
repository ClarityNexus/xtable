import { nextTick } from 'vue';
import { RangePlugin } from '@claritynexus/plugin-range';
import { mountTable, autoCleanupDom } from './helpers/mount-table';

describe('header selection and paste feedback integration', () => {
  autoCleanupDom();
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders theme-compatible noninteractive feedback in a real table only after commit', async () => {
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: { headerClick: true },
      rangeWrite: { pasteFeedback: true },
      rangeStats: false,
      data: [{ id: 'a', x: '1' }],
      columns: [{ prop: 'x', label: 'X' }],
    });
    await wrapper.find('th[data-v-col-key="x"]').trigger('click');
    expect(wrapper.vm.getSelectionBox()).toMatchObject({
      rowStart: 0,
      rowEnd: 0,
    });
    await wrapper.vm.pasteToSelection('10');
    await nextTick();
    await nextTick();
    const feedback = wrapper.find('.clarity-xtable--paste-feedback');
    expect(feedback.exists()).toBe(true);
    expect(feedback.attributes('aria-hidden')).toBe('true');
    expect(feedback.find('.clarity-xtable--selection-frame').exists()).toBe(
      true,
    );
    await wrapper.setProps({ rangeWrite: { pasteFeedback: false } });
    expect(wrapper.find('.clarity-xtable--paste-feedback').exists()).toBe(
      false,
    );
    wrapper.unmount();
  });
});
