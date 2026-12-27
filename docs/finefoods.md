# 智途前端复用说明

[FineFoods 官方模板](https://refine.dev/core/templates/react-admin-panel-ant-design/)带有配送地图、订单和配送员管理，适合移植到校园配送场景。选用 [Refine 官方仓库的 FineFoods Ant Design 示例](https://github.com/refinedev/refine/tree/2352eb5b6539e2f39ad9aef652279ad1dcf2c467/examples/finefoods-antd)，固定版本 `2352eb5b6539e2f39ad9aef652279ad1dcf2c467`。[上游 MIT 许可](https://github.com/refinedev/refine/blob/2352eb5b6539e2f39ad9aef652279ad1dcf2c467/LICENSE)已随网页[保留完整副本](../web/public/Refine-LICENSE.txt)。

## 哪些是直接移植的组件

| 上游源码 | 项目中的调整 |
| --- | --- |
| [CardWithContent、CardWithPlot](https://github.com/refinedev/refine/blob/2352eb5b6539e2f39ad9aef652279ad1dcf2c467/examples/finefoods-antd/src/components/card/index.tsx) | [保留两种卡片](../web/src/finefoods/Card.tsx)，跟随明暗主题，增加工具栏位置。 |
| [订单状态](https://github.com/refinedev/refine/blob/2352eb5b6539e2f39ad9aef652279ad1dcf2c467/examples/finefoods-antd/src/components/order/status/index.tsx)、[配送员状态](https://github.com/refinedev/refine/blob/2352eb5b6539e2f39ad9aef652279ad1dcf2c467/examples/finefoods-antd/src/components/courier/status/index.tsx) | [订单](../web/src/finefoods/OrderStatus.tsx)适配校内六种状态，[人员](../web/src/finefoods/CourierStatus.tsx)适配上下班和取送。 |
| [配送详情](https://github.com/refinedev/refine/blob/2352eb5b6539e2f39ad9aef652279ad1dcf2c467/examples/finefoods-antd/src/components/order/deliveryDetails/index.tsx)、[总数](https://github.com/refinedev/refine/blob/2352eb5b6539e2f39ad9aef652279ad1dcf2c467/examples/finefoods-antd/src/components/paginationTotal/index.tsx) | [详情](../web/src/finefoods/OrderDeliveryDetails.tsx)使用 C 服务的仿真时刻和取送地点。[分页](../web/src/finefoods/PaginationTotal.tsx)显示中文单位。 |
| [配送图标](https://github.com/refinedev/refine/blob/2352eb5b6539e2f39ad9aef652279ad1dcf2c467/examples/finefoods-antd/src/components/icons/courier.tsx)、[车辆图标](https://github.com/refinedev/refine/blob/2352eb5b6539e2f39ad9aef652279ad1dcf2c467/examples/finefoods-antd/src/components/icons/bike-white.tsx) | 保留原 SVG，见 [finefoods 目录](../web/src/finefoods)。 |

新增移植内容包括 [图表](../web/src/Charts.tsx)对应的 dailyRevenue、dailyOrders、newCustomers，前五名图标、趋势图标、明暗切换图标、标题与头部样式以及 Drawer。相关源码在 [finefoods](../web/src/finefoods) 和 [context](../web/src/context) 中，已适配中文、主题和业务字段。

## 应用和页面如何对应

[入口](../web/src/App.tsx)使用 Refine、React Router、ThemedLayout、Ant Design、通知和 Kbar。Refine 的资源配置生成菜单和详情路由。报表与站点走 Refine DataProvider，频繁变化的订单、人员和地图共享同一份 C 服务快照。[数据流说明](architecture.md)

| FineFoods | 智途 |
| --- | --- |
| Header、Title、主题 | [顶部搜索、设置、明暗切换和校区信息](../web/src/Header.tsx)。管理员为本地演示身份。 |
| Dashboard、OrderTimeline | [调度总览](../web/src/Dashboard.tsx)沿用 10/7/7 三张统计卡、15/9 地图和动态、最近订单及排行。营收改为配送费，新客户改为送达量，热销商品改为热门楼栋。 |
| Orders、Couriers | [订单和工作人员](../web/src/Management.tsx)使用 Refine List、Show、Ant Design 表格和详情抽屉，保留[校内派单与仿真操作](../web/src/Pages.tsx)。 |
| Stores、Products、Categories | [取件点、送达楼栋、配送区域](../web/src/Registry.tsx)对应地图、表格、卡片及详情。补充校内配送批次和算法实验。 |

## 边界

按校园业务改写交互和字段。没有接入示例账号、顾客档案、商品明细、真实支付、外部地图或示例远程数据服务。保留[校园地图](../web/src/Map.tsx)和 C 调度引擎。依赖以 [lockfile](../web/package-lock.json) 为准，使用可安装的 Refine Core 5.0.12。Kbar 间接依赖的 react-virtual 针对较早的 React 声明了同伴依赖，安装可能显示警告。图表按需加载，生产构建仍有大文件提示。
