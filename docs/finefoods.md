# 智途前端复用说明

[FineFoods 官方模板](https://refine.dev/core/templates/react-admin-panel-ant-design/)带有配送地图、订单和配送员管理，适合移植到校园配送场景。选用 [Refine 官方仓库的 FineFoods Ant Design 示例](https://github.com/refinedev/refine/tree/2352eb5b6539e2f39ad9aef652279ad1dcf2c467/examples/finefoods-antd)，固定版本 `2352eb5b6539e2f39ad9aef652279ad1dcf2c467`。[上游 MIT 许可](https://github.com/refinedev/refine/blob/2352eb5b6539e2f39ad9aef652279ad1dcf2c467/LICENSE)已随网页[保留完整副本](../web/public/Refine-LICENSE.txt)。

## 哪些是直接移植的组件

| 上游源码 | 项目中的调整 |
| --- | --- |
| [CardWithContent、CardWithPlot](https://github.com/refinedev/refine/blob/2352eb5b6539e2f39ad9aef652279ad1dcf2c467/examples/finefoods-antd/src/components/card/index.tsx) | [保留两种卡片](../web/src/finefoods/Card.tsx)，使用浅色主题，增加工具栏位置。 |
| [订单状态](https://github.com/refinedev/refine/blob/2352eb5b6539e2f39ad9aef652279ad1dcf2c467/examples/finefoods-antd/src/components/order/status/index.tsx)、[配送员状态](https://github.com/refinedev/refine/blob/2352eb5b6539e2f39ad9aef652279ad1dcf2c467/examples/finefoods-antd/src/components/courier/status/index.tsx) | [订单](../web/src/finefoods/OrderStatus.tsx)适配校内六种状态，[人员](../web/src/finefoods/CourierStatus.tsx)适配上下班和取送。 |
| [配送详情](https://github.com/refinedev/refine/blob/2352eb5b6539e2f39ad9aef652279ad1dcf2c467/examples/finefoods-antd/src/components/order/deliveryDetails/index.tsx)、[总数](https://github.com/refinedev/refine/blob/2352eb5b6539e2f39ad9aef652279ad1dcf2c467/examples/finefoods-antd/src/components/paginationTotal/index.tsx) | [详情](../web/src/finefoods/OrderDeliveryDetails.tsx)使用 C 服务的仿真时刻和取送地点。[分页](../web/src/finefoods/PaginationTotal.tsx)显示中文单位。 |
| [配送图标](https://github.com/refinedev/refine/blob/2352eb5b6539e2f39ad9aef652279ad1dcf2c467/examples/finefoods-antd/src/components/icons/courier.tsx)、[车辆图标](https://github.com/refinedev/refine/blob/2352eb5b6539e2f39ad9aef652279ad1dcf2c467/examples/finefoods-antd/src/components/icons/bike-white.tsx) | 保留原 SVG，见 [finefoods 目录](../web/src/finefoods)。 |

## 哪些是基于模板改写的页面

- [调度台](../web/src/Dashboard.tsx)沿用[仪表盘](https://github.com/refinedev/refine/blob/2352eb5b6539e2f39ad9aef652279ad1dcf2c467/examples/finefoods-antd/src/pages/dashboard/index.tsx)的两栏网格和[订单动态](https://github.com/refinedev/refine/blob/2352eb5b6539e2f39ad9aef652279ad1dcf2c467/examples/finefoods-antd/src/components/dashboard/orderTimeline/index.tsx)的列表结构。统计来自真实仿真数据，地图使用 [CampusMap](../web/src/Map.tsx)。
- [订单和人员](../web/src/Pages.tsx)按[订单表](https://github.com/refinedev/refine/blob/2352eb5b6539e2f39ad9aef652279ad1dcf2c467/examples/finefoods-antd/src/pages/orders/list.tsx)和[配送员表](https://github.com/refinedev/refine/blob/2352eb5b6539e2f39ad9aef652279ad1dcf2c467/examples/finefoods-antd/src/pages/couriers/list.tsx)重新组织字段与操作，使用 Ant Design 表格。详情弹窗采用[原详情页](https://github.com/refinedev/refine/blob/2352eb5b6539e2f39ad9aef652279ad1dcf2c467/examples/finefoods-antd/src/pages/orders/show.tsx)的地图与进度双栏布局。
- [导航与搜索](../web/src/main.tsx)使用 Ant Design 的 Layout、Menu、Drawer、AutoComplete 等组件重新实现。沿用[模板的橙色主题方向](https://github.com/refinedev/refine/blob/2352eb5b6539e2f39ad9aef652279ad1dcf2c467/examples/finefoods-antd/src/context/configProvider/index.tsx)，保留智途品牌。

## 保留的项目代码

[上游依赖](https://github.com/refinedev/refine/blob/2352eb5b6539e2f39ad9aef652279ad1dcf2c467/examples/finefoods-antd/package.json)包含 Refine 数据层、地图服务和图表等。智途直接使用 [本地接口](../web/src/api.ts)和原有 C 服务，未接入示例账号、商家、顾客和第三方地图。校园地图、自动派单、超时重派、费用、算法实验与持久化仍由原项目实现。上一个自绘界面版本可通过 `git show c786f6d:web/src/Dashboard.tsx` 回查。
