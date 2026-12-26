import { defineAsyncComponent } from 'vue';

export {
  createScene,
  createSceneContract,
  createSceneRequirements,
  assertSceneHost,
  validateSceneConfig,
  SCENE_SCHEMA_VERSION,
} from '@claritynexus/manufacturing-scenes';

/**
 * 场景宿主能力检查；保持动态导入，避免把合成素材打进入口主包
 * @param {object} sceneHost - 当前入口声明的宿主能力
 */
export async function bootstrapSceneHost(sceneHost) {
  const { assertSceneHost } = await import(
    '@claritynexus/manufacturing-scenes'
  );

  for (const id of [
    'exception-board',
    'doc-line',
    'master-tree',
    'pivot-ask',
  ]) {
    assertSceneHost(id, sceneHost);
  }
}

/** 已实现的场景目录，页面组件按首次访问加载 */
export const scenes = [
  {
    id: 'exception-board',
    label: '例外看板',
    text: '制造业场景：欠料、超期与超计划规则，支持动作预览、应用及回滚。',
    component: defineAsyncComponent(
      () => import('../scenes/exception-board.vue'),
    ),
    group: 'scene',
  },
  {
    id: 'doc-line',
    label: '单据行工作台',
    text: '制造业场景：草稿行编辑、状态只读、完整单据校验与受控筛选。',
    component: defineAsyncComponent(() => import('../scenes/doc-line.vue')),
    group: 'scene',
  },
  {
    id: 'master-tree',
    label: 'BOM 主数据',
    text: '制造业场景：BOM 懒加载、已加载范围级联与节点选择权限。',
    component: defineAsyncComponent(() => import('../scenes/master-tree.vue')),
    group: 'scene',
  },
  {
    id: 'pivot-ask',
    label: '受控透视问数',
    text: '制造业场景：登记问题转透视配置、预览应用回滚与出库构成明细。',
    component: defineAsyncComponent(() => import('../scenes/pivot-ask.vue')),
    group: 'scene',
  },
  {
    id: 'exception-import',
    label: '例外导入',
    text: '制造业场景：粘贴或上传自己的表格，确认列映射后生成例外视图，脏数据逐行说明。',
    component: defineAsyncComponent(
      () => import('../scenes/exception-import.vue'),
    ),
    group: 'scene',
  },
];
