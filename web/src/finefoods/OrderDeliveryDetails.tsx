// Refine FineFoods (MIT) · see docs/finefoods.md and public/Refine-LICENSE.txt
import { Flex, List, Space, Steps, Typography, theme } from "antd";
import { ShopOutlined, EnvironmentOutlined, WalletOutlined } from "@ant-design/icons";
import { BikeWhiteIcon } from "./BikeWhiteIcon";
import { stamp, type Order, type Model } from "../api";
export function OrderDeliveryDetails({ order, ui }: { order: Order; ui: Model }) {
  const { token } = theme.useToken();
  const details = [
    { icon: <ShopOutlined />, title: "取件点", description: ui.m.names[order.from] },
    { icon: <EnvironmentOutlined />, title: "送达点", description: ui.m.names[order.to] },
    {
      icon: <BikeWhiteIcon />,
      title: "工作人员",
      description: ui.s.workers[order.worker - 1]?.name || "未分配",
    },
    {
      icon: <WalletOutlined />,
      title: "已计配送费",
      description: "¥ " + (order.status === 4 ? order.fee / 100 : 0).toFixed(2),
    },
  ];
  const cancelled = order.status === 5;
  const dates = [order.created, order.assigned, order.picked, order.sent, order.finished];
  const events = ["创建", "派单", "取餐", "出发", cancelled ? "取消" : "送达"]
    .map((title, i) => ({ title, date: dates[i] }))
    .filter((e) => !cancelled || e.date >= 0);
  return (
    <Flex vertical>
      <Steps
        direction="vertical"
        current={events.filter((e) => e.date >= 0).length - 1}
        style={{ padding: "22px 24px 8px" }}
        items={events.map(({ title, date }) => ({
          title,
          description: date < 0 ? undefined : stamp(date),
          status: title === "取消" ? "error" : date < 0 ? "wait" : "finish",
        }))}
      />
      <List
        size="large"
        dataSource={details}
        style={{
          borderTop: `1px solid ${token.colorBorderSecondary}`,
        }}
        renderItem={(item) => (
          <List.Item>
            <Flex gap={8}>
              <Space
                style={{
                  width: "120px",
                }}
              >
                <div
                  style={{
                    color: token.volcano6,
                  }}
                >
                  {item.icon}
                </div>
                <Typography.Text type="secondary">{item.title}</Typography.Text>
              </Space>
              <Typography.Text>{item.description}</Typography.Text>
            </Flex>
          </List.Item>
        )}
      />
    </Flex>
  );
}
