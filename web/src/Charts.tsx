// FineFoods dashboard plots, grouped by simulated order creation date.
import { memo, useEffect } from "react";
import { useList } from "@refinedev/core";
import { Row, Col, Flex, Alert, Tooltip, theme } from "antd";
import { DollarCircleOutlined, ShoppingOutlined, CheckCircleOutlined } from "@ant-design/icons";
import { CardWithPlot } from "./finefoods/Card";
import { DailyRevenue } from "./finefoods/dailyRevenue";
import { DailyOrders } from "./finefoods/dailyOrders";
import { NewCustomers as DeliveredOrders } from "./finefoods/newCustomers";
import { TrendUpIcon, TrendDownIcon } from "./finefoods/trend";
import { dayLabel, type Day } from "./api";

export default memo(function Charts({ days, revision }: { days: number; revision: string }) {
  const { token } = theme.useToken();
  const { query, result } = useList<Day>({ resource: "reports", pagination: { mode: "off" } });
  const { refetch } = query;
  useEffect(() => {
    void refetch();
  }, [revision, refetch]);
  if (query.isError)
    return (
      <Alert type="error" message="未能读取配送报表" action={<a onClick={() => refetch()}>重新加载</a>} />
    );
  if (!result?.data?.length) return <div style={{ height: 230 }}>正在读取报表…</div>;
  const rows = result.data.slice(-days);
  return (
    <Row gutter={[16, 16]}>
      {(
        [
          ["配送费", DollarCircleOutlined, DailyRevenue, "cents"],
          ["订单量", ShoppingOutlined, DailyOrders, "orders"],
          ["送达量", CheckCircleOutlined, DeliveredOrders, "delivered"],
        ] as const
      ).map(([name, Icon, Plot, key], i) => {
        const data = rows.map((row) => ({
          timeText: dayLabel(row.day),
          state: name,
          value: row[key] / (i ? 1 : 100),
        }));
        const total = data.reduce((sum, d) => sum + d.value, 0);
        const delta = data.at(-1)!.value - data.at(-2)!.value;
        return (
          <Col key={key} xl={i ? 7 : 10} lg={i ? 12 : 24} xs={24}>
            <CardWithPlot
              title={name}
              icon={<Icon style={{ fontSize: 14, color: token.colorPrimary }} />}
              rightSlot={
                <Tooltip
                  title={
                    "按下单日期统计 · 最近 " +
                    days +
                    " 天合计 · 末日较前一日 " +
                    (delta > 0 ? "+" : "") +
                    delta +
                    (i ? " 单" : " 元")
                  }
                >
                  <Flex gap={8} align="center">
                    <b>{i ? total + " 单" : "¥" + total.toFixed(2)}</b>
                    {delta > 0 ? <TrendUpIcon /> : delta < 0 ? <TrendDownIcon /> : null}
                  </Flex>
                </Tooltip>
              }
            >
              <Plot height={132} data={data} />
            </CardWithPlot>
          </Col>
        );
      })}
    </Row>
  );
});
