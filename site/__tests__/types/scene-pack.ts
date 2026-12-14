import {
  createScene,
  createSceneContract,
  validateSceneConfig,
  createSceneRequirements,
  assertSceneHost,
  createDocLineSubmission,
  updateMasterTreeSelection,
  createPivotQuestionPlan,
  type ManufacturingScene,
  type SceneJson,
} from '@claritynexus/manufacturing-scenes';

const doc = createScene('doc-line');
doc.data[0].quantity = 10;
doc.contract.permissions.edit.fields = ['supplier', 'quantity'];
// @ts-expect-error Document scenes have no pivot configuration.
doc.pivot;
// @ts-expect-error Quantities must be numbers.
doc.data[0].quantity = '10';
// @ts-expect-error Unknown scene identifiers are not accepted.
createScene('unknown');
// @ts-expect-error BOM initial configuration does not store loaded children.
createScene('master-tree').data[0].children = [];
// @ts-expect-error Permission policies cannot be broadened through the declaration.
createSceneContract('master-tree').permissions.selection.inheritOnLoad = true;
// @ts-expect-error Serialized columns do not carry rendering functions.
doc.columns.push({ prop: 'supplier', render: () => 'supplier' });
// @ts-expect-error Non-document fields cannot be referenced by document columns.
doc.columns.push({ prop: 'warehouse' });
// @ts-expect-error Only BOM scenes expose a serialized selection column.
doc.columns.push({ type: 'selection' });
// @ts-expect-error Functions are not JSON values.
const callback: SceneJson = () => true;
void callback;

const imported: ManufacturingScene = validateSceneConfig({});
if (imported.id === 'pivot-ask') {
  imported.pivot.values[0].aggregate = 'sum';
  imported.data[0].warehouse = 'warehouse';
  // @ts-expect-error Pivot source rows do not have supplier fields.
  imported.data[0].supplier;
}

const selectedId = Math.random() > 0.5 ? 'doc-line' : 'pivot-ask';
const selected = createScene(selectedId);
if (selected.id === 'doc-line') {
  selected.data[0].supplier = 'supplier';
  // @ts-expect-error The factory preserves discriminated unions for union IDs.
  selected.pivot;
}

assertSceneHost('doc-line', createSceneRequirements('doc-line'));
const snapshot = createDocLineSubmission(doc.data);
snapshot[0].quantity = 10;
updateMasterTreeSelection(createScene('master-tree').data, [], { keys: [] });
createPivotQuestionPlan('registered question');
// @ts-expect-error Selection keys must be strings.
updateMasterTreeSelection(createScene('master-tree').data, [], { keys: [1] });
// @ts-expect-error All host capability categories must be explicitly supplied.
assertSceneHost('doc-line', { plugins: [] });
