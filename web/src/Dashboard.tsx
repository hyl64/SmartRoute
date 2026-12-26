// Adapted from FineFoods Dashboard and OrderTimeline. See docs/finefoods.md.
import { useState } from "react";
import { ArrowRight, Waypoints, X } from "lucide-react";
import {
  Avatar,
  Badge,
  Button,
  Col,
  Flex,
  List,
  Row,
  Segmented,
  Space,
  Statistic,
  Typography,
  theme,
} from "antd";
import {
  ClockCircleOutlined,
  CheckCircleOutlined,
  EnvironmentOutlined,
  WalletOutlined,
  PauseOutlined,
  CaretRightOutlined,
  HistoryOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { CardWithContent, CardWithPlot } from "./finefoods/Card";
import { CourierIcon } from "./finefoods/CourierIcon";
import { CourierStatus } from "./finefoods/CourierStatus";
import { BikeWhiteIcon } from "./finefoods/BikeWhiteIcon";
import { clock, countdown, type Order } from "./api";
import { Status, Route, type UI } from "./Forms";
import CampusMap from "./Map";

export default function Dashboard(ui: UI) {
  const { s, m, act, open } = ui;
  const [focus, select] = useState(0),
    [showStaff, toggle] = useState(false);
  const orders = s.orders.filter((o) => !o.archived);
  const o = orders.find((o) => o.id === focus);
  const w = o && o.status > 0 && o.status < 4 ? s.workers[o.worker - 1] : undefined;
  const users = s.workers.filter((w) => w.online);
  async function load() {
    const first = await act("create", { from: 0, to: 6 });
    if (first) {
      await act("create", { from: 0, to: 7 });
      select(first.orders.at(-1)!.id);
    }
  }

  const { token } = theme.useToken();
  const stats = [
    { title: "待派单", color: token.orange6, icon: <ClockCircleOutlined /> },
    { title: "进行中", color: token.blue6, icon: <BikeWhiteIcon /> },
    { title: "已送达", color: token.green6, icon: <CheckCircleOutlined /> },
    { title: "配送费合计", color: token.purple6, icon: <WalletOutlined /> },
  ];
  function row(item: Order) {
    const person = s.workers[item.worker - 1],
      rating = item.ratings.find((r) => r.id === item.worker);
    return (
      <List.Item
        key={item.id}
        className={item === o ? "activeOrder" : ""}
        style={{ cursor: "pointer", padding: "16px 20px" }}
        onClick={() => select(item === o ? 0 : item.id)}
      >
        <Flex vertical gap={8} style={{ width: "100%" }}>
          <Flex align="center" justify="space-between">
            <Space>
              <Status o={item} />
              <Typography.Text strong>#{item.id}</Typography.Text>
            </Space>
            <Typography.Text type="secondary">{clock(item.created)}</Typography.Text>
          </Flex>
          <Route m={m} o={item} />
          <Flex align="center" justify="space-between" gap={4}>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {item.reason ||
                [
                  person?.name,
                  item.manual ? "手动指定" : rating ? "推荐 " + rating.score.toFixed(1) + " 分" : "",
                  item.status < 4 ? countdown(s, person) : clock(item.finished) + " 结束",
                ]
                  .filter(Boolean)
                  .join(" · ")}
            </Typography.Text>
            <Button
              type="link"
              size="small"
              onClick={(e) => {
                e.stopPropagation();
                open({ kind: "detail", id: item.id });
              }}
            >
              详情
            </Button>
          </Flex>
        </Flex>
      </List.Item>
    );
  }
  return (
    <Row gutter={[16, 16]}>
      {stats.map(({ title, color, icon }, i) => (
        <Col key={title} xs={12} lg={6}>
          <CardWithPlot
            title={title}
            icon={<span style={{ color }}>{icon}</span>}
            bodyStyles={{ padding: "0 16px 12px" }}
          >
            <Statistic
              value={i === 3 ? s.totals[i] / 100 : s.totals[i]}
              prefix={i === 3 ? "¥" : undefined}
              precision={i === 3 ? 2 : 0}
              valueStyle={{ fontWeight: 600, fontSize: 27 }}
            />
          </CardWithPlot>
        </Col>
      ))}
      <Col xl={15} lg={15} xs={24}>
        <CardWithContent
          title="校园配送地图"
          icon={<EnvironmentOutlined style={{ color: token.colorPrimary }} />}
          extra={
            <Space size={12} className="legend">
              <Badge color="#0b936e" text="取件点" />
              <Badge color="#2859d2" text="送达点" />
            </Space>
          }
          bodyStyles={{ padding: 0, overflow: "hidden" }}
        >
          <div className="deskMap">
            <div className="mapArea">
              <CampusMap {...ui} order={o} />
              {o && (
                <div className="trip">
                  <Waypoints />
                  <b>#{o.id}</b>
                  {(w?.stops.length ? w.stops : [o.from, o.to]).map((id, i) => (
                    <span key={id}>
                      {i > 0 && <ArrowRight />}
                      {m.names[id]}
                    </span>
                  ))}
                  <button className="icon" title="取消聚焦" onClick={() => select(0)}>
                    <X />
                  </button>
                </div>
              )}
            </div>

            <Flex align="center" justify="space-between" gap={6} className="playback">
              <Space>
                <Button
                  shape="circle"
                  type="primary"
                  aria-label={s.running ? "暂停" : "播放"}
                  icon={s.running ? <PauseOutlined /> : <CaretRightOutlined />}
                  onClick={() => act("play", { running: !s.running })}
                />
                <b>{clock(s.now)}</b>
                <Badge
                  className="run"
                  status={s.running ? "processing" : "default"}
                  text={s.running ? "运行中" : "已暂停"}
                />
              </Space>
              <Segmented
                options={[1, 10, 30].map((v) => ({ value: v, label: v + "×" }))}
                value={s.speed}
                onChange={(speed) => act("speed", { speed })}
              />
            </Flex>
          </div>
        </CardWithContent>
      </Col>
      <Col xl={9} lg={9} xs={24}>
        <CardWithContent
          title={showStaff ? "在线人员" : "订单动态"}
          icon={<HistoryOutlined style={{ color: token.colorPrimary }} />}
          extra={
            <Segmented
              size="small"
              options={["订单 " + orders.length, "在线 " + users.length]}
              value={showStaff ? "在线 " + users.length : "订单 " + orders.length}
              onChange={(v) => toggle(v.startsWith("在线"))}
            />
          }
          bodyStyles={{ padding: 0 }}
        >
          <div className="feed">
            {showStaff ? (
              <List
                dataSource={users}
                locale={{ emptyText: "暂无在线人员" }}
                renderItem={(u) => (
                  <List.Item style={{ padding: 16 }}>
                    <List.Item.Meta
                      avatar={
                        <Avatar style={{ background: "#fff1e6", color: "#e85e13" }}>
                          {u.name.slice(-1)}
                        </Avatar>
                      }
                      title={
                        <Space>
                          {u.name}
                          <CourierStatus value={u.status} />
                          {u.leaving ? "待下班" : ""}
                        </Space>
                      }
                      description={[
                        "已取 " + u.carried,
                        "预留 " + u.reserved,
                        "上限 " + u.capacity,
                        countdown(s, u) || m.names[u.node] || "路段 " + u.node,
                      ].join(" · ")}
                    />
                  </List.Item>
                )}
              />
            ) : orders.length ? (
              <>
                <div className="scroll">
                  <List itemLayout="horizontal" dataSource={orders.slice().reverse()} renderItem={row} />
                </div>
                <div className="hint">
                  {o?.trace.length
                    ? countdown(s, w) || "绿色实线为轨迹，蓝色虚线为预计路线"
                    : "点击订单聚焦地图，查看详情可回顾配送过程"}
                </div>
              </>
            ) : (
              <>
                <Flex vertical align="center" justify="center" gap={12} style={{ flex: 1, padding: 20 }}>
                  <CourierIcon width={90} height={90} />
                  <Typography.Text strong style={{ fontSize: 16 }}>
                    暂无订单
                  </Typography.Text>
                  <Typography.Text type="secondary">金桂苑 → 42、43 号楼</Typography.Text>
                  <Button type="primary" ghost icon={<ThunderboltOutlined />} onClick={load}>
                    载入两笔订单
                  </Button>
                </Flex>
                <div className="hint">
                  {users.length
                    ? users[0].name + " · " + users[0].status + " · 上限 " + users[0].capacity + " 单"
                    : "暂无在线人员"}
                  <br />
                  载入后点击播放，观察取餐和配送过程。
                </div>
              </>
            )}
          </div>
        </CardWithContent>
      </Col>
    </Row>
  );
}
