import { createRoot } from "react-dom/client";
import { useState, useEffect, useRef } from "react";
import {
  LayoutDashboard,
  ClipboardList,
  Users,
  FlaskConical,
  Settings2,
  Plus,
  MapPin,
  UserPlus,
  UsersRound,
  RefreshCw,
} from "lucide-react";
import { api, type State, type Campus, type Action } from "./api";
import Dashboard from "./Dashboard";
import { Team, Orders, Lab } from "./Pages";
import { Modal, type Pane } from "./Forms";
import mark from "../mark.svg";
import "./style.css";

const names = ["调度工作台", "订单管理", "工作人员", "算法实验"];
function App() {
  const [page, go] = useState(0),
    [s, state] = useState<State>(),
    [m, map] = useState<Campus>();
  const [pane, open] = useState<Pane | null>(null),
    [notice, warn] = useState(""),
    [down, offline] = useState(false);
  const busy = useRef(false),
    seq = useRef(0);
  useEffect(() => {
    let stop = false,
      timer = 0;
    async function pull() {
      let delay = 1500;
      if (!busy.current) {
        const version = seq.current;
        try {
          if (!m) map(await api<Campus>("map"));
          const next = await api<State>("state");
          if (version === seq.current && !stop) {
            state(next);
            offline(false);
          }
          if (next.running && !document.hidden) delay = 220;
        } catch {
          offline(true);
        }
      }
      if (!stop) timer = window.setTimeout(pull, delay);
    }
    pull();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [m, s?.running]);
  useEffect(() => {
    const t = setTimeout(() => warn(""), 4200);
    return () => clearTimeout(t);
  }, [notice]);
  const act: Action = async (op, params = {}) => {
    if (busy.current) return;
    busy.current = true;
    seq.current++;
    warn("");
    try {
      const next = await api<State>("action", { op, ...params });
      offline(false);
      state(next);
      if (op === "create") {
        const o = next.orders.at(-1)!;
        warn(
          "订单 #" + o.id + (o.worker ? " 已分配给" + next.workers[o.worker - 1].name : " · " + o.reason),
        );
      }
      return next;
    } catch (e) {
      warn(e instanceof Error ? e.message : "操作失败");
    } finally {
      busy.current = false;
    }
  };
  if (!s || !m)
    return (
      <div className="loading">
        <img width="46" src={mark} />
        {down ? "正在重新连接本地 C 服务…" : "正在加载校园路网…"}
      </div>
    );
  const ui = { s, m, act, open };
  const Page = [Dashboard, Orders, Team, Lab][page];
  return (
    <>
      <div className="top">
        <nav>
          <div className="brand">
            <img src={mark} />
            智途 <span>SmartRoute</span>
          </div>
          <div className="navs">
            {[LayoutDashboard, ClipboardList, Users, FlaskConical].map((Icon, i) => (
              <button key={i} className={i === page ? "on" : ""} onClick={() => go(i)}>
                <Icon />
                {names[i]}
              </button>
            ))}
          </div>
          <div className="account">
            <span className={down ? "error" : ""}>{down ? "服务离线" : "服务在线"}</span>
            <i>管</i>管理员
          </div>
        </nav>
      </div>
      <main>
        <div className="heading between">
          <div>
            <h1>{page ? names[page] : "实时调度"}</h1>
            <p>
              <MapPin />
              上海师范大学 · 奉贤校区
            </p>
          </div>
          <div className="actions">
            {page === 0 && (
              <button title="仿真设置" onClick={() => open({ kind: "settings" })}>
                <Settings2 />
                仿真设置
              </button>
            )}
            {page <= 1 && (
              <button className="primary" onClick={() => open({ kind: "create" })}>
                <Plus />
                新建订单
              </button>
            )}
            {page === 2 && (
              <>
                <button disabled={s.workers.length >= 30} onClick={() => open({ kind: "generate" })}>
                  <UsersRound />
                  批量生成
                </button>
                <button
                  disabled={s.workers.length >= 30}
                  className="primary"
                  onClick={() => open({ kind: "staff" })}
                >
                  <UserPlus />
                  添加人员
                </button>
              </>
            )}
          </div>
        </div>
        <Page {...ui} />
      </main>
      {pane && <Modal key={pane.kind} ui={ui} pane={pane} />}
      {notice && (
        <div role="status" className="toast">
          {notice}
        </div>
      )}
      {down && (
        <div className="toast">
          <RefreshCw />
          服务连接中断，正在重试
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
