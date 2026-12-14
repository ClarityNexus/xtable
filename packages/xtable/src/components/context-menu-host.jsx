import { ContextMenu } from '@claritynexus/shared';
import { useRootSurfaceSlice } from '../hooks/use-pipeline-context';

/**
 * 根层右键菜单：经 ROOT_SURFACE.menu inject，避免 main 透传菜单 props
 */
export default {
  name: 'TableContextMenuHost',
  inheritAttrs: false,
  setup() {
    const { readSurface } = useRootSurfaceSlice('menu', {});

    return () => (
      <ContextMenu
        visible={!!readSurface('visible', false)}
        x={readSurface('x', 0)}
        y={readSurface('y', 0)}
        maxHeight={readSurface('maxHeight')}
        items={readSurface('items', [])}
        onSelect={readSurface('onSelect')}
        onClose={readSurface('onClose')}
      />
    );
  },
};
