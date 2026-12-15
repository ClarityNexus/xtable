# 订单表 — Clarity XTable 插件（商业）

**文档类型：** 商业轨订单（业务模板）  
**适用许可：** [CXCPL v1](../licenses/COMMERCIAL-PLUGIN-LICENSE.md)  
**价目：** [plugin-commercial-licensing.md](../plugin-commercial-licensing.md)  
**联系：** 见 [销售说明](./README.md)

每笔成交复制本文件填写。标 `*` 的字段为签发 License Key 所必需。

---

## 1. 当事方

| 字段 | 填写 |
| --- | --- |
| 许可方 | ClarityNexus（或指定权利人） |
| 被许可方法定名称 * | |
| 被许可方账单地址 | |
| 主联系人姓名 / 邮箱 * | |
| 技术联系邮箱 | |

## 2. 许可范围 *

| 字段 | 填写 | 说明 |
| --- | --- | --- |
| 轨道 | `commercial` | 本表固定 |
| org * | | Key 载荷中的稳定标识（如 `acme-inc`） |
| 应用名称 * | | 默认单一应用；在合同正文绑定 |
| 应用类型 * | 内部 □ / 面向客户 □ / SaaS □ | 面向客户 / SaaS / 多应用 / OEM → 需 [部署加购](./deployment-add-on.md) |
| seats * | | 项目上全部前端开发席位 |
| SKU * | Essentials □ / Spreadsheet □ / Analytics □ / 单插件：______ | 优先套装而非单购 |
| manufacturing-scenes | 是 □ / 否 □ | 单独企业场景附加包 |
| 部署加购 | 是 □ / 否 □ | 见加购说明 |
| 期限 | 已获版本永久使用 + 首年更新 | 次年及以后维护费 = 标价的 **20%**（或另行约定） |
| 维护起算日 | | 通常为订单生效日 |
| 报价币种 | USD | |
| 标价 / 成交单价 | | |
| 席位小计 | | |
| 量贩折扣 % | | 参考 3%–10% |
| 部署加购费用 | | 如有 |
| 应付合计 | | |

## 3. 权益 / Key 字段（签发时填写）

| 字段 | 填写 |
| --- | --- |
| skus（Key 载荷） | 如 `["analytics"]` 或 `["plugin-export"]` |
| jti * | |
| iat / exp | |
| License Key 已交付 | 是 □ / 否 □ 日期：______ |
| 交付方式 | 加密邮件 □ / 客户门户 □ / 其他：______ |

签发命令参考（仅签发人）：

```bash
pnpm license:issue -- \
  --org=<org> \
  --track=commercial \
  --skus=<sku> \
  --seats=<n> \
  --days=365 \
  --jti=<jti>
```

## 4. 限制摘要

- 不得再分发插件源码或未经授权的制品  
- 不得封装为面向第三方开发者的竞品组件库  
- 核心 `@claritynexus/shared` / `@claritynexus/xtable` 仍为 MIT；本订单不重新许可核心  
- 仅持有源码不构成授权  

## 5. 签字

| | 被许可方 | 许可方 |
| --- | --- | --- |
| 姓名 | | |
| 职务 | | |
| 日期 | | |
| 签字 | | |

---

*本模板在双方签字并附上付款 / 采购单条款前，不构成有约束力的要约。*
