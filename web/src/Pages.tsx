// FineFoods orders/list and couriers/list · local snapshots replace the REST data provider.
import { Link } from "react-router";
import { useState, useEffect } from "react";
import { ArrowRight, FlaskConical, RotateCcw } from "lucide-react";
import {
  api,
  stamp,
  countdown,
  dispatchNote,
  components,
  metrics,
  statuses,
  weights,
  type Order,
  type Staff,
  type Search,
} from "./api";
import { Place, Route, Status, type UI } from "./Forms";
import SearchReplay from "./SearchReplay";
import { PaginationTotal } from "./finefoods/PaginationTotal";
import { CourierStatus } from "./finefoods/CourierStatus";
import {
  Avatar,
  Button,
  Card,
  Flex,
  Input,
  Space,
  Table,
  Typography,
  Tag,
  Segmented,
  Progress,
  Select,
} from "antd";
import { SearchOutlined, EditOutlined } from "@ant-design/icons";

export function Orders({ s, m, act, open }: UI) {
  const [archived, A] = useState(false),
    [status, S] = useState(-1),
    [query, Q] = useState(""),
    [ids, I] = useState<number[]>([]);
  const rows = s.orders
    .filter(
      (o) =>
        o.archived === archived &&
        (status < 0 || status === o.status) &&
        String(o.id).includes(query.replace("#", "").trim()),
    )
    .reverse();
  const checked = rows.filter((o) => o.status === 0 && ids.includes(o.id)).map((o) => o.id);
  const detail = (id: number) => open({ kind: "detail", id });
  return (
    <Card>
      <Flex justify="space-between" wrap gap={12} style={{ marginBottom: 20 }}>
        <Segmented
          options={["日常订单", "已归档"]}
          value={archived ? "已归档" : "日常订单"}
          onChange={(v) => {
            A(v === "已归档");
            S(-1);
            I([]);
          }}
        />
        <Space wrap>
          <Input
            placeholder="搜索订单 ID"
            style={{ width: 170 }}
            allowClear
            prefix={<SearchOutlined />}
            value={query}
            onChange={(e) => Q(e.target.value)}
          />
          <Select
            style={{ width: 132 }}
            value={status}
            onChange={S}
            options={[
              { value: -1, label: "全部状态" },
              ...statuses
                .map((label, value) => ({ value, label }))
                .filter((o) => !archived || o.value >= 4),
            ]}
          />
          {!archived && (
            <Button
              disabled={!checked.length}
              onClick={async () => {
                if (await act("batch", { ids: checked })) I([]);
              }}
            >
              智能派单 ({checked.length})
            </Button>
          )}
        </Space>
      </Flex>
      <Table<Order>
        dataSource={rows}
        rowKey="id"
        scroll={{ x: 970 }}
        style={{ cursor: "pointer" }}
        onRow={(record) => ({
          onClick: (e) => {
            if (!(e.target as HTMLElement).closest("button,.ant-table-selection-column")) detail(record.id);
          },
        })}
        rowSelection={
          archived
            ? undefined
            : {
                selectedRowKeys: checked,
                onChange: (keys) => I(keys.map(Number)),
                getCheckboxProps: (o) => ({ disabled: o.status !== 0 }),
              }
        }
        pagination={{
          showSizeChanger: true,
          showTotal: (total) => <PaginationTotal total={total} entityName="笔订单" />,
        }}
      >
        <Table.Column<Order>
          key="orderNumber"
          dataIndex="id"
          title="订单 ID"
          sorter={(a, b) => a.id - b.id}
          render={(value) => <Typography.Text style={{ whiteSpace: "nowrap" }}>#{value}</Typography.Text>}
        />
        <Table.Column<Order>
          title="批次"
          render={(_, o) =>
            o.trip && o.status !== 5 ? (
              <Link onClick={(e) => e.stopPropagation()} to={"/trips/" + o.trip}>
                T{o.trip}
              </Link>
            ) : (
              "—"
            )
          }
        />
        <Table.Column<Order> title="取送地点" render={(_, o) => <Route m={m} o={o} />} />
        <Table.Column<Order>
          title="状态"
          dataIndex="status"
          render={(_, o) => (
            <>
              <Status o={o} />
              {o.status === 0 && <div style={{ fontSize: 12 }}>{dispatchNote(s, o)}</div>}
            </>
          )}
        />
        <Table.Column<Order>
          title="工作人员"
          dataIndex="worker"
          render={(id) => s.workers[id - 1]?.name || "—"}
        />
        <Table.Column<Order>
          title="创建时间"
          dataIndex="created"
          sorter={(a, b) => a.created - b.created}
          render={stamp}
        />
        <Table.Column<Order>
          title="已计费用"
          render={(_, o) => (o.status === 4 ? "¥" + (o.fee / 100).toFixed(2) : "—")}
        />
        <Table.Column<Order>
          title="操作"
          render={(_, o) => (
            <Space>
              <Button size="small" type="link" onClick={() => detail(o.id)}>
                查看详情
              </Button>
              {o.status === 0 && (
                <Button type="link" size="small" onClick={() => open({ kind: "assign", id: o.id })}>
                  手动派单
                </Button>
              )}
              {o.status >= 4 && !archived && (
                <Button type="link" size="small" onClick={() => act("archive", { id: o.id })}>
                  归档
                </Button>
              )}
            </Space>
          )}
        />
      </Table>
    </Card>
  );
}

export function Team({ s, m, act, open }: UI) {
  const [query, Q] = useState("");
  return (
    <Card
      title={"工作人员 · " + s.workers.filter((w) => w.online).length + " 人在线"}
      extra={
        <Input
          style={{ width: 150 }}
          placeholder="搜索姓名"
          value={query}
          onChange={(e) => Q(e.target.value)}
          prefix={<SearchOutlined />}
          allowClear
        />
      }
    >
      <Table<Staff>
        dataSource={s.workers.filter((w) => w.name.includes(query.trim()))}
        rowKey="id"
        scroll={{ x: 920 }}
        pagination={{ showTotal: (total) => <PaginationTotal total={total} entityName="名工作人员" /> }}
      >
        <Table.Column<Staff>
          key="name"
          title="姓名"
          dataIndex="name"
          render={(name, w) => (
            <Space>
              <Avatar
                style={{
                  background: w.online ? "#fff1e6" : "#f2f2f2",
                  color: w.online ? "#db5c0f" : "#666",
                }}
              >
                {name.slice(-1)}
              </Avatar>
              <Link to={"/couriers/" + w.id}>{name}</Link>
            </Space>
          )}
        />
        <Table.Column<Staff>
          key="status"
          title="状态"
          filters={["空闲", "取餐中", "配送中", "离线"].map((text) => ({ text, value: text }))}
          onFilter={(value, w) => w.status === value}
          render={(_, w) => (
            <Space>
              <CourierStatus value={w.status} />
              {w.leaving && <Tag color="orange">待下班</Tag>}
            </Space>
          )}
        />
        <Table.Column<Staff>
          title="位置 / 下一站"
          render={(_, w) => (
            <div>
              {(w.next < 0 && m.names[w.node]) || "路段 " + w.node}
              {w.stops.length > 0 && " → " + m.names[w.stops[0]]}
              <br />
              <Typography.Text type="secondary">{countdown(s, w)}</Typography.Text>
            </div>
          )}
        />
        <Table.Column<Staff>
          title="速度"
          dataIndex="speed"
          sorter={(a, b) => a.speed - b.speed}
          render={(v) => v + " km/h"}
        />
        <Table.Column<Staff>
          title="携带情况"
          width={224}
          render={(_, w) => (
            <div>
              已取 {w.carried} · 预留 {w.reserved} · 上限 {w.capacity}
              <Progress
                percent={(100 * (w.carried + w.reserved)) / w.capacity}
                showInfo={false}
                size="small"
              />
            </div>
          )}
        />
        <Table.Column<Staff>
          title="操作"
          render={(_, w) => (
            <Space>
              <Button
                aria-label="编辑参数"
                disabled={!!(w.carried + w.reserved)}
                icon={<EditOutlined />}
                onClick={() => open({ kind: "staff", id: w.id })}
              />
              <Button disabled={w.leaving} onClick={() => act("shift", { worker: w.id })}>
                {w.online ? (w.carried + w.reserved ? "申请下班" : "下班") : "上班"}
              </Button>
            </Space>
          )}
        />
      </Table>
    </Card>
  );
}
const sample = [
  { name: "小张", distance: 60, extra: 530, load: 0.8, slack: 0.8 },
  { name: "小林", distance: 320, extra: 70, load: 0.4, slack: 0.75 },
  { name: "小陈", distance: 440, extra: 190, load: 1, slack: 0.98 },
];
export function Lab(ui: UI) {
  const [from, F] = useState(0),
    [to, T] = useState(6),
    [paths, P] = useState<Search[]>([]),
    [i, I] = useState(0),
    [mix, M] = useState(weights),
    [error, E] = useState("");
  const closed = ui.s.closed.join(",");
  useEffect(() => {
    let valid = true;
    P([]);
    E("");
    api<Search[]>("compare", { from, to })
      .then((results) => {
        if (valid) P(results);
      })
      .catch((e) => {
        if (valid) E(e.message);
      });
    return () => {
      valid = false;
    };
  }, [from, to, closed]);
  const total = mix.reduce((a, b) => a + b, 0);
  const ranks = sample
    .map((r) => ({
      ...r,
      score: (components(r).reduce((sum, v, k) => sum + mix[k] * v, 0) * 100) / (total || 1),
    }))
    .sort((a, b) => b.score - a.score);
  return (
    <div className="lab">
      <section className="card">
        <h3>路径搜索对比</h3>
        <div className="actions">
          <Place names={ui.m.names} value={from} change={F} />
          <ArrowRight />
          <Place names={ui.m.names} value={to} change={T} />
        </div>
        <div className="pair">
          {paths.map((p, k) => (
            <button className={"algorithm " + (i === k ? "chosen" : "")} key={k} onClick={() => I(k)}>
              <b>{k ? "Dijkstra" : "A*"}</b>
              {p.distance < 0 ? "不可达" : p.distance.toFixed(1) + " m"}
              <small>展开 {p.visited.length} 个节点</small>
            </button>
          ))}
        </div>
        {error && <p>{error}</p>}
        {paths[i] && (
          <SearchReplay
            key={[from, to, i, closed].join(":")}
            ui={ui}
            search={paths[i]}
            from={from}
            to={to}
          />
        )}
      </section>
      <section className="card">
        <div className="between">
          <h3>
            <FlaskConical /> 派单权重实验
          </h3>
          <button className="link" onClick={() => M(weights)}>
            <RotateCcw />
            恢复默认
          </button>
        </div>
        <p>使用固定样本，按权重总和换算为百分制。调整仅影响下方排名。</p>
        {mix.map((n, k) => (
          <label className="slider" key={k}>
            {metrics[k]}
            <input
              type="range"
              min={0}
              max={100}
              value={n}
              onChange={(e) => M(mix.map((v, j) => (k === j ? +e.target.value : v)))}
            />
            <b>{((n * 100) / (total || 1)).toFixed(0)}%</b>
          </label>
        ))}
        <h4>模拟排名</h4>
        {total ? (
          ranks.map((r, k) => (
            <div className={"rating " + (k === 0 ? "winner" : "")} key={r.name}>
              <div className="between">
                <strong>
                  {k + 1}　{r.name}
                </strong>
                <b>{r.score.toFixed(1)} 分</b>
              </div>
              <small>
                取餐 {r.distance} m · 新增 {r.extra} m · 空余 {r.load * 100}% · 时间余量 {r.slack * 100}%
              </small>
            </div>
          ))
        ) : (
          <p>至少设置一项权重。</p>
        )}
      </section>
    </div>
  );
}
