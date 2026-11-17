import { effectScope } from 'vue';
import { useTableEvents } from '../../src/hooks/use-table-events';

describe('editable cell autofocus cleanup', () => {
  let scope;
  let cell;
  let events;
  let focus;

  beforeEach(() => {
    vi.useFakeTimers();
    cell = document.createElement('td');
    const input = document.createElement('input');
    cell.append(input);
    document.body.append(cell);
    focus = vi.spyOn(input, 'focus');
    scope = effectScope();
    events = scope.run(() =>
      useTableEvents({ props: { editable: 'CLICK' }, emit: vi.fn() }),
    );
  });

  afterEach(() => {
    scope.stop();
    cell.remove();
    vi.useRealTimers();
  });

  function interact(target = cell) {
    events.onCellInteraction({
      row: {},
      column: {},
      cell: target,
      event: new MouseEvent('click'),
      eventName: 'cell-click',
    });
  }

  it('cancels pending focus on disposal when interactions occur outside setup', () => {
    interact();
    expect(vi.getTimerCount()).toBe(1);
    scope.stop();
    expect(vi.getTimerCount()).toBe(0);
    vi.runAllTimers();
    expect(focus).not.toHaveBeenCalled();
  });

  it('keeps only the latest pending focus under repeated interactions', () => {
    for (let index = 0; index < 1000; index += 1) interact();
    expect(vi.getTimerCount()).toBe(1);
    vi.runAllTimers();
    expect(focus).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('does not focus a detached cell', () => {
    interact();
    cell.remove();
    vi.runAllTimers();
    expect(focus).not.toHaveBeenCalled();
  });
});
