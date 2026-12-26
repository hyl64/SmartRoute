// Adapted from FineFoods Dashboard and OrderTimeline. See docs/finefoods.md.
import { useEffect, useState } from "react";
import { ArrowRight, Waypoints, X } from "lucide-react";
import {
  App,
  Avatar,
  Badge,
  Button,
  Col,
  Flex,
  List,
  Row,
  Segmented,
  Space,
  Dropdown,
  Table,
  Tooltip,
  Typography,
  theme,
} from "antd";
import {
  FullscreenOutlined,
  FullscreenExitOutlined,
  ShoppingOutlined,
  DownOutlined,
  PlusOutlined,
  SettingOutlined,
  RiseOutlined,
  EnvironmentOutlined,
  PauseOutlined,
  CaretRightOutlined,
  HistoryOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { CardWithContent } from "./finefoods/Card";
import { CourierIcon } from "./finefoods/CourierIcon";
import { CourierStatus } from "./finefoods/CourierStatus";

import { Incoming, Live } from "./Live";
import { dispatchNote, dayLabel, stamp, clock, countdown, type Order } from "./api";
import { Status, Route, type UI } from "./Forms";
import CampusMap from "./Map";

import { List as RefineList } from "@refinedev/antd";
import { useOutletContext, Link } from "react-router";
import { lazy, Suspense } from "react";
import { Rank1Icon } from "./finefoods/rank-1";
import { Rank2Icon } from "./finefoods/rank-2";
import { Rank3Icon } from "./finefoods/rank-3";
import { Rank4Icon } from "./finefoods/rank-4";
import { Rank5Icon } from "./finefoods/rank-5";
const ranks = [Rank1Icon, Rank2Icon, Rank3Icon, Rank4Icon, Rank5Icon];
const Charts = lazy(() => import("./Charts"));
export default function Dashboard() {
  const ui = useOutletContext<UI>();
  const { message } = App.useApp();
  const [wide, expand] = useState(false);
  useEffect(() => {
    if (!wide) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") expand(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [wide]);
  const [dimension, D] = useState("2D");
  const [days, period] = useState(7);
  const { s, m, act, open } = ui;
  const [focus, select] = useState(0),
    [tab, toggle] = useState("流水");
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
  const today = Math.floor((s.now + 43200) / 86400);
  const within = s.orders.filter((o) => Math.floor((o.created + 43200) / 86400) > today - days);
  const ranking = m.names
    .slice(m.pickups)
    .map((name, k) => {
      const matches = within.filter((o) => o.to === k + m.pickups && o.status === 4);
      return {
        name,
        id: k + m.pickups,
        count: matches.length,
        fee: matches.reduce((n, o) => n + o.fee, 0),
      };
    })
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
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
            <Typography.Text type="secondary">{stamp(item.created)}</Typography.Text>
          </Flex>
          <Route m={m} o={item} />
          <Flex align="center" justify="space-between" gap={4}>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {dispatchNote(s, item) ||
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
    <RefineList
      title={
        <Space wrap>
          调度总览
          <Typography.Text type="secondary" style={{ fontSize: 13, fontWeight: 400 }}>
            在线 {users.length} · 待派 {s.totals[0]} · 进行中 {s.totals[1]} · 已送达 {s.totals[2]} · 累计 ¥
            {(s.totals[3] / 100).toFixed(2)}
          </Typography.Text>
        </Space>
      }
      headerButtons={() => (
        <Space wrap>
          <Button icon={<SettingOutlined />} onClick={() => open({ kind: "settings" })}>
            仿真设置
          </Button>
          <Dropdown
            menu={{
              items: [7, 30].map((d) => ({ key: d, label: "近 " + d + " 天", onClick: () => period(d) })),
            }}
          >
            <Button>
              近 {days} 天<DownOutlined />
            </Button>
          </Dropdown>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => open({ kind: "create" })}>
            新建订单
          </Button>
        </Space>
      )}
    >
      <Row gutter={[16, 16]}>
        <Col span={24}>
          <Suspense fallback={<div style={{ height: 230 }}>正在读取趋势…</div>}>
            <Charts days={days} revision={[today, s.orders.length, s.totals[2], s.totals[3]].join("-")} />
          </Suspense>
        </Col>
        <Col xl={wide ? 24 : 15} lg={wide ? 24 : 15} xs={24} className={wide ? "expandedMap" : ""}>
          <CardWithContent
            title="校园配送地图"
            icon={<EnvironmentOutlined style={{ color: token.colorPrimary }} />}
            extra={
              <Space size={10} className="legend">
                <Badge color="#0b936e" text="取件点" />
                <Badge color="#2859d2" text="送达点" />
                <Segmented
                  size="small"
                  aria-label="地图维度"
                  options={["2D", "3D"]}
                  value={dimension}
                  onChange={D}
                />
                <Button
                  size="small"
                  type="text"
                  aria-label={wide ? "退出大图" : "放大地图"}
                  icon={wide ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
                  onClick={() => expand(!wide)}
                />
              </Space>
            }
            bodyStyles={{ padding: 0, overflow: "hidden" }}
          >
            <div className="deskMap">
              <div className="mapArea">
                <CampusMap
                  {...ui}
                  order={o}
                  three={dimension === "3D"}
                  fallback={() => {
                    D("2D");
                    message.warning("无法载入 3D 校园，已切回 2D。请检查 WebGL 2 支持。");
                  }}
                />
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
                    size="middle"
                    type="primary"
                    aria-label={s.running ? "暂停" : "播放"}
                    icon={s.running ? <PauseOutlined /> : <CaretRightOutlined />}
                    onClick={() => act("play", { running: !s.running })}
                  >
                    {s.running ? "暂停" : "开始仿真"}
                  </Button>
                  <Tooltip title={"仿真日期 " + dayLabel(today)}>
                    <b>{clock(s.now)}</b>
                  </Tooltip>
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
            title="调度动态"
            icon={<HistoryOutlined style={{ color: token.colorPrimary }} />}
            extra={
              <Segmented size="small" options={["流水", "订单", "在线"]} value={tab} onChange={toggle} />
            }
            bodyStyles={{ padding: 0 }}
          >
            <div className="feed">
              <Incoming ui={ui} />
              {tab === "在线" ? (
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
              ) : orders.length && tab === "流水" ? (
                <Live ui={ui} focus={focus} select={select} />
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
        <Col xl={15} lg={15} xs={24}>
          <CardWithContent
            title="最近订单"
            extra={<Link to="/orders">查看全部</Link>}
            icon={<ShoppingOutlined style={{ color: token.colorPrimary }} />}
            bodyStyles={{ padding: 0 }}
          >
            <Table<Order>
              dataSource={s.orders.slice(-10).reverse()}
              rowKey="id"
              showHeader={false}
              pagination={false}
              scroll={{ x: 490 }}
            >
              <Table.Column<Order> render={(_, o) => <Link to={"/orders/" + o.id}>#{o.id}</Link>} />
              <Table.Column<Order>
                render={(_, o) => (
                  <Space direction="vertical" size={0}>
                    <Route o={o} m={m} />
                    <Typography.Text type="secondary">{stamp(o.created)}</Typography.Text>
                  </Space>
                )}
              />
              <Table.Column<Order> render={(_, o) => s.workers[o.worker - 1]?.name || "—"} />
              <Table.Column<Order> render={(_, o) => <Status o={o} />} />
            </Table>
          </CardWithContent>
        </Col>
        <Col xl={9} lg={9} xs={24}>
          <CardWithContent
            title={"热门送达点 · 近 " + days + " 天"}
            icon={<RiseOutlined style={{ color: token.colorPrimary }} />}
            bodyStyles={{ padding: 0 }}
          >
            <List
              size="large"
              dataSource={ranking}
              renderItem={(item, i) => {
                const Rank = ranks[i];
                const [x, y] = m.nodes[item.id];
                return (
                  <List.Item style={{ borderBlockEnd: "none" }}>
                    <Flex gap={24} align="center">
                      <div style={{ position: "relative" }}>
                        <svg
                          width={112}
                          height={112}
                          style={{ borderRadius: 22, display: "block" }}
                          viewBox={[x - 142, y - 142, 284, 284].join(" ")}
                        >
                          <image
                            href="/campus.webp"
                            x={-46}
                            y={448}
                            width={5120 / 1.5}
                            height={3200 / 1.5}
                          />
                          <circle
                            cx={x}
                            cy={y}
                            r={13}
                            stroke="white"
                            strokeWidth={4}
                            fill={token.colorPrimary}
                          />
                        </svg>
                        <div style={{ position: "absolute", top: 5, right: -10 }}>
                          <Rank />
                        </div>
                      </div>
                      <Space direction="vertical">
                        <Link to={"/destinations/" + item.id}>
                          <b>{item.name}</b>
                        </Link>
                        <Typography.Text type="secondary">已送达 {item.count} 单</Typography.Text>
                        <Typography.Text strong>¥ {(item.fee / 100).toFixed(2)}</Typography.Text>
                      </Space>
                    </Flex>
                  </List.Item>
                );
              }}
            />
          </CardWithContent>
        </Col>
      </Row>
    </RefineList>
  );
}
