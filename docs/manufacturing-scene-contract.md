# 制造业场景配置契约 v1

实现位于 `packages/manufacturing-scenes/src/index.js`，已抽为 `@claritynexus/manufacturing-scenes` 私有工作区包，不依赖 Vue 页面或任何表格运行时代码。已提供 ESM/CJS 与声明产物，尚未获批或发布 npm 包。

## API 与版本

```js
import {
  createScene,
  createSceneContract,
  validateSceneConfig,
} from '@claritynexus/manufacturing-scenes';

const scene = createScene('doc-line');
const contract = createSceneContract('doc-line');
const restored = validateSceneConfig(JSON.parse(JSON.stringify(scene)));
```

- `createScene(id)` 返回原有场景字段及新增 `contract`，每次调用返回独立配置。
- `createSceneContract(id)` 返回独立登记契约，不创建页面。
- `validateSceneConfig(config)` 返回严格复制并完成结构校验的配置，不修改输入。
- `contract.schemaVersion` 当前为 `1`；每个场景的 `sceneVersion` 当前为 `1.0.0`。未知版本直接拒绝，没有隐式升级、旧版本兼容或迁移实现。
- 对象键顺序不影响契约比较，数组顺序保留；已登记权限、字段、插件、动作和来源描述不能由导入配置放宽。

## 契约内容

| 字段                | 用途                                                   |
| ------------------- | ------------------------------------------------------ |
| `provenance`        | 固定声明合成数据与内存态，不代表真实客户或持久化能力   |
| `rowKey` / `fields` | 行标识与必需业务字段类型；行字段不接受未知扩展         |
| `requiredPlugins`   | 场景依赖插件的包名；宿主负责实际注册                   |
| `supportedActions`  | 场景当前使用的配置动作，不是核心所有动作的全集         |
| `rulesKind`         | `format` 或 `business`；业务说明不能直接绑定为格式规则 |
| `permissions`       | 固定、可序列化的策略描述，宿主必须绑定实际权限门禁     |

| 场景 | 动作 | 权限边界 |
| --- | --- | --- |
| `exception-board` | `setFilters` / `setSorts` / `setFormatRules` | 只读业务行，配置用于例外视图 |
| `doc-line` | `setFilters` | 仅草稿供应商、数量可编辑；未知状态拒绝；全源校验后生成本地快照 |
| `master-tree` | 无配置动作 | 仅生效且明确授权的已加载节点；级联逐节点授权，不继承新加载后代选择 |
| `pivot-ask` | `setPivot` | 仅登记问题模板；只读源行与本地下钻，不开放远程查询 |

## 校验范围

严格 JSON 复制拒绝函数、非有限数字、日期实例、访问器、符号、循环引用、稀疏数组、隐藏属性和原型污染键，不依赖 JSON.stringify 的静默丢弃行为。结构检查包括登记版本、顶层字段、行字段类型、唯一非空标识、列和格式规则字段引用。BOM 懒加载数据保持独立映射，检查全源标识及父关系；不预装为已加载节点。透视配置与问题列表必须属于登记模板。

这是初始演示配置结构，不是任意 XTable 配置导入器，也不是运行中树状态或提交快照存储格式。基础工厂仍生成内部未附契约的素材，不公开源码子路径；公开入口使用 `createScene`。

结构有效不表示业务就绪。单据演示中空供应商和超计划数量必须保留以展示校验；提交继续使用完整源数据业务校验。状态字符串的业务含义由各场景门禁处理，未知状态不能因类型正确而获得权限。

## 宿主与提取边界

包根入口声明产物 `dist/index.d.ts` 提供公开类型：四场景按 `id` 缩窄，工厂按标识推断业务行与专属配置；外部输入使用 `unknown` 校验后返回配置联合。JSON 列描述不接受函数，不冒充完整 XTable 列类型。运行 `pnpm --filter @claritynexus/site verify:scene-types` 检查正向消费与编译期拒绝用例。类型只约束编译期形状，不能证明有限数字、唯一标识或业务权限。

根入口同时提供例外派生/视图计划、单据只读/校验/本地快照、已加载 BOM 选择和登记透视问题辅助函数。`LoadedMasterTreeRow` 描述运行中已加载节点，不放宽初始配置禁止 `children` 的格式边界；`SceneTemplatePlan` 仅生成配置动作，不直接执行表格操作。页面、编辑器、模型和连接器不在包内。

`createSceneRequirements(id)` 返回独立的 `packages` / `plugins` / `actions` / `capabilities` 要求。`assertSceneHost(id, host)` 检查四类显式字符串列表，缺少任何要求时抛错，允许宿主装配额外能力。不自动注册插件、降级缺失能力或执行授权。Site 在实际插件注册后、挂载前检查四场景；宿主声明仍需集成测试核实，不是对运行 API 的自动探测。

```js
const requirements = createSceneRequirements('master-tree');
// requirements 供宿主评估，不能直接复制成“已经装配”的证明。
assertSceneHost('master-tree', {
  packages: ['@claritynexus/shared', '@claritynexus/xtable'],
  plugins: [],
  actions: [],
  capabilities: ['lazy-tree', 'controlled-selection'],
});
```

### 依赖与版本策略

- 纯配置包没有 dependencies / peerDependencies / optionalDependencies；所需包名属于页面装配约束，不是包直接依赖。构建工具 Vite 仅为 devDependency。
- XTable 与七个插件的 shared peer 已统一为当前精确版本 `0.0.1`，Vue peer 保持 `3.5.34`；可选内部 peer 同样按目标包版本检查。`pnpm verify:peers` 和完整消费校验入口均执行门禁，不修改包版本或发布审批流程。
- 2026-11-08 已构建九个包并从 tarball 安装到隔离消费端，完整运行 `node devkit/verify/package.mjs`：ESM/CJS、独立插件、语言子路径、CSS 边界、体积预算、嵌套 base 构建及 Worker 执行通过。新增检查覆盖 shared 四类动作预览/应用/回滚，以及 XTable 受控筛选实际应用/回滚。这证明当前构建产物在固定环境可消费，不表示 npm 已发布、任意版本兼容或场景配置已独立打包。
- schema 版本管理序列化格式与校验语义，scene 版本管理登记字段、规则模板、问题模板及权限策略。改变这些契约应显式升级相应版本；不能原地放宽权限。
- 当前只接受 schema `1` / scene `1.0.0`。没有已持久化旧格式需要兼容，因此不增加迁移代码。未来引入第二个受支持版本时，迁移必须显式指定来源版本，输出重新校验，并对权限收紧、字段删除及口径变化提示业务复核。
- 场景包当前为 `private: true` / `UNLICENSED` / `0.0.0`，版本仅为私有占位。公开导出限根入口，ESM/CJS/声明位于 `dist`。`pnpm verify:scene-package` 将 tarball 安装到不含 Vue/shared/XTable/插件的隔离项目，校验运行 API、封闭子路径、类型与 Vite 构建；完整九包消费入口也执行此检查。发布前仍须确定获批包名、npm 版本与契约版本关系、许可证与审批门禁，并完成真实样本验收，不能直接移除 private 绕过审批。

权限元数据不是授权凭据，不能自动执行回调或代替表格 `readonly`、BOM 受控选择过滤、透视模板授权及动作运行时。配置 Diff、确认、应用、回滚仍走现有运行时；结构校验不报告查询完成、ERP 写入或业务审批。

生产宿主仍负责用户身份、字段级数据读取权限、真实来源版本及完整性、服务端校验、审计持久化、数据接入与插件装配。场景配置包抽取、根入口导出与声明产物、隔离消费构建已完成；发布审批和客户样本验收尚未完成。
