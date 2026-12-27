import { useEffect, useState } from "react";
import { Pause, Play, SkipForward, RotateCcw } from "lucide-react";
import type { Search } from "./api";
import type { UI } from "./Forms";
import CampusMap from "./Map";

export default function SearchReplay({
  ui,
  search,
  from,
  to,
}: {
  ui: UI;
  search: Search;
  from: number;
  to: number;
}) {
  const n = search.visited.length;
  const last = n + Math.max(0, search.path.length - 1);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [frame, setFrame] = useState(reduced ? last : 0),
    [playing, play] = useState(!reduced),
    [speed, rate] = useState(1);
  const end = frame >= last;
  useEffect(() => {
    if (!playing || end) return;
    const timer = window.setInterval(() => setFrame((x) => Math.min(last, x + 1)), 130 / speed);
    return () => window.clearInterval(timer);
  }, [end, playing, speed, last]);
  const current = search.visited[Math.min(frame, n) - 1];
  const phase = frame < n ? "展开节点" : search.distance < 0 ? "不可达" : end ? "搜索完成" : "回溯路径";
  const seek = (i: number) => {
    play(false);
    setFrame(i);
  };
  function restart() {
    setFrame(0);
    play(true);
  }
  return (
    <>
      <div className="labMap">
        <CampusMap {...ui} embedded search={search} frame={frame} endpoints={[from, to]} />
      </div>
      <div className="replay">
        <div className="between">
          <strong>
            {phase} {frame > 0 && frame < n ? "· " + (ui.m.names[current] || "路口 " + current) : ""}
          </strong>
          <span>
            已展开 {Math.min(n, frame)} / {n}
          </span>
        </div>
        <input
          aria-label="搜索进度"
          type="range"
          min={0}
          max={last}
          value={frame}
          onChange={(e) => seek(+e.target.value)}
        />
        <div>
          <button onClick={() => (end ? restart() : play(!playing))}>
            {playing && !end ? <Pause /> : <Play />}
            {end ? "重播" : playing ? "暂停" : "继续"}
          </button>
          <button disabled={end} onClick={() => seek(frame + 1)}>
            <SkipForward />
            单步
          </button>
          <button title="从头搜索" aria-label="从头搜索" onClick={restart}>
            <RotateCcw />
          </button>
          <select aria-label="搜索速度" value={speed} onChange={(e) => rate(+e.target.value)}>
            {[0.5, 1, 2, 4].map((v) => (
              <option value={v} key={v}>
                {v}×
              </option>
            ))}
          </select>
        </div>
        <small>橙色为当前节点，空心点待展开，紫点已展开。到达终点后沿蓝线回溯。</small>
      </div>
    </>
  );
}
