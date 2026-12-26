import { createRoot } from "react-dom/client";
import { lazy, Suspense, useState, useEffect, useRef } from "react";
import "@ant-design/v5-patch-for-react-19";
import {
  Avatar,
  AutoComplete,
  Badge,
  Button,
  ConfigProvider,
  Drawer,
  Flex,
  Grid,
  Input,
  Layout,
  Menu,
  Space,
  Typography,
} from "antd";
import zhCN from "antd/locale/zh_CN";
import {
  AppstoreOutlined,
  UnorderedListOutlined,
  TeamOutlined,
  ExperimentOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  SearchOutlined,
  PlusOutlined,
  SettingOutlined,
  UserAddOutlined,
  EnvironmentOutlined,
} from "@ant-design/icons";
import { RefreshCw } from "lucide-react";
import { api, type State, type Campus, type Action } from "./api";
import Dashboard from "./Dashboard";

import { Modal, type Pane } from "./Forms";
import mark from "../mark.svg";
import "./style.css";

const Orders = lazy(() => import("./Pages").then((p) => ({ default: p.Orders })));
const Team = lazy(() => import("./Pages").then((p) => ({ default: p.Team })));
const Lab = lazy(() => import("./Pages").then((p) => ({ default: p.Lab })));
const names = ["调度工作台", "订单管理", "工作人员", "算法实验"];
function App() {
  const [page, go] = useState(0),
    [s, state] = useState<State>(),
    [m, map] = useState<Campus>();
  const [pane, open] = useState<Pane | null>(null),
    [notice, warn] = useState(""),
    [down, offline] = useState(false);
  const [compact, collapse] = useState(false),
    [drawer, show] = useState(false),
    [query, search] = useState("");
  const mobile = !Grid.useBreakpoint().lg;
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

  const icons = [<AppstoreOutlined />, <UnorderedListOutlined />, <TeamOutlined />, <ExperimentOutlined />];
  const menu = (
    <>
      <div className="brand">
        <img width={31} src={mark} />
        {(mobile || !compact) && <b>智途 SmartRoute</b>}
      </div>
      <Menu
        mode="inline"
        inlineCollapsed={!mobile && compact}
        selectedKeys={[String(page)]}
        items={names.map((label, k) => ({ label, key: String(k), icon: icons[k] }))}
        onClick={({ key }) => {
          go(+key);
          show(false);
        }}
      />
    </>
  );
  const options = s.orders
    .filter((o) => String(o.id).includes(query.trim().replace("#", "")))
    .slice(-8)
    .reverse()
    .map((o) => ({
      value: String(o.id),
      label: "#" + o.id + " · " + m.names[o.from] + " → " + m.names[o.to] + (o.archived ? "（归档）" : ""),
    }));
  return (
    <Layout style={{ minHeight: "100vh" }}>
      {mobile ? (
        <Drawer
          placement="left"
          open={drawer}
          onClose={() => show(false)}
          width={238}
          closable={false}
          styles={{ body: { padding: 0 } }}
        >
          {menu}
        </Drawer>
      ) : (
        <Layout.Sider theme="light" width={207} collapsedWidth={66} collapsed={compact}>
          {menu}
        </Layout.Sider>
      )}
      <Layout>
        <Layout.Header className="siteHead">
          <Space size={16}>
            <Button
              aria-label="切换导航"
              type="text"
              icon={mobile || compact ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => (mobile ? show(true) : collapse(!compact))}
            />
            <AutoComplete
              style={{ width: mobile ? 155 : 290 }}
              options={options}
              value={query}
              onChange={search}
              onSelect={(id) => {
                search("");
                open({ kind: "detail", id: +id });
              }}
            >
              <Input allowClear prefix={<SearchOutlined />} placeholder="按订单 ID 搜索" />
            </AutoComplete>
          </Space>
          <Space size={16}>
            {!mobile && <Badge status={down ? "error" : "success"} text={down ? "服务离线" : "服务在线"} />}
            <Space>
              <Avatar style={{ background: "#fff1e6", color: "#e85e13" }}>管</Avatar>
              {!mobile && "管理员"}
            </Space>
          </Space>
        </Layout.Header>
        <Layout.Content className="content">
          <Flex justify="space-between" align="center" wrap gap={12} className="heading">
            <Space size={14}>
              <Typography.Title level={4} style={{ margin: 0 }}>
                {names[page]}
              </Typography.Title>
              {!mobile && (
                <Typography.Text type="secondary">
                  <EnvironmentOutlined /> 上海师范大学 · 奉贤校区
                </Typography.Text>
              )}
            </Space>
            <Space>
              {page === 0 && (
                <Button icon={<SettingOutlined />} onClick={() => open({ kind: "settings" })}>
                  仿真设置
                </Button>
              )}
              {page <= 1 && (
                <Button icon={<PlusOutlined />} type="primary" onClick={() => open({ kind: "create" })}>
                  新建订单
                </Button>
              )}
              {page === 2 && (
                <>
                  <Button
                    disabled={s.workers.length >= 30}
                    icon={<TeamOutlined />}
                    onClick={() => open({ kind: "generate" })}
                  >
                    批量生成
                  </Button>
                  <Button
                    type="primary"
                    icon={<UserAddOutlined />}
                    disabled={s.workers.length >= 30}
                    onClick={() => open({ kind: "staff" })}
                  >
                    添加人员
                  </Button>
                </>
              )}
            </Space>
          </Flex>
          <Suspense fallback={<div role="status">加载中…</div>}>
            <Page {...ui} />
          </Suspense>
        </Layout.Content>
      </Layout>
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
    </Layout>
  );
}
createRoot(document.getElementById("root")!).render(
  <ConfigProvider
    locale={zhCN}
    theme={{
      token: {
        colorPrimary: "#f26a21",
        borderRadius: 8,
        colorBgLayout: "#f5f5f5",
        fontFamily: 'Inter, "Microsoft YaHei UI", sans-serif',
      },
      components: { Menu: { itemHeight: 43 }, Layout: { headerBg: "#fff" } },
    }}
  >
    <App />
  </ConfigProvider>,
);
