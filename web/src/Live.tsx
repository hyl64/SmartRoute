import { Button, Flex, Switch, Tooltip, Typography, Tag } from "antd";
import { clock, dispatchNote, type Order } from "./api";
import { Route, type UI } from "./Forms";

export function Incoming({ ui }: { ui: UI }) {
  const { s, act, open, m } = ui;
  const held = s.orders.filter((o) => o.held && o.status === 0);
  const order = held[0];
  const pending = s.orders.filter((o) => !o.held && o.status === 0);
  const due = pending.filter((o) => o.autoAt > s.now);
  const retrying = pending.length - due.length;
  const seconds = due.length ? Math.min(...due.map((o) => o.autoAt - s.now)) : 0;
  const enabled = s.nextArrival > 0;
  return (
    <>
      <Flex justify="space-between" align="center" wrap gap={6} className="inflow">
        <Flex gap={8} align="center">
          <Switch
            size="small"
            aria-label="模拟来单"
            checked={enabled}
            disabled={s.orders.length >= 500}
            onChange={(enabled) => act("arrivals", { enabled })}
          />
          <b>模拟来单</b>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {s.orders.length >= 500
              ? "已达 500 单"
              : enabled
                ? (s.running ? "" : "启动后 ") + (s.nextArrival - s.now) + " 仿真秒来单"
                : "已关闭"}
          </Typography.Text>
        </Flex>
        <Tooltip title="只把下一笔模拟来单留给管理员，其他订单继续自动派单">
          <Button
            size="small"
            disabled={!enabled}
            type={s.manualNext ? "primary" : "default"}
            onClick={() => act("manualNext", { enabled: !s.manualNext })}
          >
            {s.manualNext ? "取消预留" : "下一单手派"}
          </Button>
        </Tooltip>
      </Flex>
      {pending.length > 0 && (
        <div className="queueLine">
          {seconds > 0 && (
            <span>
              {due.length} 单待自动派发 · {seconds} 仿真秒后{due.length > 1 ? "开始" : ""}派单
            </span>
          )}
          {retrying > 0 && <span>{retrying} 单等待可用运力或通路，系统会自动重试</span>}
        </div>
      )}
      {order && (
        <div className="handoff">
          <Flex align="center" justify="space-between" wrap gap={6}>
            <strong>
              待手派 {held.length} 单 · #{order.id}
            </strong>
            <Route o={order} m={m} />
          </Flex>
          <Flex gap={6} justify="end" style={{ marginTop: 8 }}>
            <Button size="small" onClick={() => act("batch", { ids: [order.id] })}>
              转自动派单
            </Button>
            <Button size="small" type="primary" onClick={() => open({ kind: "assign", id: order.id })}>
              手动派单
            </Button>
          </Flex>
        </div>
      )}
    </>
  );
}

// A read-only projection of real timestamps. Refetching the same snapshot never duplicates a step.
export function Live({ ui, focus, select }: { ui: UI; focus: number; select: (id: number) => void }) {
  const { m, s, open } = ui;
  const events: { order: Order; time: number; title: string; color: string; note: string }[] = [];
  for (const order of s.orders) {
    if (order.archived) continue;
    const w = s.workers[order.worker - 1]?.name;
    const score = order.ratings.find((r) => r.id === order.worker)?.score;
    function add(time: number, title: string, color: string, note: string) {
      if (time >= 0) events.push({ order, time, title, color, note });
    }
    add(order.created, "新单", "orange", dispatchNote(s, order) || "已接收");
    add(
      order.assigned,
      order.manual ? "手动派单" : "自动派单",
      "blue",
      w + (score == null ? "" : " · " + score.toFixed(1) + " 分"),
    );
    add(order.picked, "已取餐", "cyan", w + " · " + m.names[order.from]);
    add(order.sent, "出发", "purple", w + " · 批次 T" + order.trip);
    if (order.status === 4) add(order.finished, "已送达", "green", w + " · 配送费 +¥" + order.fee / 100);
    if (order.status === 5) add(order.finished, "已取消", "default", "未计费");
  }
  const recent = events
    .reverse()
    .sort((a, b) => b.time - a.time)
    .slice(0, 36);
  return (
    <div className="scroll live" aria-label="实时调度流水">
      {recent.map(({ order: o, time, title, color, note }) => (
        <div key={o.id + title} className={focus === o.id ? "activeOrder" : ""}>
          <button onClick={() => select(focus === o.id ? 0 : o.id)} title="在地图上定位">
            <div>
              <time>{clock(time)}</time> <Tag color={color}>{title}</Tag> <b>#{o.id}</b>
            </div>
            <div className="eventInfo">
              <Route m={m} o={o} /> <Typography.Text type="secondary">{note}</Typography.Text>
            </div>
          </button>
          <Button size="small" type="link" onClick={() => open({ kind: "detail", id: o.id })}>
            详情
          </Button>
        </div>
      ))}
    </div>
  );
}
