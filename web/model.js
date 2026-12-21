// 调度数据和离散事件模拟。骑手按接单顺序依次完成取件、送达两个阶段。
const types = ['餐饮外卖', '快递代取', '文件代送', '其他'],
  labels = { pending: '待派单', delivering: '配送中', done: '已完成', cancelled: '已取消' };
const palette = [
  '#28efd2',
  '#aa83ff',
  '#ffb450',
  '#48baff',
  '#ff7694',
  '#77da82',
  '#7793ff',
  '#fba6e5',
  '#c9e872',
  '#72eafa',
];
const route = (a, b) => Engine.path(S.nodes, S.edges, a, b);
const rider = (id) => S.riders.find((r) => r.id === id),
  findOrder = (id) => S.orders.find((o) => id === o.id),
  named = () => S.nodes.filter((n) => n.name);
const queue = (r) =>
  S.orders
    .filter((o) => o.rider === r.id && o.status === 'delivering')
    .reverse()
    .sort((a, b) => (a.sequence || 0) - (b.sequence || 0));
const locationName = (id) => S.nodes[id]?.name || '路口 ' + (id + 1);
const newId = () => 'SR' + ++S.serial;
function seedData() {
  let seed = 5178,
    rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    pick = (a) => a[Math.floor(rnd() * a.length)];
  let riders = '林浩宇 周予安 许嘉乐 陈一鸣 何雨桐 江川 沈星河 唐宁 郑齐 吴帆'
    .split(' ')
    .map((name, i) => ({
      id: i + 1,
      name,
      phone: '188000001' + (10 + i),
      online: i < 8,
      node: [9, 14, 25, 33, 7, 3, 11, 28, 11, 17][i],
      color: palette[i],
    }));
  let users =
    '赵晓 李佳宁 余川 苏昕 叶欢 沈思远 刘心悦 江晓宇 夏小满 方知言 许墨 季北 陆鸣 贺清 陈晨 马一凡'
      .split(' ')
      .map((name, i) => ({ id: i + 1, name, phone: '188000002' + (10 + i) }));
  let history = Array.from({ length: 14 }, (_, d) =>
    [2, 0, 0, 0, 0, 1, 4, 12, 19, 13, 16, 32, 47, 27, 12, 10, 15, 29, 39, 26, 15, 12, 8, 5].map((v) =>
      Math.round(v * (0.62 + 0.02 * d) * (0.78 + 0.45 * rnd()))
    )
  );
  let now = Date.now(),
    orders = [],
    serial = 10000;
  for (let i = 0; i < 286; i++) {
    let t = now - 600000 - (286 - i) * 90000,
      from = pick([1, 9, 30, 25, 14, 33, 17]),
      to = pick([19, 29, 11, 6, 32, 22, 15]);
    orders.unshift({
      id: 'SR' + ++serial,
      from,
      to,
      user: pick(users).id,
      rider: pick(riders).id,
      priority: rnd() < 0.1,
      createdAt: t,
      finishedAt: t + 300000 + Math.floor(rnd() * 300000),
      status: 'done',
      fee: pick([3, 4, 5, 5, 6, 8]),
      type: from === 17 ? types[2] : [1, 9, 25, 30].includes(from) ? types[0] : types[1],
      note: '',
    });
  }
  for (let [i, [from, to]] of [
    [9, 19],
    [14, 17],
    [25, 29],
    [33, 32],
    [7, 3],
    [3, 58],
    [33, 22],
    [9, 29],
    [17, 32],
    [14, 30],
    [25, 22],
    [33, 11],
  ].entries()) {
    let r = i < 6 ? i + 1 : null;
    orders.unshift({
      id: 'SR' + ++serial,
      from,
      to,
      user: i + 1,
      rider: r,
      priority: i === 0 || i === 10,
      createdAt: now - (12 - i) * 50000,
      status: r ? 'delivering' : 'pending',
      finishedAt: null,
      fee: [5, 6, 4, 5, 4, 6, 5, 6, 4, 7, 8, 5][i],
      type: types[[0, 1, 0, 2, 2, 1, 1, 0, 2, 1, 0, 1][i]],
      note: '',
      picked: !!r,
    });
  }
  return {
    version: 1,
    seq: 0,
    ...campus(),
    serial,
    orders,
    users,
    riders,
    history,
    notifications: [],
    speed: 1,
    sim: null,
  };
}
// 路线包含完整几何路径和取件点下标，进度为沿当前折线走过的距离。
function plan(r) {
  let o = queue(r)[0];
  r.pos = 0;
  r.track = null;
  if (!o) return;
  if (r.node === o.from) o.picked = true;
  let a = route(r.node, o.picked ? o.to : o.from),
    b = o.picked ? null : route(o.from, o.to);
  if (!a.path.length || (b && !b.path.length)) return;
  r.track = {
    order: o.id,
    ids: a.path.concat(b ? b.path.slice(1) : []),
    pick: b ? a.path.length - 1 : 0,
    total: a.distance + (b ? b.distance : 0),
  };
}
function initTracks() {
  for (let r of S.riders) {
    plan(r);
    if (r.track) r.pos = r.track.total * ([0.39, 0.57, 0.45, 0.36, 0.29, 0.36][r.id - 1] || 0);
  }
}
function position(r) {
  let t = r.track,
    d = r.pos || 0,
    prev = S.nodes[r.node];
  if (!t) return { ...prev, at: 0 };
  for (let i = 1; i < t.ids.length; i++) {
    let p = S.nodes[t.ids[i]],
      a = p.x - prev.x,
      b = p.y - prev.y,
      k = Math.hypot(a, b);
    if (k > d) return { x: prev.x + (a * d) / k, y: prev.y + (b * d) / k, at: i - 1, u: d / k };
    d -= k;
    prev = p;
  }
  return { ...prev, at: t.ids.length - 1, u: 0 };
}
// 在道路状态改变时从当前位置附近的可通行路口重新寻路，已取件的订单不再返回取件点。
function snap(r) {
  if (r.track) {
    let p = position(r),
      o = findOrder(r.track.order);
    r.node = r.track.ids[p.at + (p.u > 0.5 ? 1 : 0)];
    if (o && p.at >= r.track.pick) o.picked = true;
  }
}
function rankOrder(o) {
  let options = S.riders
    .filter((r) => r.online && (r.track || !queue(r).length))
    .map((r) => {
      let jobs = queue(r),
        last = jobs.at(-1),
        fromNow = r.track ? r.track.ids[position(r).at] : r.node;
      let direct = route(fromNow, o.from).distance,
        connect = route(last?.to ?? fromNow, o.from).distance;
      return {
        r,
        load: jobs.length,
        distance: Math.round(connect * 1.5),
        detour: Math.round(Math.max(0, connect - direct) * 1.5),
        urgent: o.priority,
      };
    })
    .filter((k) => Number.isFinite(k.distance) && Number.isFinite(k.detour));
  if (!route(o.from, o.to).path.length) return [];
  return Engine.rank(options).map(({ index, score }) => ({ ...options[index], score }));
}
function dispatch(o, r) {
  o.status = 'delivering';
  o.rider = r.id;
  o.picked = false;
  // 插入较早创建的订单时，保持当前正在配送的订单排在首位。
  o.sequence = ++S.seq;
  if (!r.track) plan(r);
}
function alertLog(msg) {
  S.notifications.unshift({ msg, time: Date.now() });
  S.notifications.length = Math.min(60, S.notifications.length);
  S.unread = true;
}
function autoDispatch(list) {
  let n = 0;
  for (let o of [...list].sort(
    (a, b) => Number(b.priority) - Number(a.priority) || a.createdAt - b.createdAt
  )) {
    let top = rankOrder(o)[0];
    if (top) {
      dispatch(o, top.r);
      n++;
    }
  }
  return n;
}
function stepSim(dt) {
  if (S.paused) return;
  let changed = false;
  for (let r of S.riders) {
    if (!r.online || !r.track) continue;
    let d = dt * S.speed * 1.9;
    while (r.track && d > 0) {
      let t = r.track,
        o = findOrder(t.order),
        advance = Math.min(d, t.total - r.pos);
      r.pos += advance;
      d -= advance;
      if (!o.picked && position(r).at >= t.pick) o.picked = true;
      if (r.pos < t.total - 1e-6) break;
      r.node = o.to;
      o.status = 'done';
      o.finishedAt = Date.now();
      o.picked = true;
      changed = true;
      alertLog(`${r.name} 已送达 ${o.id} · ${locationName(o.to)}`);
      plan(r);
    }
  }
  if (S.sim) {
    S.sim.elapsed += dt * S.speed;
    if (S.sim.ids.every((id) => ['done', 'cancelled'].includes(findOrder(id)?.status) || !findOrder(id)))
      finishPeak();
  }
  if (changed) {
    updateLive();
    save();
  }
}
function simulatePeak() {
  let users = S.users.filter((u) => !u.disabled),
    nodes = named();
  if (!users.length || !S.riders.length || nodes.length < 2) return toast('请先添加用户、骑手和配送地点');
  if (S.edges.some((e) => e.closed)) return toast('请先在校园地图中恢复道路，再启动模拟');
  S.riders.forEach((r) => (r.online = true));
  let pick = (a) => a[Math.floor(Math.random() * a.length)],
    list = [];
  for (let i = 0; i < 50; i++) {
    let from = pick([9, 25, 30, 1, 14, 33]),
      to = pick(nodes.filter((n) => n.id !== from)).id;
    let o = {
      id: newId(),
      createdAt: Date.now() + i,
      user: pick(users).id,
      rider: null,
      from,
      to,
      type: types[[1, 9, 25, 30].includes(from) ? 0 : 1],
      status: 'pending',
      priority: i % 8 === 0,
      finishedAt: null,
      fee: 3 + (i % 6),
      note: '午高峰模拟',
    };
    list.push(o);
    S.orders.unshift(o);
  }
  S.sim = { ids: list.map((o) => o.id), elapsed: 0 };
  S.speed = 64;
  S.paused = false;
  autoDispatch(list);
  alertLog('午高峰模拟开始，已新增 50 单');
  tab = 'delivering';
  closeModal();
  navigate('home');
  save();
  toast('已完成智能派单，模拟以 64 倍速运行');
}
function finishPeak() {
  let items = S.sim.ids.map(findOrder).filter((o) => o?.status === 'done');
  S.lastRun = {
    count: items.length,
    seconds: Math.round(S.sim.elapsed),
    amount: items.reduce((a, b) => a + b.fee, 0),
    riders: new Set(items.map((o) => o.rider)).size,
  };
  S.sim = null;
  S.speed = 1;
  alertLog('午高峰模拟结束，已生成报告');
  save();
  if (page === 'home' && !document.querySelector('.dialog')) peakReport();
  else toast('模拟结束，可在午高峰模拟中查看报告');
}
