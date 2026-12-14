import { FindPlugin } from '@claritynexus/plugin-find';
import { RangePlugin } from '@claritynexus/plugin-range';
import { mountTable, autoCleanupDom } from './helpers/mount-table';
import { flush } from './helpers/async';

/** 等待关键词防抖命中重算（KEYWORD_DEBOUNCE_MS = 48） */
const settleHits = async () => {
  await new Promise((resolve) => setTimeout(resolve, 60));
  await flush();
};

describe('table find and replace', () => {
  autoCleanupDom();

  it('opens find-only UI, navigates hits, replaces values and switches back', async () => {
    const wrapper = mountTable({
      plugins: [FindPlugin],
      find: true,
      data: [
        { id: 'a', name: 'Alpha' },
        { id: 'b', name: 'alpha beta' },
      ],
      columns: [{ prop: 'name' }],
    });

    await flush();
    wrapper.vm.openFind('find');
    await flush();

    expect(wrapper.findAll('.clarity-xtable--find-input')).toHaveLength(1);
    expect(document.activeElement).toBe(
      wrapper.find('.clarity-xtable--find-input').element,
    );
    await wrapper.find('.clarity-xtable--find-input').setValue('alpha');
    await settleHits();
    expect(wrapper.find('.clarity-xtable--find-count').text()).toBe('1 / 2');
    expect(wrapper.emitted('search').at(-1)).toEqual(['alpha']);
    wrapper.vm.findNext();
    await flush();
    expect(wrapper.find('.clarity-xtable--find-count').text()).toBe('2 / 2');
    wrapper.vm.findPrev();
    await flush();
    expect(wrapper.find('.clarity-xtable--find-count').text()).toBe('1 / 2');

    await wrapper
      .find('.clarity-xtable--find-input')
      .trigger('keydown', { key: 'h', ctrlKey: true });
    await flush();
    const replacement = wrapper.findAll('.clarity-xtable--find-input')[1];

    expect(document.activeElement).toBe(replacement.element);
    await replacement.setValue('Omega');
    await replacement.trigger('keydown', { key: 'Enter' });
    await flush();
    expect(
      wrapper.vm.getFilteredAndSortedData().map((row) => row.name),
    ).toEqual(['Omega', 'alpha beta']);
    expect(wrapper.find('.clarity-xtable--find-count').text()).toBe('1 / 1');
    await replacement.trigger('keydown', { key: 'Enter', metaKey: true });
    await flush();
    expect(
      wrapper.vm.getFilteredAndSortedData().map((row) => row.name),
    ).toEqual(['Omega', 'Omega beta']);
    expect(wrapper.find('.clarity-xtable--find-count').text()).toBe('0 / 0');

    await replacement.trigger('keydown', { key: 'f', metaKey: true });
    await flush();
    expect(wrapper.findAll('.clarity-xtable--find-input')).toHaveLength(1);
    await wrapper
      .find('.clarity-xtable--find-input')
      .trigger('keydown', { key: 'Escape' });
    expect(wrapper.find('.clarity-xtable--find').exists()).toBe(false);
    wrapper.vm.openFind('replace');
    await flush();
    wrapper.vm.closeFind();
    await flush();
    expect(wrapper.find('.clarity-xtable--find').exists()).toBe(false);
    wrapper.unmount();
  });

  it('shows selection scope under close only in replace mode with a multi-cell range', async () => {
    const wrapper = mountTable({
      plugins: [RangePlugin, FindPlugin],
      find: true,
      rangeSelection: true,
      data: [
        { id: 'a', name: 'Alpha' },
        { id: 'b', name: 'Beta' },
        { id: 'c', name: 'Alpha' },
      ],
      columns: [{ prop: 'name' }],
    });

    await flush();
    const cells = wrapper.findAll('tbody td');

    await cells[0].trigger('mousedown', { button: 0 });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await cells[1].trigger('mousedown', { button: 0, shiftKey: true });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await flush();

    wrapper.vm.openFind('find');
    await flush();
    expect(wrapper.find('.clarity-xtable--find-scope').exists()).toBe(false);

    wrapper.vm.openFind('replace');
    await flush();

    const scope = wrapper.find('.clarity-xtable--find-scope');

    expect(scope.exists()).toBe(true);
    expect(scope.classes()).toContain('clarity-xtable--find-scope-active');
    await wrapper.find('.clarity-xtable--find-input').setValue('alpha');
    await settleHits();
    expect(wrapper.find('.clarity-xtable--find-count').text()).toBe('1 / 1');
    await scope.trigger('click');
    await flush();
    expect(wrapper.find('.clarity-xtable--find-count').text()).toBe('1 / 2');
    expect(wrapper.findAll('.clarity-xtable--find-input')).toHaveLength(2);
    wrapper.unmount();
  });
});
