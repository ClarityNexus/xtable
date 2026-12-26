import OptionalMissing from '../components/optional-missing.vue';

/**
 * 公开 clone 不提供场景工厂
 * @returns {never} 始终抛出，公开工作区没有场景包
 */
export function createScene() {
  throw new Error('manufacturing-scenes is not available in this workspace');
}

export const createSceneContract = createScene;
export const createSceneRequirements = createScene;
export const assertSceneHost = createScene;
export const validateSceneConfig = createScene;
export const SCENE_SCHEMA_VERSION = 0;

/**
 * 公开 clone 跳过场景宿主检查
 * @returns {Promise<void>} 占位实现立即完成，不校验宿主能力
 */
export async function bootstrapSceneHost() {
  return undefined;
}

const scenePlaceholders = [
  ['exception-board', '例外看板'],
  ['doc-line', '单据行工作台'],
  ['master-tree', 'BOM 主数据'],
  ['pivot-ask', '受控透视问数'],
  ['exception-import', '例外导入'],
];

/** 未检出场景包时仍保留目录，页面展示占位说明 */
export const scenes = scenePlaceholders.map(([id, label]) => ({
  id,
  label,
  text: '当前工作区未检出制造场景包，此示例不可用。',
  component: OptionalMissing,
  group: 'scene',
}));
