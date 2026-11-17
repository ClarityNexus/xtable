import { ref, computed, watch, onScopeDispose, inject } from 'vue';
import { THEME_SCOPE_KEY } from '../constants/theme';

/**
 * 为 Teleport 浮层继承宿主主题，命令式浮层从真实参考元素追踪作用域变化
 * @param {import('vue').ComputedRef<Element|import('@popperjs/core').VirtualElement|null>} [reference] - 浮层定位参考
 * @returns {import('vue').ComputedRef<object>} 宿主的主题与尺寸状态
 */
export function useThemeScope(reference) {
  const injected = inject(THEME_SCOPE_KEY, null);

  const scopeState = ref({});

  let observer;

  if (!injected && reference) {
    watch(
      reference,
      (value) => {
        observer?.disconnect();
        const element = value?.contextElement || value;

        const scope = element?.closest?.('[data-clarity-theme]');

        /** 同步参考元素所在主题作用域的属性 */
        function updateScope() {
          let size = 'default';

          for (const candidate of ['small', 'large']) {
            if (
              [...(scope?.classList || [])].some(
                (name) =>
                  name.startsWith('clarity-') &&
                  name.endsWith(`--${candidate}`),
              )
            ) {
              size = candidate;
              break;
            }
          }

          scopeState.value = scope
            ? {
                theme: scope.getAttribute('data-clarity-theme'),
                size,
              }
            : {};
        }

        updateScope();
        if (!scope) return;

        observer = new MutationObserver(updateScope);
        observer.observe(scope, {
          attributes: true,
          attributeFilter: ['data-clarity-theme', 'class'],
        });
      },
      { immediate: true, flush: 'post' },
    );
  }

  onScopeDispose(() => observer?.disconnect());

  return computed(() => injected?.value || scopeState.value);
}
