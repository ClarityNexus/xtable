import { effectScope } from 'vue';
import { onAppStateChange } from '@claritynexus/shared';

describe('onAppStateChange 微前端前后台切换监听', () => {
  function dispatch(appState) {
    window.dispatchEvent(
      new CustomEvent('appstate-change', { detail: { appState } }),
    );
  }

  it('afterhidden / beforeshow / aftershow 均回调对应状态', () => {
    const callback = vi.fn();

    const scope = effectScope();

    scope.run(() => onAppStateChange(callback));

    dispatch('afterhidden');
    dispatch('beforeshow');
    dispatch('aftershow');

    expect(callback.mock.calls).toEqual([
      ['afterhidden'],
      ['beforeshow'],
      ['aftershow'],
    ]);

    scope.stop();
  });

  it('未知状态不回调', () => {
    const callback = vi.fn();

    const scope = effectScope();

    scope.run(() => onAppStateChange(callback));

    dispatch('unknown-state');

    expect(callback).not.toHaveBeenCalled();

    scope.stop();
  });

  it('scope.stop 后监听器被清理', () => {
    const callback = vi.fn();

    const scope = effectScope();

    scope.run(() => onAppStateChange(callback));

    scope.stop();

    dispatch('aftershow');

    expect(callback).not.toHaveBeenCalled();
  });
});
