import { useState } from "react";
import {
  MapPinned,
  Inbox,
  Timer,
  PackageCheck,
  Wallet,
  Pause,
  Play,
  ChevronRight,
  Bike,
  Clock3,
  Waypoints,
  ArrowRight,
  X,
  Layers,
} from "lucide-react";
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
  function row(item: Order) {
    const person = s.workers[item.worker - 1],
      rating = item.ratings.find((r) => r.id === item.worker);
    return (
      <article key={item.id} className={item === o ? "chosen" : ""}>
        <button className="entry" onClick={() => select(item === o ? 0 : item.id)}>
          <div className="between">
            <b>#{item.id}</b>
            <Status o={item} />
          </div>
          <Route m={m} o={item} />
        </button>
        <div className="between">
          <small>
            {item.reason ||
              [
                person?.name,
                item.manual ? "手动指定" : rating ? "推荐 " + rating.score.toFixed(1) + " 分" : "",
                item.status < 4 ? countdown(s, person) : clock(item.finished),
              ]
                .filter(Boolean)
                .join(" · ")}
          </small>
          <button className="link" onClick={() => open({ kind: "detail", id: item.id })}>
            详情
            <ChevronRight />
          </button>
        </div>
      </article>
    );
  }
  return (
    <>
      <div className="metrics">
        {[Inbox, Timer, PackageCheck, Wallet].map((Icon, i) => (
          <section className={"card metric c" + i} key={i}>
            <i className="tile">
              <Icon />
            </i>
            <div>
              <small>{["待派单", "进行中", "已送达", "配送费合计"][i]}</small>
              <div className="num">
                {i === 3 ? (
                  <>
                    <em>¥</em>
                    {(s.totals[i] / 100).toFixed(2)}
                  </>
                ) : (
                  <>
                    {s.totals[i]}
                    <em>单</em>
                  </>
                )}
              </div>
            </div>
          </section>
        ))}
      </div>
      <div className="desk">
        <section className="card mapCard">
          <header className="between">
            <h3>
              <MapPinned />
              校园地图
            </h3>
            <div className="key">
              <span>取件点</span>
              <span>送达点</span>
              <span>
                <Bike />
                工作人员
              </span>
            </div>
          </header>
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
          <div className="between playback">
            <div className="row">
              <button
                className="primary play"
                aria-label={s.running ? "暂停" : "播放"}
                onClick={() => act("play", { running: !s.running })}
              >
                {s.running ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
              </button>
              <b>{clock(s.now)}</b>
              <span className={"badge " + (s.running ? "s4" : "s5")}>
                {s.running ? "运行中" : "已暂停"}
              </span>
            </div>
            <div className="row">
              <small>仿真速度</small>
              <div className="tabs">
                {[1, 10, 30].map((v) => (
                  <button
                    key={v}
                    className={s.speed === v ? "active" : ""}
                    onClick={() => act("speed", { speed: v })}
                  >
                    {v}×
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
        <section className="card side">
          <header>
            <button className={!showStaff ? "on" : ""} onClick={() => toggle(false)}>
              订单动态 <b>{orders.length}</b>
            </button>
            <button className={showStaff ? "on" : ""} onClick={() => toggle(true)}>
              在线人员 <b>{users.length}</b>
            </button>
          </header>
          <div className="feed">
            {showStaff ? (
              users.length ? (
                users.map((w) => (
                  <article key={w.id}>
                    <div className="between">
                      <strong>{w.name}</strong>
                      <span className="badge s3">
                        {w.status}
                        {w.leaving ? " · 待下班" : ""}
                      </span>
                    </div>
                    <p>
                      已取 {w.carried} · 预留 {w.reserved} · 上限 {w.capacity}
                    </p>
                    <small>{countdown(s, w) || m.names[w.node] || "路段 " + w.node}</small>
                  </article>
                ))
              ) : (
                <p className="empty">暂无在线人员</p>
              )
            ) : orders.length ? (
              orders.slice().reverse().map(row)
            ) : (
              <div className="empty">
                <div className="illustration">
                  <Layers size={36} />
                </div>
                <h3>暂无订单</h3>
                <p>新建订单，或试试双单配送演示</p>
                <button className="soft" onClick={load}>
                  <Waypoints />
                  载入两笔订单
                </button>
              </div>
            )}
          </div>
          {!showStaff && !orders.length && (
            <div className="demo">
              <b>
                <Bike /> {users.length ? users[0].name + " · " + users[0].status : "暂无在线人员"}
              </b>
              <p>
                金桂苑 <ArrowRight /> 42、43 号楼
              </p>
              <small>同一取件点，两个目的地。载入后点击播放，观察派单与配送过程。</small>
            </div>
          )}
          {!showStaff && orders.length > 0 && (
            <div className="hint">
              <Clock3 />{" "}
              {o?.trace.length
                ? countdown(s, w) || "绿色实线为轨迹，蓝色虚线为预计路线"
                : "点击订单聚焦路线，详情可查看评分"}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
