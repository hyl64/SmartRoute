// FineFoods stores, products, categories and customer history adapted to campus operations.
import { Drawer } from "./finefoods/Drawer";
import { useState } from "react";
import { List } from "@refinedev/antd";
import { useList, useUpdate } from "@refinedev/core";
import { Link, useParams, useNavigate, useOutletContext } from "react-router";
import {
  Button,
  Card,
  Col,
  Flex,
  Input,
  Row,
  Segmented,
  Space,
  Table,
  Tag,
  Typography,
  Result,
  Descriptions,
  Statistic,
} from "antd";
import { EnvironmentOutlined, UnorderedListOutlined, AppstoreOutlined } from "@ant-design/icons";
import { type UI } from "./Forms";
import { type Order, type Site, stamp } from "./api";
import { History } from "./Management";
import CampusMap from "./Map";

const href = (i: number) => (i < 6 ? "/pickups/" : "/destinations/") + i;
const done = (orders: Order[]) => orders.filter((o) => o.status === 4);
function SiteNote({ site }: { site: Site }) {
  const [note, change] = useState(site.note);
  const { mutate, mutation } = useUpdate();
  return (
    <Space.Compact style={{ width: "100%" }}>
      <Input
        aria-label="交接备注"
        maxLength={60}
        showCount
        value={note}
        onChange={(e) => change(e.target.value)}
      />
      <Button
        loading={mutation.isPending}
        disabled={note === site.note}
        type="primary"
        onClick={() =>
          mutate({
            resource: "sites",
            id: site.id,
            values: { note },
            successNotification: { message: "站点备注已更新", type: "success" },
          })
        }
      >
        保存备注
      </Button>
    </Space.Compact>
  );
}
function Trips({ ui }: { ui: UI }) {
  const { id } = useParams(),
    navigate = useNavigate(),
    { s, m } = ui;
  const [q, Q] = useState("");
  const batches = new Map<number, Order[]>();
  for (const order of s.orders)
    if (order.trip && order.status !== 5) {
      const list = batches.get(order.trip) || [];
      list.push(order);
      batches.set(order.trip, list);
    }
  const rows = [...batches]
    .map(([key, list]) => {
      const worker = s.workers[list[0].worker - 1],
        n = done(list).length;
      const status = n === list.length ? "已完成" : list.some((o) => o.status === 3) ? "配送中" : "取餐中";
      const pickups = [...new Set(list.map((o) => m.names[o.from]))].join("、");
      return { key, list, worker, n, status, pickups, start: Math.min(...list.map((o) => o.assigned)) };
    })
    .sort((a, b) => b.key - a.key);
  const selected = rows.find((t) => t.key === Number(id));
  const [focus, F] = useState(0);
  const view =
    selected?.list.find((o) => o.id === focus) ??
    selected?.list.find((o) => o.status < 4) ??
    selected?.list.at(-1);
  return (
    <List
      title="配送批次"
      headerButtons={() => (
        <Input placeholder="搜索批次或姓名" allowClear value={q} onChange={(e) => Q(e.target.value)} />
      )}
    >
      <Table
        dataSource={rows.filter((t) =>
          ("T" + t.key + " " + t.worker.name).toLowerCase().includes(q.trim().toLowerCase()),
        )}
        scroll={{ x: 825 }}
        pagination={{ showTotal: (n) => n + " 个批次" }}
        columns={[
          { title: "批次", render: (_, r) => <Link to={"/trips/" + r.key}>T{r.key}</Link> },
          { title: "开始时间", render: (_, r) => stamp(r.start), sorter: (a, b) => a.start - b.start },
          {
            title: "工作人员",
            render: (_, r) => <Link to={"/couriers/" + r.worker.id}>{r.worker.name}</Link>,
          },
          { title: "取件点", dataIndex: "pickups" },
          { title: "送达进度", render: (_, r) => r.n + " / " + r.list.length },
          {
            title: "状态",
            filters: ["取餐中", "配送中", "已完成"].map((text) => ({ text, value: text })),
            onFilter: (v, r) => v === r.status,
            render: (_, r) => (
              <Tag color={r.status === "已完成" ? "green" : r.status === "配送中" ? "blue" : "gold"}>
                {r.status}
              </Tag>
            ),
          },
          { title: "操作", render: (_, r) => <Link to={"/trips/" + r.key}>查看批次</Link> },
        ]}
      />
      <Drawer
        open={!!id}
        width={640}
        title={selected ? "批次 T" + selected.key + " · " + selected.worker.name : "未找到批次"}
        onClose={() => navigate("/trips")}
      >
        {selected && (
          <Flex vertical gap={16}>
            <Descriptions
              size="small"
              bordered
              column={2}
              items={[
                { label: "取件点", children: selected.pickups },
                { label: "状态", children: selected.status },
                { label: "已送达", children: selected.n + " / " + selected.list.length },
                {
                  label: "已计费用",
                  children: "¥ " + (done(selected.list).reduce((n, o) => n + o.fee, 0) / 100).toFixed(2),
                },
              ]}
            />
            <Space wrap>
              {selected.list.map((o) => (
                <Button type={view === o ? "primary" : "default"} key={o.id} onClick={() => F(o.id)}>
                  #{o.id} · {m.names[o.to]}
                </Button>
              ))}
            </Space>
            <div className="mini">
              <CampusMap {...ui} embedded order={view} />
            </div>
            <History ui={ui} orders={selected.list} />
          </Flex>
        )}
      </Drawer>
    </List>
  );
}

function Locations({ section, ui }: { section: string; ui: UI }) {
  const { id } = useParams(),
    navigate = useNavigate(),
    { s, m } = ui;
  const pickup = section === "pickups";
  const { result, query } = useList<Site>({ resource: "sites", pagination: { mode: "off" } });
  const sites = result.data ?? [];
  const [view, setView] = useState(
    () => localStorage.getItem("campus-" + section) || (pickup ? "table" : "card"),
  );
  const [zone, Z] = useState("全部");
  if (query.isError)
    return (
      <Result title="站点数据读取失败" extra={<Button onClick={() => query.refetch()}>重试</Button>} />
    );
  const history = (site: Site) =>
    s.orders.filter((o) => (site.pickup ? o.from === site.id : o.to === site.id));
  const all = sites.filter((site) => site.pickup === pickup);
  const rows = all.filter((site) => zone === "全部" || site.zone === zone);
  const selected = all.find((site) => site.id === Number(id));
  if (section === "zones")
    return (
      <List title="配送区域">
        <Table
          loading={query.isLoading}
          rowKey="name"
          pagination={false}
          dataSource={[...new Set(sites.map((p) => p.zone))].map((name) => {
            const group = sites.filter((p) => p.zone === name);
            const orders = s.orders.filter((o) => group.some((p) => p.id === o.to));
            return { name, group, orders };
          })}
          columns={[
            { title: "区域", dataIndex: "name" },
            {
              title: "取件点",
              render: (_, r) => (
                <Space wrap>
                  {r.group
                    .filter((p) => p.pickup)
                    .map((p) => (
                      <Link key={p.id} to={href(p.id)}>
                        {p.name}
                      </Link>
                    ))}
                </Space>
              ),
            },
            { title: "送达点", render: (_, r) => r.group.filter((p) => !p.pickup).length + " 处" },
            { title: "送往该区", render: (_, r) => r.orders.length + " 单" },
            { title: "已送达", render: (_, r) => done(r.orders).length + " 单" },
          ]}
          expandable={{
            expandedRowRender: (r) => (
              <Space wrap>
                {r.group.map((p) => (
                  <Link key={p.id} to={href(p.id)}>
                    <Tag color={p.pickup ? "green" : "blue"}>{p.name}</Tag>
                  </Link>
                ))}
              </Space>
            ),
          }}
          scroll={{ x: 630 }}
        />
      </List>
    );
  return (
    <List
      title={pickup ? "取件点" : "送达楼栋"}
      breadcrumb={false}
      headerButtons={() => (
        <Segmented
          size="large"
          value={view}
          options={[
            { icon: <UnorderedListOutlined />, value: "table", label: "列表" },
            ...(pickup ? [] : [{ icon: <AppstoreOutlined />, value: "card", label: "卡片" }]),
            { icon: <EnvironmentOutlined />, value: "map", label: "地图" },
          ]}
          onChange={(v) => {
            setView(v);
            localStorage.setItem("campus-" + section, v);
          }}
        />
      )}
    >
      {view === "map" ? (
        <div style={{ position: "relative", height: "calc(100dvh - 235px)", minHeight: 380 }}>
          <CampusMap {...ui} embedded onPlace={(k) => navigate(href(k))} />
        </div>
      ) : (
        <>
          <Flex wrap gap={8} style={{ marginBottom: 16 }}>
            {["全部", ...new Set(all.map((p) => p.zone))].map((n) => (
              <Button key={n} type={zone === n ? "primary" : "default"} onClick={() => Z(n)}>
                {n}
              </Button>
            ))}
          </Flex>
          {view === "table" ? (
            <Table
              rowKey="id"
              loading={query.isLoading}
              dataSource={rows}
              scroll={{ x: 670 }}
              pagination={false}
              columns={[
                { title: "站点", render: (_, r) => <Link to={href(r.id)}>{r.name}</Link> },
                { title: "区域", dataIndex: "zone" },
                { title: "交接备注", dataIndex: "note", ellipsis: true },
                {
                  title: "累计订单",
                  render: (_, r) => history(r).length,
                  sorter: (a, b) => history(a).length - history(b).length,
                },
                {
                  title: "进行中",
                  render: (_, r) => history(r).filter((o) => o.status > 0 && o.status < 4).length,
                },
                { title: "操作", render: (_, r) => <Link to={href(r.id)}>查看详情</Link> },
              ]}
            />
          ) : (
            <Row gutter={[16, 16]}>
              {rows.map((site) => {
                const [x, y] = m.nodes[site.id];
                return (
                  <Col key={site.id} xs={24} sm={12} lg={8} xl={6}>
                    <Card
                      hoverable
                      onClick={() => navigate(href(site.id))}
                      cover={
                        <svg width="100%" viewBox={[x - 190, y - 117, 380, 224].join(" ")}>
                          <image
                            href="/campus.webp"
                            x={-46}
                            y={448}
                            width={5120 / 1.5}
                            height={3200 / 1.5}
                          />
                          <circle cx={x} cy={y} r={11} stroke="white" strokeWidth={3} fill="#f66b25" />
                        </svg>
                      }
                    >
                      <Flex justify="space-between">
                        <Link to={href(site.id)}>{site.name}</Link>
                        <Tag>{site.zone}</Tag>
                      </Flex>
                      <Typography.Paragraph ellipsis type="secondary">
                        {site.note || "暂无备注"}
                      </Typography.Paragraph>
                      <b>已送达 {done(history(site)).length} 单</b>
                    </Card>
                  </Col>
                );
              })}
            </Row>
          )}
        </>
      )}
      <Drawer
        title={selected?.name || "站点详情"}
        open={!!id}
        width={600}
        onClose={() => navigate("/" + section)}
      >
        {selected ? (
          <Flex vertical gap={18}>
            <Flex justify="space-around">
              <Statistic title="累计订单" value={history(selected).length} />
              <Statistic title="已送达" value={done(history(selected)).length} />
              <Statistic title="待派单" value={history(selected).filter((o) => !o.status).length} />
            </Flex>
            <SiteNote key={selected.id} site={selected} />
            <div className="mini">
              <CampusMap {...ui} selected={selected.id} embedded onPlace={(k) => navigate(href(k))} />
            </div>
            <b>关联订单</b>
            <History ui={ui} orders={history(selected)} />
          </Flex>
        ) : query.isLoading ? (
          "读取中…"
        ) : (
          "没有此站点"
        )}
      </Drawer>
    </List>
  );
}
export default function Registry({ section }: { section: string }) {
  const ui = useOutletContext<UI>();
  return section === "trips" ? <Trips ui={ui} /> : <Locations ui={ui} section={section} />;
}
