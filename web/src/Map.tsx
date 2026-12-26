import { useRef, useState, useEffect } from "react";
import { Bike, Plus, Minus, Scan, Construction, Undo2, Navigation2 } from "lucide-react";
import type { Model, Order, Point, Search } from "./api";

type Props = Model & {
  order?: Order;
  search?: Search;
  onPlace?: (id: number) => void;
  selected?: number;
  embedded?: boolean;
};
const captions: [number, number, string][] = [
  [1725, 2248, "星云湖"],
  [1352, 1297, "月亮湖"],
  [1810, 996, "北区田径场"],
  [1313, 1923, "南区田径场"],
  [2280, 1482, "校医院"],
  [2147, 676, "科技楼"],
  [947, 2006, "高尔夫练习场"],
  [802, 1684, "大学生发展中心"],
  [2010, 2387, "南大门"],
  [2340, 1568, "东门"],
  [1826, 2134, "行政楼"],
  [2292, 1791, "第五教学楼"],
  [1340, 2272, "体育馆"],
  [2049, 969, "第一教学楼"],
  [2056, 1100, "第二教学楼"],
  [1785, 1573, "学 海 路"],
  [1532, 2056, "云海路"],
  [429, 2009, "人工湖"],
  [1029, 735, "海 泉 路"],
  [853, 2507, "海 思 路"],
];
const home = { x: 1430, y: 1550, z: 1 };

export default function CampusMap({ s, m, act, order, search, onPlace, selected, embedded }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [size, resize] = useState([800, 520]);
  const [edit, editing] = useState(false);
  const [view, set] = useState(home);
  const drag = useRef<{ x: number; y: number; v: typeof home; moved: boolean } | null>(null);
  const [width, height] = size;
  const scale = Math.min(width / 2640, height / 1970) * view.z;
  const project = ([x, y]: Point) =>
    [(x - view.x) * scale + width / 2, (y - view.y) * scale + height / 2] as Point;
  const at = (k: number) => project(m.nodes[k]);
  const person = order && order.status > 0 && order.status < 4 ? s.workers[order.worker - 1] : undefined;
  const pos = person ? project([person.x, person.y]) : null;
  const highlighted = order ? [order.from, order.to, ...(person?.stops || [])] : search?.path || [];
  useEffect(() => {
    const ob = new ResizeObserver(([e]) =>
      resize([e.contentRect.width || 800, e.contentRect.height || 520]),
    );
    ob.observe(box.current!);
    return () => ob.disconnect();
  }, []);
  const focus = order?.id ?? search?.path.join("-") ?? selected;
  useEffect(() => {
    if (!order && !search) {
      const point = selected == null ? null : m.nodes[selected];
      set(embedded && point ? { x: point[0], y: point[1], z: 2.7 } : home);
      return;
    }
    const points = [...highlighted, ...(order?.trace || []), ...(person?.path || [])].map(
      (i) => m.nodes[i],
    );
    if (!points.length) {
      set(home);
      return;
    }
    const bounds = (i: number) => [
      Math.min(...points.map((p) => p[i])),
      Math.max(...points.map((p) => p[i])),
    ];
    const [l, r] = bounds(0),
      [t, b] = bounds(1);
    const unit = Math.min(width / 2640, height / 1970);
    set({
      x: (l + r) / 2,
      y: (t + b) / 2,
      z: Math.max(
        1,
        Math.min(4, (width - 148) / (r - l + 90) / unit, (height - 136) / (b - t + 90) / unit),
      ),
    });
  }, [focus, width, height]);
  function zoom(f: number, dx = 0, dy = 0) {
    const z = Math.min(9, Math.max(0.8, view.z * f));
    const diff = (1 - view.z / z) / scale;
    set({ ...view, z, x: view.x + dx * diff, y: view.y + dy * diff });
  }
  const path = (points: Point[], color: string, dash?: string) => (
    <g fill="none" strokeLinejoin="round" strokeLinecap="round">
      <polyline points={points.join(" ")} stroke="#ffffffd9" strokeWidth={8} />
      <polyline points={points.join(" ")} stroke={color} strokeWidth={4.5} strokeDasharray={dash} />
    </g>
  );
  const traffic =
    search || (embedded && !order) ? [] : s.workers.filter((w) => w.online && (!order || person === w));
  const seen: Point[] = [];
  function label(i: number) {
    const [x, y] = at(i);
    const pickup = i < m.pickups,
      important = highlighted.includes(i) || selected === i;
    if (!important && !pickup && scale < 0.17 && !onPlace && i !== 6 && i !== 13) return null;
    if (!important && !pickup && view.z < 1.7 && i < 13 && i !== 6 && i !== 8 && i !== 9 && !onPlace)
      return null;
    const text = m.names[i].replace(" 号楼", "号楼");
    const w = text.length * 12 + 12;
    const above = pickup || i === 7 || i === 12;
    const horizontal = [8, 9, 6, 11, 7, 12].includes(i) ? ([8, 11, 7].includes(i) ? 1 : -1) : 0;
    const lx = x + horizontal * (w / 2 + 3),
      ly = y + (above ? -23 : 22);
    const color = selected === i ? "#1958ef" : pickup ? "#0b936e" : "#2859d2";
    if (
      !important &&
      !pickup &&
      !onPlace &&
      seen.some(([a, b]) => Math.abs(a - lx) < w + 1 && Math.abs(b - ly) < 22)
    )
      return null;
    seen.push([lx, ly]);
    const stop = person?.stops.indexOf(i) ?? -1;
    return (
      <g
        key={i}
        className={onPlace ? "place" : ""}
        onClick={() => {
          if (!drag.current?.moved) onPlace?.(i);
        }}
      >
        <rect
          x={lx - w / 2}
          y={ly - 10}
          width={w}
          height="20"
          rx="6"
          fill={important ? color : "#fffffff5"}
          className="mapTag"
        />
        <text x={lx} y={ly + 4.2} fontSize={12} fontWeight={650} fill={important ? "white" : color}>
          {text}
        </text>
        <circle
          cx={x}
          cy={y}
          r={stop >= 0 ? 9 : pickup || important ? 6 : 4}
          fill={color}
          stroke="white"
          strokeWidth={2}
        />
        {stop >= 0 && (
          <text x={x} y={y + 3.6} fill="white" fontSize={10} fontWeight="bold">
            {stop + 1}
          </text>
        )}
      </g>
    );
  }
  return (
    <div className="map" ref={box}>
      <svg
        width="100%"
        height="100%"
        textAnchor="middle"
        style={{ touchAction: "none", cursor: edit ? "crosshair" : "grab" }}
        onWheel={(e) => {
          if (embedded && !e.ctrlKey) return;
          const r = e.currentTarget.getBoundingClientRect();
          zoom(e.deltaY > 0 ? 0.83 : 1.2, e.clientX - r.left - width / 2, e.clientY - r.top - height / 2);
        }}
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, y: e.clientY, v: view, moved: false };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!e.buttons || !d) return;
          const x = e.clientX - d.x,
            y = e.clientY - d.y;
          if (Math.abs(x) + Math.abs(y) > 4) {
            d.moved = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            set({
              ...d.v,
              x: Math.max(0, Math.min(3300, d.v.x - x / scale)),
              y: Math.max(500, Math.min(2500, d.v.y - y / scale)),
            });
          }
        }}
      >
        <image
          href="/campus.webp"
          x={project([-46, 448])[0]}
          y={project([-46, 448])[1]}
          width={(5120 * scale) / 1.5}
          height={(3200 * scale) / 1.5}
          preserveAspectRatio="none"
        />
        {captions.map(([x, y, n], i) => {
          const [a, b] = project([x, y]);
          return (
            (scale > 0.4 || i < (scale < 0.17 ? 1 : 10)) && (
              <text
                key={i}
                x={a}
                y={b}
                fill="#48627a"
                stroke="#ffffffe6"
                strokeWidth="3"
                paintOrder="stroke"
                fontSize={view.z > 1.5 ? 12 : 10.5}
                fontWeight="550"
              >
                {n}
              </text>
            )
          );
        })}
        {m.roads.map(
          ([a, b], i) =>
            (edit || s.closed.includes(i)) && (
              <polyline
                key={i}
                points={[at(a), at(b)].join(" ")}
                stroke={s.closed.includes(i) ? "#ee435d" : "#7195bfaa"}
                strokeWidth={s.closed.includes(i) ? 6 : 3.5}
                strokeLinecap="round"
              />
            ),
        )}
        {search && (
          <>
            {search.visited.map((i) => (
              <circle key={i} cx={at(i)[0]} cy={at(i)[1]} r={4} fill="#8950e1" opacity=".65" />
            ))}
            {path(search.path.map(at), "#2862f6")}
          </>
        )}
        {traffic.map(
          (w) =>
            w.path.length > 0 && (
              <g key={w.id}>{path([project([w.x, w.y]), ...w.path.map(at)], "#275df7", "8 6")}</g>
            ),
        )}
        {order && path([...order.trace.map(at), ...(pos ? [pos] : [])], "#0a9e89")}
        {!edit &&
          m.names
            .map((_, i) => i)
            .sort((a, b) => Number(highlighted.includes(b)) - Number(highlighted.includes(a)))
            .map(label)}
        {!edit &&
          traffic.map((w) => {
            const [x, y] = project([w.x, w.y]);
            return (
              <g key={w.id} transform={"translate(" + x + " " + y + ")"} pointerEvents="none">
                <circle r={scale < 0.17 ? 14 : 19} fill="#2862fa2b" />
                <circle
                  r={scale < 0.17 ? 10 : 13}
                  stroke="white"
                  strokeWidth="2.5"
                  fill="#235bf0"
                  className="mapTag"
                />
                <g transform={scale < 0.17 ? "translate(-6.5 -6.5)" : "translate(-8.5 -8.5)"}>
                  <Bike
                    style={{ width: scale < 0.17 ? 13 : 17, height: scale < 0.17 ? 13 : 17 }}
                    color="white"
                  />
                </g>
                <title>{w.name}</title>
              </g>
            );
          })}
        {edit &&
          m.roads.map(([a, b], i) => (
            <polyline
              key={i}
              className="road"
              points={[at(a), at(b)].join(" ")}
              onClick={() => {
                if (!drag.current?.moved) act("road", { edge: i });
              }}
            >
              <title>切换路段 {i + 1}</title>
            </polyline>
          ))}
      </svg>
      {!embedded && !search && (
        <div className="roadTools">
          <button className={edit ? "primary" : ""} onClick={() => editing(!edit)}>
            <Construction />
            {edit ? "结束封路" : "模拟封路"}
          </button>
          {s.closed.length > 0 && (
            <button onClick={() => act("road", { edge: -1 })}>
              <Undo2 />
              恢复 {s.closed.length} 段
            </button>
          )}
          {edit && <span>点击路段切换通行</span>}
        </div>
      )}
      <div className="zoom">
        <button title="放大" onClick={() => zoom(1.4)}>
          <Plus />
        </button>
        <button title="缩小" onClick={() => zoom(0.714)}>
          <Minus />
        </button>
        <button title="全校视图" onClick={() => set(home)}>
          <Scan />
        </button>
      </div>
      <div className="north">
        <Navigation2 size={16} fill="currentColor" />N
      </div>
    </div>
  );
}
