export type Point = [number, number];
export type Campus = { nodes: Point[]; roads: Point[]; names: string[]; pickups: number };
export type Search = { path: number[]; visited: number[]; distance: number };
export type Rating = {
  id: number;
  distance: number;
  extra: number;
  load: number;
  slack: number;
  score: number;
  reason?: string;
};
export type Order = {
  id: number;
  trip: number;
  from: number;
  to: number;
  status: number;
  worker: number;
  manual: boolean;
  held: boolean;
  autoAt: number;
  archived: boolean;
  fee: number;
  reason?: string;
  created: number;
  assigned: number;
  picked: number;
  sent: number;
  finished: number;
  trace: number[];
  ratings: Rating[];
};
export type Staff = {
  id: number;
  name: string;
  x: number;
  y: number;
  node: number;
  next: number;
  capacity: number;
  speed: number;
  online: boolean;
  leaving: boolean;
  blocked: boolean;
  reserved: number;
  carried: number;
  firstPick: number;
  status: string;
  path: number[];
  stops: number[];
};
export type State = {
  sequence: number;
  now: number;
  running: boolean;
  nextArrival: number;
  manualNext: boolean;
  speed: number;
  wait: number;
  workers: Staff[];
  orders: Order[];
  totals: number[];
  closed: number[];
};
export type Action = (op: string, params?: Record<string, unknown>) => Promise<State | undefined>;
export type Model = { s: State; m: Campus; act: Action };

export async function api<T>(path: string, data?: unknown): Promise<T> {
  const res = await fetch("/api/" + path, {
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
    ...(data
      ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }
      : {}),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || "操作失败");
  return body;
}
export const statuses = ["待派单", "已派待取", "已取待送", "配送中", "已送达", "已取消"];
const pad = (v: number) => String(v).padStart(2, "0");
export const clock = (v: number) =>
  v < 0 ? "—" : [Math.floor(v / 3600 + 12) % 24, Math.floor(v / 60) % 60, v % 60].map(pad).join(":");
export function countdown(s: State, w?: Staff) {
  if (!w) return "";
  if (w.blocked) return "等待通路";
  if (w.firstPick < 0) return "";
  const t = Math.max(0, s.wait - s.now + w.firstPick);
  return "取餐剩余 " + pad(Math.floor(t / 60)) + ":" + pad(t % 60);
}
export const metrics = ["取餐距离", "新增路程", "空余名额", "剩余时间"];
export function components(r: Pick<Rating, "distance" | "extra" | "load" | "slack">) {
  return [1 / (1 + r.distance / 500), 1 / (1 + r.extra / 500), r.load, r.slack];
}
export const weights = [30, 40, 15, 15];

export type Site = { id: number; name: string; note: string; zone: string; pickup: boolean };
export type Day = { day: number; orders: number; delivered: number; cents: number; seconds: number };
// A reproducible calendar for simulation, day zero at 12:00.
export function dayLabel(day: number) {
  const d = new Date(Date.UTC(2026, 10, 27 + day));
  return d.toISOString().slice(0, 10);
}
export const stamp = (seconds: number) =>
  seconds < 0 ? "—" : dayLabel(Math.floor((seconds + 43200) / 86400)).slice(5) + " " + clock(seconds);

export function dispatchNote(s: State, o: Order) {
  if (o.status !== 0) return "";
  if (o.held) return "手动暂存 · 等待管理员";
  if (o.autoAt > s.now) return o.autoAt - s.now + " 秒后自动派单";
  return (o.reason || "暂无合适人员") + " · 自动重试";
}
