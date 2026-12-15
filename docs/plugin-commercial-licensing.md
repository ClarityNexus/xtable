# Clarity XTable 插件商业授权与收费

**相关文本：** [CXCPL v1](./licenses/COMMERCIAL-PLUGIN-LICENSE.md) · [销售物料](./sales/README.md) · [License Key 操作](./plugin-license-ops.md)

## 原则

| 包 | 许可 |
| --- | --- |
| `@claritynexus/shared`、`@claritynexus/xtable` | MIT |
| 七个 `@claritynexus/plugin-*` | [CXCPL v1](./licenses/COMMERCIAL-PLUGIN-LICENSE.md)，私有交付 |
| `@claritynexus/manufacturing-scenes` | CXCPL 企业场景附加包（不并入默认套装） |

安装插件不改变核心 MIT。仅持有源码树不授予商业许可。

## SKU

| SKU id | 包含包 | 定位 |
| --- | --- | --- |
| `essentials` | find、format、sparkline、master-detail | 编辑与展示增强 |
| `spreadsheet` | essentials + range + export | 类表格生产作业 |
| `analytics` | spreadsheet + pivot | 全能力套装 |
| 单插件 | 任一 `plugin-*` | 按需单购 |
| `manufacturing-scenes` | manufacturing-scenes | 企业场景附加包 |

套装包含关系：`essentials` ⊂ `spreadsheet` ⊂ `analytics`。

## 计价

以下为 **建议上市价**，成交价以订单或约定为准。量贩可按席位或项目数给予约 3%–10% 阶梯折扣。

- **单位：** 前端开发席位（项目上全部 FE，含未直接编写表格的人员）；对外成交按席报价
- **形态：** 永久使用权 + 首年更新/支持；次年维护费 = 标价的 **20%**
- **默认范围：** Single Application / 客户内部应用  
- **需加购部署加购：** 对外客户应用 / SaaS、多应用、OEM / 再授权组件库（见 [deployment-add-on.md](./sales/deployment-add-on.md)；订单模板见 [order-form-commercial.md](./sales/order-form-commercial.md)）
- **试用：** 本地或非生产 **30 天**评估可免 Key；生产须授权
- **License Key：** 亦可只绑定 `org` + SKU + 期限（不写 `seats` / `apps`），用于组织限时授权；与上表按席标价可并存，以订单为准

| SKU | 标价（USD / 席 / Single App） |
| --- | ---: |
| Essentials | $199 |
| Spreadsheet | $399 |
| Analytics | $599 |
| 单插件 pivot | $299 |
| 单插件 range | $199 |
| 单插件 export | $149 |
| 单插件 find / format / sparkline / master-detail | 各 $79 |
| manufacturing-scenes | 联系洽谈 |

维护费未续时：仍可使用已获版本；停止接收更新与支持（见 CXCPL §7）。

## 交付

插件不通过公共 npm 随核心一并安装。七个 `@claritynexus/plugin-*` 可发布到 midea 私有源（`https://npm.midea.com/repository/infra`，`trial` 标签），供有权限方 `pnpm add`；根脚本 `pnpm release:plugins:midea`（先 pivot，最后 export）。`manufacturing-scenes` 仍不走该通道。亦可按约定 submodule / tarball 交付。License Key（授权）与装包相互独立，签发见 [plugin-license-ops.md](./plugin-license-ops.md)。

消费方（需已登录该 registry）示例：

```bash
pnpm add @claritynexus/plugin-pivot@trial \
  --registry=https://npm.midea.com/repository/infra
```