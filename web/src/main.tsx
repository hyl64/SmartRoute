import dayjs from "dayjs";
import "dayjs/locale/zh-cn";
import { createRoot } from "react-dom/client";
import { useState, useRef, useEffect } from "react";
import "@ant-design/v5-patch-for-react-19";
import "@refinedev/antd/dist/reset.css";
import "./style.css";
import { api, type Action, type Campus, type State } from "./api";
import { Modal, type Pane } from "./Forms";
import { Platform } from "./App";
import mark from "../mark.svg";
dayjs.locale("zh-cn");
function App() {
  const [s, state] = useState<State>(),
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

  return (
    <Platform model={{ s, m, act, open }} down={down}>
      {pane && <Modal key={pane.kind} pane={pane} ui={{ s, m, act, open }} />}
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
      {down && <div className="toast">服务连接中断，正在重试</div>}
    </Platform>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
