import { Modal as AntModal, Row, Col, Flex } from "antd";
import { CardWithContent } from "./finefoods/Card";
import { OrderStatus } from "./finefoods/OrderStatus";
import { OrderDeliveryDetails } from "./finefoods/OrderDeliveryDetails";
import { useState, useEffect, type ReactNode } from "react";
import { ArrowRight, Check, ChevronRight } from "lucide-react";
import {
  api,
  components,
  metrics,
  weights,
  countdown,
  dispatchNote,
  type Model,
  type Staff,
  type Order,
  type Rating,
} from "./api";
import CampusMap from "./Map";
export type Pane = {
  kind: "create" | "edit" | "assign" | "detail" | "settings" | "staff" | "generate";
  id?: number;
};
export type UI = Model & { open: (p: Pane | null) => void };

export function Status({ o }: { o: Order }) {
  return o.held && o.status === 0 ? (
    <span className="heldLabel">手动暂存</span>
  ) : (
    <OrderStatus status={o.status} />
  );
}
export function Place({
  names,
  value,
  change,
  offset = 0,
}: {
  names: string[];
  value: number;
  change: (v: number) => void;
  offset?: number;
}) {
  return (
    <select value={value} onChange={(e) => change(+e.target.value)}>
      {names.map((name, i) => (
        <option key={i} value={i + offset}>
          {name}
        </option>
      ))}
    </select>
  );
}
function Num({
  label,
  value,
  change,
  max,
}: {
  label: string;
  value: number;
  change: (v: number) => void;
  max: number;
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        min="1"
        max={max}
        required
        value={value || ""}
        onChange={(e) => change(+e.target.value)}
      />
    </label>
  );
}
export function Route({ m, o }: { m: Model["m"]; o: Order }) {
  return (
    <strong className="route">
      {m.names[o.from]} <ArrowRight /> {m.names[o.to]}
    </strong>
  );
}
function Footer({ save, close, disabled }: { save: string; close: () => void; disabled?: boolean }) {
  return (
    <footer>
      <button type="button" onClick={close}>
        返回
      </button>
      <button className="primary" disabled={disabled}>
        {save}
      </button>
    </footer>
  );
}
function Ranking({ people, list, chosen }: { people: Staff[]; list: Rating[]; chosen: number }) {
  return (
    <div className="ranking">
      {list.map((r) => (
        <div className={"rating " + (chosen === r.id ? "winner" : "")} key={r.id}>
          <div className="between">
            <b>
              {people[r.id - 1].name} {chosen === r.id && <Check />}
            </b>
            {r.reason ? <small>{r.reason}</small> : <b>{r.score.toFixed(1)} 分</b>}
          </div>
          {!r.reason && (
            <>
              <small>
                取餐 {Math.round(r.distance)} m · 新增 {Math.round(r.extra)} m · 空余{" "}
                {Math.round(100 * r.load)}% · 时间余量 {Math.round(100 * r.slack)}%
              </small>
              <div className="parts">
                {components(r).map((v, i) => (
                  <span key={i}>
                    {metrics[i]} <b>{(v * weights[i]).toFixed(1)}</b>
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
function NewOrder({ ui, o, kind }: { ui: UI; o?: Order; kind: Pane["kind"] }) {
  const { s, m, act, open } = ui;
  const [from, F] = useState(o?.from ?? 0),
    [to, T] = useState(o?.to ?? 6);
  const [mode, choose] = useState(kind === "assign" ? 1 : 0);
  const [who, W] = useState(0),
    [results, set] = useState<Rating[]>([]);
  const [failed, fail] = useState(false);
  useEffect(() => {
    let stale = false;
    if (mode !== 2 && kind !== "edit")
      api<Rating[]>("candidates", { from, to })
        .then((rows) => {
          if (!stale) {
            fail(false);
            set(rows.filter((r) => r.id !== o?.worker).sort((a, b) => b.score - a.score || a.id - b.id));
          }
        })
        .catch(() => {
          if (!stale) fail(true);
        });
    return () => {
      stale = true;
    };
  }, [from, to, mode, s.now, s.sequence]);
  const eligible = results.filter((r) => !r.reason);
  const id = mode === 1 ? who : eligible[0]?.id;
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const result = await act(kind, {
          id: o?.id,
          from,
          to,
          worker: mode === 1 ? who : 0,
          hold: mode === 2,
        });
        if (result) open(null);
      }}
    >
      {kind === "assign" && o ? (
        <Route m={m} o={o} />
      ) : (
        <div className="pair">
          <label>
            取件点
            <Place names={m.names.slice(0, m.pickups)} value={from} change={F} />
          </label>
          <label>
            送达点
            <Place names={m.names.slice(m.pickups)} value={to} change={T} offset={m.pickups} />
          </label>
        </div>
      )}
      {kind === "create" && (
        <label>
          派单方式
          <div className="tabs">
            {["智能派单", "手动指定", "暂不派单"].map((name, i) => (
              <button
                key={i}
                type="button"
                className={mode === i ? "active" : ""}
                onClick={() => choose(i)}
              >
                {name}
              </button>
            ))}
          </div>
        </label>
      )}
      {mode === 1 && (
        <label>
          工作人员
          <select required value={who || ""} onChange={(e) => W(+e.target.value)}>
            <option value="">选择可用人员</option>
            {eligible.map((r) => (
              <option key={r.id} value={r.id}>
                {s.workers[r.id - 1].name}
              </option>
            ))}
          </select>
        </label>
      )}
      {mode !== 2 && kind !== "edit" && (
        <>
          <h4>
            {failed
              ? "暂时无法查询候选人"
              : eligible.length
                ? mode === 0
                  ? "推荐 " + s.workers[eligible[0].id - 1].name + " · 综合得分最高"
                  : "候选评分"
                : "暂无可派人员"}
          </h4>
          <Ranking people={s.workers} list={results} chosen={id} />
          {!eligible.length && !mode && <small>创建后将等待系统自动重试。</small>}
        </>
      )}
      <Footer
        close={() => open(null)}
        disabled={mode === 1 && !eligible.some((r) => r.id === who)}
        save={kind === "create" ? "创建订单" : kind === "edit" ? "保存修改" : "确认派单"}
      />
    </form>
  );
}
export function OrderActions({ ui, o }: { ui: UI; o: Order }) {
  const { open, act } = ui;
  async function run(op: string) {
    if (op === "cancel" && !confirm("确认取消订单 #" + o.id + "？")) return;
    if (await act(op, op === "batch" ? { ids: [o.id] } : { id: o.id })) open(null);
  }
  return (
    <div className="actions">
      {!o.status && (
        <>
          <button className="primary" onClick={() => run("batch")}>
            智能派单
          </button>
          <button onClick={() => open({ kind: "edit", id: o.id })}>编辑</button>
        </>
      )}
      {o.status < 2 && (
        <>
          <button onClick={() => open({ kind: "assign", id: o.id })}>
            {o.status ? "改派" : "手动指定"}
          </button>
          <button className="danger" onClick={() => run("cancel")}>
            取消订单
          </button>
        </>
      )}
      {o.status >= 4 && !o.archived && <button onClick={() => run("archive")}>归档</button>}
    </div>
  );
}
export function Detail({ ui, o }: { ui: UI; o: Order }) {
  const { m, s } = ui,
    w = s.workers[o.worker - 1];
  return (
    <>
      <div className="between">
        <Route o={o} m={m} />
        <Status o={o} />
      </div>
      <p>
        {dispatchNote(s, o) ||
          [
            w?.name,
            o.worker ? (o.manual ? "手动指定" : "智能派单") : null,
            o.status < 4 ? countdown(s, w) : "",
            o.status === 4 ? "配送费 ¥" + o.fee / 100 : "",
          ]
            .filter(Boolean)
            .join(" · ")}
      </p>
      <Row gutter={[16, 16]}>
        <Col lg={15} xs={24}>
          <Flex vertical gap={12}>
            <CardWithContent title="配送地图" bodyStyles={{ padding: 0 }}>
              <div className="mini">
                <CampusMap {...ui} order={o} embedded />
              </div>
            </CardWithContent>
            {o.status > 0 && o.status < 4 && w?.stops.length > 0 && (
              <div className="steps">
                {w.stops.map((k) => (
                  <span key={k}>
                    <ChevronRight />
                    {m.names[k]}
                  </span>
                ))}
              </div>
            )}
            <OrderActions ui={ui} o={o} />
            {o.ratings.length > 0 && (
              <>
                <h4>派单时评分 · {o.manual ? "由管理员指定" : "系统选择综合得分最高者"}</h4>
                <Ranking list={o.ratings} people={s.workers} chosen={o.worker} />
              </>
            )}
          </Flex>
        </Col>
        <Col lg={9} xs={24}>
          <CardWithContent title="配送详情" bodyStyles={{ padding: 0 }}>
            <OrderDeliveryDetails ui={ui} order={o} />
          </CardWithContent>
        </Col>
      </Row>
    </>
  );
}
function StaffForm({ ui, w }: { ui: UI; w?: Staff }) {
  const [name, N] = useState(w?.name ?? ""),
    [node, P] = useState(w ? (w.next >= 0 || w.node >= ui.m.names.length ? -1 : w.node) : 0);
  const [capacity, C] = useState(w?.capacity ?? 5),
    [speed, V] = useState(w?.speed ?? 15);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          await ui.act(w ? "staff" : "add", {
            name: name.trim(),
            worker: w?.id,
            capacity,
            speed,
            node: node < 0 ? undefined : node,
          })
        )
          ui.open(null);
      }}
    >
      {!w && (
        <label>
          姓名
          <input required maxLength={12} value={name} onChange={(e) => N(e.target.value)} />
        </label>
      )}
      <div className="pair">
        <Num label="携带上限（单）" max={20} value={capacity} change={C} />
        <Num label="速度（km/h）" max={40} value={speed} change={V} />
      </div>
      <label>
        初始位置 · 也可点击地图站点
        <select value={node} onChange={(e) => P(+e.target.value)}>
          {w && <option value={-1}>保持当前位置</option>}
          {ui.m.names.map((n, i) => (
            <option key={n} value={i}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <div className="mini">
        <CampusMap {...ui} embedded onPlace={P} selected={node} />
      </div>
      <Footer save={w ? "保存修改" : "添加并上班"} close={() => ui.open(null)} />
    </form>
  );
}
function Options({ ui, settings }: { ui: UI; settings: boolean }) {
  const [n, N] = useState(settings ? ui.s.wait : 5);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (await ui.act(settings ? "wait" : "generate", settings ? { seconds: n } : { count: n }))
          ui.open(null);
      }}
    >
      <Num
        label={settings ? "首单取餐后的等待上限（秒）" : "生成人数"}
        max={settings ? 1800 : 30 - ui.s.workers.length}
        value={n}
        change={N}
      />
      <p>
        {settings
          ? "满载即刻出发。调整后也适用于当前正在取餐的人员。"
          : "人员随机分布在六个取件点，默认每人 5 单、15 km/h，生成后自动上班。"}
      </p>
      {settings && (
        <button
          type="button"
          className="danger"
          onClick={async () => {
            if (
              confirm("将清空全部订单、归档和人员配置，恢复三人空白场景。确定重置？") &&
              (await ui.act("reset"))
            )
              ui.open(null);
          }}
        >
          恢复空白场景
        </button>
      )}
      {settings && (
        <button
          type="button"
          style={{ marginLeft: 8 }}
          onClick={async () => {
            if (
              confirm("将用 30 天的模拟数据替换当前订单、归档和人员配置，确定载入？") &&
              (await ui.act("demo"))
            )
              ui.open(null);
          }}
        >
          载入午高峰场景
        </button>
      )}
      <Footer save={settings ? "保存设置" : "生成并上班"} close={() => ui.open(null)} />
    </form>
  );
}
export function Modal({ ui, pane }: { ui: UI; pane: Pane }) {
  const { kind, id } = pane,
    o = ui.s.orders.find((o) => o.id === id),
    w = ui.s.workers.find((w) => w.id === id);
  const title = {
    create: "新建订单",
    edit: "编辑订单",
    assign: "指定工作人员",
    detail: "订单详情",
    settings: "仿真设置",
    staff: w ? "编辑 · " + w.name : "添加工作人员",
    generate: "批量生成",
  }[kind];
  let body: ReactNode;
  if (kind === "settings" || kind === "generate") body = <Options ui={ui} settings={kind === "settings"} />;
  else if (kind === "staff") body = <StaffForm ui={ui} w={w} />;
  else if (kind === "detail") body = o && <Detail ui={ui} o={o} />;
  else body = <NewOrder ui={ui} o={o} kind={kind} />;
  return (
    <AntModal
      title={title + (o && kind !== "staff" ? " #" + id : "")}
      open
      width={kind === "detail" ? 1060 : 545}
      footer={null}
      onCancel={() => ui.open(null)}
      closable={{ "aria-label": "关闭" }}
    >
      <div className="modal">{body}</div>
    </AntModal>
  );
}
