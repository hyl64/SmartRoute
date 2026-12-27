// Adapted from Refine FineFoods App.tsx (MIT). Local data, campus resources and Chinese labels.
import { lazy, Suspense, createContext, useContext, type PropsWithChildren } from "react";
import {
  Refine,
  type DataProvider,
  type BaseRecord,
  type GetListParams,
  type GetOneParams,
  type UpdateParams,
} from "@refinedev/core";
import {
  KBarPortal,
  KBarAnimator,
  KBarPositioner,
  KBarResults,
  KBarSearch,
  useMatches,
  useRegisterActions,
  RefineKbarProvider,
} from "@refinedev/kbar";
import { ThemedLayout, useNotificationProvider, ErrorComponent } from "@refinedev/antd";
import routerProvider, { DocumentTitleHandler, UnsavedChangesNotifier } from "@refinedev/react-router";
import { BrowserRouter, Route, Routes, Outlet, useNavigate } from "react-router";
import { App as AntApp, Spin, theme } from "antd";
import {
  DashboardOutlined,
  ShoppingOutlined,
  ApartmentOutlined,
  TagsOutlined,
  UnorderedListOutlined,
  ShopOutlined,
  ExperimentOutlined,
} from "@ant-design/icons";
import { BikeWhiteIcon } from "./finefoods/BikeWhiteIcon";
import { ConfigProvider } from "./context";
import { Header, Title } from "./Header";
import { api, type Site, type Day } from "./api";
import { type UI } from "./Forms";
import Dashboard from "./Dashboard";
const Registry = lazy(() => import("./Registry"));
const Management = lazy(() => import("./Management"));

const ctx = createContext<(UI & { down: boolean }) | null>(null);
export const useCampus = () => useContext(ctx)!;
function Shell() {
  const ui = useCampus(),
    navigate = useNavigate();
  return (
    <ThemedLayout Header={Header} Title={Title}>
      <div className="platform" style={{ maxWidth: "1200px", marginLeft: "auto", marginRight: "auto" }}>
        <Suspense fallback={<Spin />}>
          <Outlet
            context={{
              ...ui,
              open: (p: Parameters<UI["open"]>[0]) =>
                p?.kind === "detail" ? navigate("/orders/" + p.id) : ui.open(p),
            }}
          />
        </Suspense>
      </div>
    </ThemedLayout>
  );
}
async function read(resource: string): Promise<BaseRecord[]> {
  if (resource === "sites") return api<Site[]>("sites");
  if (resource === "reports") return (await api<Day[]>("reports")).map((row) => ({ ...row, id: row.day }));
  throw new Error("未知数据资源");
}
// Refine reads stable collections. Time-critical live state stays in a single shared poll.
const provider: DataProvider = {
  getApiUrl: () => "/api",
  getList: async <T extends BaseRecord>({ resource }: GetListParams) => {
    const data = await read(resource);
    return { data: data as T[], total: data.length };
  },
  getOne: async <T extends BaseRecord>({ resource, id }: GetOneParams) => {
    const row = (await read(resource)).find((x) => String(x.id) === String(id));
    if (!row) throw new Error("记录不存在");
    return { data: row as T };
  },
  update: async <T extends BaseRecord, V>({ resource, id, variables }: UpdateParams<V>) => {
    if (resource !== "sites") throw new Error("仅站点支持更新");
    const sites = await api<Site[]>("sites", { ...(variables as object), id: Number(id) });
    const row: BaseRecord | undefined = sites.find((site) => site.id === Number(id));
    if (!row) throw new Error("站点不存在");
    return { data: row as T };
  },
  create: async () => {
    throw new Error("请使用业务操作创建");
  },
  deleteOne: async () => {
    throw new Error("不支持删除");
  },
};
const resources = [
  { name: "dashboard", list: "/", meta: { label: "调度总览", icon: <DashboardOutlined /> } },
  {
    name: "orders",
    list: "/orders",
    show: "/orders/:id",
    meta: { label: "订单管理", icon: <ShoppingOutlined /> },
  },
  {
    name: "trips",
    list: "/trips",
    show: "/trips/:id",
    meta: { label: "配送批次", icon: <ApartmentOutlined /> },
  },
  {
    name: "destinations",
    list: "/destinations",
    show: "/destinations/:id",
    meta: { label: "送达楼栋", icon: <UnorderedListOutlined /> },
  },
  { name: "zones", list: "/zones", meta: { label: "配送区域", icon: <TagsOutlined /> } },
  {
    name: "pickups",
    list: "/pickups",
    show: "/pickups/:id",
    meta: { label: "取件点", icon: <ShopOutlined /> },
  },
  {
    name: "couriers",
    list: "/couriers",
    show: "/couriers/:id",
    meta: { label: "工作人员", icon: <BikeWhiteIcon /> },
  },
  { name: "lab", list: "/lab", meta: { label: "算法实验", icon: <ExperimentOutlined /> } },
];
function PageSearch() {
  const navigate = useNavigate();
  const { token } = theme.useToken();
  useRegisterActions(
    resources.map(({ name, list, meta }) => ({
      id: name,
      name: meta.label,
      icon: meta.icon,
      perform: () => navigate(list),
    })),
    [navigate],
  );
  const { results } = useMatches();
  return (
    <KBarPortal>
      <KBarPositioner style={{ zIndex: 9999, background: token.colorBgMask }}>
        <KBarAnimator
          style={{
            width: "min(92vw,560px)",
            background: token.colorBgElevated,
            color: token.colorText,
            borderRadius: token.borderRadiusLG,
            boxShadow: token.boxShadowSecondary,
            overflow: "hidden",
          }}
        >
          <KBarSearch
            defaultPlaceholder="搜索页面…"
            aria-label="搜索页面"
            style={{
              width: "100%",
              padding: "16px",
              color: "inherit",
              background: "transparent",
              border: 0,
              outline: "none",
              fontSize: 16,
            }}
          />
          {results.length === 0 && <div style={{ padding: 16 }}>没有匹配的页面</div>}
          <KBarResults
            items={results}
            onRender={({ item, active }) =>
              typeof item === "string" ? (
                <span>{item}</span>
              ) : (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "12px 16px",
                    background: active ? token.colorPrimaryBg : undefined,
                    color: active ? token.colorPrimary : undefined,
                  }}
                >
                  {item.icon}
                  {item.name}
                </div>
              )
            }
          />
        </KBarAnimator>
      </KBarPositioner>
    </KBarPortal>
  );
}

const labels: Record<string, string> = {
  "buttons.list": "列表",
  "buttons.show": "详情",
  "buttons.edit": "编辑",
  "buttons.create": "新建",
  "buttons.refresh": "刷新",
  "buttons.save": "保存",
  "buttons.cancel": "取消",
  "buttons.delete": "删除",
  "buttons.back": "返回",
  "buttons.search": "搜索",
  "pages.dashboard.title": "调度总览",
  "dashboard.orders.title": "创建订单",
  "dashboard.newCustomers.title": "已送达",
  "dashboard.revenue.title": "配送费",
};
const i18nProvider = {
  translate: (key: string, args?: unknown, fallback?: string) =>
    labels[key] || fallback || (typeof args === "string" ? args : key),
  changeLocale: async () => {},
  getLocale: () => "zh-CN",
};
export function Platform({ model, down, children }: PropsWithChildren<{ model: UI; down: boolean }>) {
  return (
    <BrowserRouter>
      <ConfigProvider>
        <AntApp>
          <ctx.Provider value={{ ...model, down }}>
            <RefineKbarProvider>
              <Refine
                routerProvider={routerProvider}
                dataProvider={provider}
                resources={resources}
                i18nProvider={i18nProvider}
                options={{
                  syncWithLocation: true,
                  warnWhenUnsavedChanges: true,
                  disableTelemetry: true,
                  reactQuery: {
                    clientConfig: {
                      defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
                    },
                  },
                }}
                notificationProvider={useNotificationProvider}
              >
                <Routes>
                  <Route element={<Shell />}>
                    <Route index element={<Dashboard />} />
                    {["orders", "couriers", "lab"].map((section) => (
                      <Route
                        key={section}
                        path={section + (section === "lab" ? "" : "/:id?")}
                        element={<Management section={section} />}
                      />
                    ))}
                    {["trips", "destinations", "zones", "pickups"].map((section) => (
                      <Route
                        key={section}
                        path={section + "/:id?"}
                        element={<Registry key={section} section={section} />}
                      />
                    ))}
                    <Route path="*" element={<ErrorComponent />} />
                  </Route>
                </Routes>
                {children}
                <PageSearch />
                <UnsavedChangesNotifier />
                <DocumentTitleHandler
                  handler={({ resource }) => (resource?.meta?.label || "校内配送") + " · 智途 SmartRoute"}
                />
              </Refine>
            </RefineKbarProvider>
          </ctx.Provider>
        </AntApp>
      </ConfigProvider>
    </BrowserRouter>
  );
}
