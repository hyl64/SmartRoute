import { useEffect, useState } from "react";
import { ArrowRight, Search as Finder, Settings2, Bike, FlaskConical, RotateCcw } from "lucide-react";
import { api, clock, components, countdown, metrics, statuses, weights, type Search } from "./api";
import { Place, Route, Status, type UI } from "./Forms";
import CampusMap from "./Map";
export function Orders(ui: UI) {
  const { s, m, open, act } = ui;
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
  const pending = rows.filter((o) => o.status === 0).map((o) => o.id);
  const checked = pending.filter((id) => ids.includes(id));
  return (
    <section className="card list">
      <header className="between">
        <div className="tabs">
          {["日常订单", "已归档"].map((label, i) => (
            <button
              key={i}
              className={archived === !!i ? "active" : ""}
              onClick={() => {
                A(!!i);
                S(-1);
                I([]);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="actions">
          <div className="input">
            <Finder />
            <input placeholder="搜索订单 ID" value={query} onChange={(e) => Q(e.target.value)} />
          </div>
          <select value={status} onChange={(e) => S(+e.target.value)}>
            <option value={-1}>全部状态</option>
            {statuses.map(
              (n, i) =>
                (!archived || i >= 4) && (
                  <option key={i} value={i}>
                    {n}
                  </option>
                ),
            )}
          </select>
          {!archived && (
            <button
              disabled={!checked.length}
              onClick={async () => {
                if (await act("batch", { ids: checked })) I([]);
              }}
            >
              智能派单 ({checked.length})
            </button>
          )}
        </div>
      </header>
      <div className="table">
        <table>
          <thead>
            <tr>
              <th>
                {!archived && (
                  <input
                    aria-label="全选待派订单"
                    type="checkbox"
                    disabled={!pending.length}
                    checked={!!pending.length && pending.length === checked.length}
                    onChange={(e) => I(e.target.checked ? pending : [])}
                  />
                )}
              </th>
              {["订单 ID", "取送地点", "状态", "工作人员", "创建时间", "已计费用", "操作"].map((n) => (
                <th key={n}>{n}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.id}>
                <td>
                  {!o.status && (
                    <input
                      type="checkbox"
                      aria-label={"选择 " + o.id}
                      checked={ids.includes(o.id)}
                      onChange={(e) =>
                        I(e.target.checked ? [...ids, o.id] : ids.filter((id) => id !== o.id))
                      }
                    />
                  )}
                </td>
                <td>
                  <b>#{o.id}</b>
                </td>
                <td>
                  <Route o={o} m={m} />
                </td>
                <td>
                  <Status o={o} />
                </td>
                <td>{s.workers[o.worker - 1]?.name || "—"}</td>
                <td>{clock(o.created)}</td>
                <td>{o.status === 4 ? "¥" + (o.fee / 100).toFixed(2) : "—"}</td>
                <td>
                  <div className="actions">
                    <button className="link" onClick={() => open({ kind: "detail", id: o.id })}>
                      查看详情
                    </button>
                    {o.status >= 4 && !archived && (
                      <button className="link" onClick={() => act("archive", { id: o.id })}>
                        归档
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && <p className="empty">暂无符合条件的订单</p>}
      <div className="count">共 {rows.length} 单</div>
    </section>
  );
}
export function Team(ui: UI) {
  const { s, m, open, act } = ui;
  return (
    <div className="people">
      {s.workers.map((w) => (
        <section className="card staff" key={w.id}>
          <div className="between">
            <div className="row">
              <i className={"tile " + (!w.online ? "offline" : "")}>
                <Bike />
              </i>
              <div>
                <h3>{w.name}</h3>
                <small>工作人员 #{String(w.id).padStart(2, "0")}</small>
              </div>
            </div>
            <span className={"badge s" + (!w.online ? 5 : w.leaving ? 0 : w.status === "空闲" ? 4 : 3)}>
              {w.status}
              {w.leaving ? " · 待下班" : ""}
            </span>
          </div>
          <p>
            {(w.next < 0 && m.names[w.node]) || "路段 " + w.node + (w.next >= 0 ? " → " + w.next : "")}{" "}
            {w.stops.length > 0 && <> · 下一站 {m.names[w.stops[0]]}</>}
          </p>
          <div className="between">
            {["已取", "预留", "上限", "速度 km/h"].map((label, i) => (
              <div key={i}>
                <small>{label}</small>
                <h2>{[w.carried, w.reserved, w.capacity, w.speed][i]}</h2>
              </div>
            ))}
          </div>
          <div className="bar">
            <div style={{ width: ((w.reserved + w.carried) * 100) / w.capacity + "%" }} />
          </div>
          <div className="between">
            <small>{countdown(s, w) || "剩余 " + (w.capacity - w.reserved - w.carried) + " 个名额"}</small>
            <div className="actions">
              <button
                title="编辑参数"
                disabled={!!(w.carried + w.reserved)}
                onClick={() => open({ kind: "staff", id: w.id })}
              >
                <Settings2 />
              </button>
              <button disabled={w.leaving} onClick={() => act("shift", { worker: w.id })}>
                {w.online ? (w.carried + w.reserved ? "申请下班" : "下班") : "上班"}
              </button>
            </div>
          </div>
        </section>
      ))}
    </div>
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
        <div className="labMap">
          <CampusMap {...ui} embedded search={paths[i]} />
        </div>
        <p>蓝线为最短路径，紫点为展开节点。使用当前通行条件。</p>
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
