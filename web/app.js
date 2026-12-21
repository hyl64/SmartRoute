'use strict';
let S,
  page = 'home',
  tab = 'delivering',
  server = false,
  activeSave = false,
  dirty = false;
const $ = (s) => document.querySelector(s),
  esc = (v) =>
    String(v ?? '').replace(
      /[&<>"']/g,
      (m) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[m]
    );
function icon(name, size = 18) {
  if (!icons[name]) console.warn('missing icon', name);
  return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || ''}</svg>`;
}
const money = (v) =>
  '¥' + Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const clock = (t) => new Date(t).toTimeString().slice(0, 5);
const navs = {
  home: ['RadioTower', '实时调度'],
  orders: ['ClipboardList', '订单管理'],
  riders: ['Bike', '配送团队'],
  users: ['UsersRound', '用户管理'],
  map: ['Map', '校园地图'],
  analytics: ['ChartNoAxesCombined', '数据分析'],
  lab: ['BrainCircuit', 'AI 实验室'],
  settings: ['Settings', '系统设置'],
};
const btn = (call, txt, ic = '', cls = 'btn') =>
  `<button type="button" class="${cls}" onclick="${call}">${ic ? icon(ic, 16) : ''}${txt}</button>`;
const ib = (call, title, ic) =>
  `<button class="ib" type="button" title="${title}" aria-label="${title}" onclick="${call}">${icon(ic, 19)}</button>`;
function toast(text) {
  let el = document.createElement('div');
  el.textContent = text;
  $('#toasts').append(el);
  setTimeout(() => el.remove(), 3150);
}
async function request(path, method = 'GET', data) {
  let res = await fetch('/api/' + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: data ? JSON.stringify(data) : undefined,
  });
  if (!res.ok) throw Error('API ' + res.status);
  return res.json();
}
const ns = 'sr-shnu-1',
  local = {
    get(k) {
      try {
        return JSON.parse(localStorage.getItem(ns + k));
      } catch {
        return null;
      }
    },
    put(k, v) {
      try {
        localStorage.setItem(ns + k, JSON.stringify(v));
        return true;
      } catch {
        return false;
      }
    },
  };
async function save() {
  if (!server) {
    if (!local.put('data', S)) toast('本地存储空间不足，请导出备份');
    return;
  }
  if (activeSave) {
    dirty = true;
    return;
  }
  activeSave = true;
  try {
    do {
      dirty = false;
      await request('state', 'PUT', S);
    } while (dirty);
    if ($('#database')) $('#database').textContent = 'SQLite 已连接';
  } catch {
    toast('保存失败，请检查本地 C 服务');
    if ($('#database')) $('#database').textContent = '写入失败';
  } finally {
    activeSave = false;
  }
}
function navigate(p) {
  page = navs[p] ? p : 'home';
  document.body.classList.remove('menu-open');
  closeModal();
  refresh();
  window.scrollTo(0, 0);
}
function refresh() {
  clearMap();
  window.updateListView = null;
  document.title = navs[page][1] + ' · 智途 SmartRoute';
  const nav = (k) =>
    `<button onclick="navigate('${k}')" data-page="${k}" class="nav ${k === page ? 'selected' : ''}">${icon(navs[k][0], 19)}${navs[k][1]}${k === 'orders' ? '<b id="waiting"></b>' : ''}</button>`;
  $('#sidebar').innerHTML =
    `<button class="brand" onclick="navigate('home')"><img src="mark.svg" alt="" width="41"><strong>智途</strong><b>SmartRoute</b></button>
 <div class="navs"><small>工作台</small>${['home', 'orders', 'riders', 'users', 'map'].map(nav).join('')}<small>智能分析</small>${nav('analytics')}${nav('lab')}</div>
 <div class="side-end">${nav('settings')}<button class="account" onclick="profile()"><span class="avatar">林</span><span>林知夏<small>调度管理员</small></span>${icon('ChevronsUpDown', 16)}</button></div>`;
  $('#top').innerHTML =
    `<div class="mobile-menu">${ib("document.body.classList.toggle('menu-open')", '菜单', 'Menu')}</div><h1>${navs[page][1]}</h1><span id="live"></span><div class="spacer"></div><div id="sysbtn">${ib('toggleTheme()', '切换明暗主题', isLight() ? 'Moon' : 'Sun')}${ib('alerts()', '消息中心', 'Bell')}<i id="unread"></i></div><span class="topline"></span>${btn('peakDialog()', '午高峰模拟', 'Zap', 'btn peak')}
 ${btn('newOrder()', '新建订单', 'Plus', 'btn primary')}`;
  let root = $('#view');
  root.className = 'view-' + page;
  root.innerHTML = '';
  let api = {
    state: S,
    icon,
    toast,
    esc,
    money,
    openOrder,
    newOrder,
    editOrder,
    assignOrder,
    cancelOrder,
    deleteOrder,
    save,
    refresh,
    navigate,
    modal,
    closeModal,
    avatar: window.SmartAvatar,
  };
  if (page === 'home') {
    root.innerHTML = `<div id="metrics"></div><div class="board"><article id="mapcard"></article><article class="feed"><div class="box-title">实时订单<button class="link" onclick="navigate('orders')">全部订单 ${icon('ChevronRight', 15)}</button></div><div id="tabs"></div><div id="stream"></div></article></div>`;
    initMap();
  } else if (page === 'map') {
    root.innerHTML = '<article id="mapcard"></article>';
    initMap();
  } else if (page === 'settings') settings();
  else if (['lab', 'analytics'].includes(page)) renderInsights(page, root, api);
  else renderLists(page, root, api);
  updateLive();
}
function toggleTheme() {
  document.documentElement.dataset.theme = isLight() ? 'dark' : 'light';
  background = '';
  local.put('theme', document.documentElement.dataset.theme);
  refresh();
}
const isLight = () => document.documentElement.dataset.theme === 'light';
function spark(v, color, i) {
  let step = 118 / (v.length - 1),
    min = Math.min(...v),
    scale = 32 / (Math.max(...v) - min || 1),
    d = 'M0 ' + (38 - (v[0] - min) * scale);
  for (let j = 1; j < v.length; j++) {
    let h = step * (j - 0.5);
    d += ` C${h} ${38 - (v[j - 1] - min) * scale} ${h} ${38 - (v[j] - min) * scale} ${j * step} ${38 - (v[j] - min) * scale}`;
  }
  return `<svg class="spark" viewBox="-1 0 120 48"><defs><linearGradient id="spark${i}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${color}" stop-opacity=".28"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${d} V48H0Z" fill="url(#spark${i})"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2.35" stroke-linecap="round"/></svg>`;
}
function metricCards(delivering) {
  let done = S.orders.filter((o) => o.status === 'done'),
    live = S.riders.filter((r) => r.online).length,
    fee = done.reduce((a, o) => a + o.fee, 0),
    count = S.orders.length;
  // 以示例历史初始化曲线，此后每次数据变化记录新的采样点。
  let stats = [
    [
      'Package',
      '订单总量',
      count,
      '',
      'orders',
      '#32e4c0',
      [123, 144, 133, 170, 156, 219, 224, 188, 227, 243, 233, count],
    ],
    ['Bike', '配送中', delivering, '', 'orders', '#63a7ff', [3, 4, 2, 3, 5, 4, 6, 3, 4, 6, 5, delivering]],
    [
      'UsersRound',
      '在线骑手',
      live,
      '/ ' + S.riders.length,
      'riders',
      '#b295ff',
      [3, 5, 4, 5, 6, 4, 5, 6, 5, 7, 6, live],
    ],
    [
      'Wallet',
      '配送收入',
      '<em>¥</em>' + fee.toLocaleString('en-US', { maximumFractionDigits: 2 }),
      '',
      'analytics',
      '#ffb75a',
      [450, 647, 509, 717, 842, 748, 943, 1082, 952, 1010, 1147, fee],
    ],
  ];
  if (isLight()) stats.forEach((s, i) => (s[5] = ['#2776ed', '#079f8a', '#8059e3', '#ea8c22'][i]));
  if (!S.samples) S.samples = stats.map((s) => s[6]);
  let next = [count, delivering, live, fee];
  if (next.some((n, i) => n !== S.samples[i].at(-1)))
    next.forEach((n, i) => {
      S.samples[i].push(n);
      S.samples[i].shift();
    });
  return stats
    .map(
      ([ic, title, val, unit, page, color], i) =>
        `<button class="stat" style="--tone:${color}" onclick="navigate('${page}')" title="模拟数据 · 点击查看详情"><span class="stat-label"><i>${icon(ic, 17)}</i>${title}</span><div class="stat-val">${val}<small>${unit}</small></div>${spark(S.samples[i], color, i)}</button>`
    )
    .join('');
}
function updateLive() {
  let by = (s) => S.orders.filter((o) => o.status === s),
    pending = by('pending'),
    bag = by('delivering');
  $('#waiting').textContent = pending.length || '';
  $('#unread').hidden = !S.unread;
  $('#live').innerHTML =
    `<span class="dot"></span>${S.paused ? '模拟已暂停' : S.sim ? '午高峰运行中' : '模拟运行中'}`;
  if (page === 'home') {
    $('#metrics').innerHTML = metricCards(bag.length);
    $('#tabs').innerHTML = ['delivering', 'pending', 'done']
      .map(
        (k) =>
          `<button class="${tab === k ? 'chosen' : ''}" onclick="changeTab('${k}')">${labels[k]}${k !== 'done' ? '<span>' + by(k).length + '</span>' : ''}</button>`
      )
      .join('');
    let items = by(tab);
    if (tab === 'done') items.sort((a, b) => b.finishedAt - a.finishedAt);
    let stream = $('#stream'),
      scroll = stream.scrollTop;
    stream.innerHTML =
      (tab === 'pending' && pending.length ? btn('batch()', '一键智能派单', 'Sparkles', 'btn batch') : '') +
      (items
        .slice(0, 40)
        .map((o) => {
          let r = rider(o.rider),
            color = r ? riderTone(r) : isLight() ? '#ce7a16' : '#ffbc58';
          return `<button class="job" data-job="${o.id}" onclick="openOrder('${o.id}')" onmouseenter="focusTrack(${o.rider || 0})" onmouseleave="focusTrack(0)" style="--tone:${color}">
   <span class="jhead"><i>${icon(['Utensils', 'Package', 'Files', 'ShoppingBag'][types.indexOf(o.type)], 16)}</i><strong>${o.type}</strong>${o.priority ? '<b>加急</b>' : ''}<small>#${o.id}</small></span>
   <span class="journey"><span>${esc(locationName(o.from))}</span>${icon('ArrowRight', 15)}<span>${esc(locationName(o.to))}</span></span>
   <span class="jfoot">${r ? icon('Bike', 15) + ' ' + esc(r.name) : icon('Clock3', 14) + ' 等待分配'}<span class="spacer"></span>${tab === 'delivering' ? `<span class="eta" data-eta="${o.id}"></span>` : tab === 'done' ? clock(o.finishedAt) + ' 已送达' : '智能派单 →'}</span></button>`;
        })
        .join('') || `<div class="empty">${icon('Inbox', 32)}暂无${labels[tab]}订单</div>`);
    stream.scrollTop = scroll;
  }
  if ($('#mapcard')) {
    syncMap();
    tickLabels();
  } else if (['orders', 'riders', 'users'].includes(page)) window.updateListView?.();
}
function changeTab(t) {
  tab = t;
  $('#stream').scrollTop = 0;
  updateLive();
}
function tickLabels() {
  if (!$('#mapcard')) return;
  if ($('#progress'))
    $('#progress').textContent = S.sim
      ? `已送达 ${S.sim.ids.filter((id) => findOrder(id)?.status === 'done').length} / 50`
      : '';
  if (!$('.eta')) return;
  for (let r of S.riders) {
    let jobs = queue(r),
      seconds = r.track ? (r.track.total - r.pos) / 1.9 : Infinity;
    for (let [i, o] of jobs.entries()) {
      if (i > 0) seconds += (route(jobs[i - 1].to, o.from).distance + route(o.from, o.to).distance) / 1.9;
      let t = $('[data-eta="' + o.id + '"]');
      if (t)
        t.textContent = !Number.isFinite(seconds)
          ? '等待通路'
          : '预计 ' + Math.max(1, Math.ceil(seconds / 60)) + ' 分钟';
    }
  }
}
async function boot() {
  document.documentElement.dataset.theme = local.get('theme') || 'light';
  if (location.protocol.startsWith('http')) {
    try {
      let h = await request('health');
      if (h.storage === 'sqlite') {
        server = true;
        S = await request('state');
      }
    } catch {
      if (server) {
        $('#view').textContent = '读取数据库失败，请检查本地服务后刷新。';
        return;
      }
    }
  }
  if (!server) S = local.get('data');
  if (!S) {
    S = seedData();
    initTracks();
    save();
  }
  refresh();
  if (local.get('cover')?.show || location.hash === '#cover') projectCover();
  let time = performance.now();
  function frame(now) {
    let delta = Math.min(0.5, (now - time) / 1000);
    if (delta >= 0.032) {
      time = now;
      stepSim(delta);
      if ($('#fleet') && !S.paused) moveFleet();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  setInterval(tickLabels, 2000);
  setInterval(() => {
    if (!S.paused && S.riders.some((r) => r.track)) save();
  }, 15000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) save();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if ($('.dialog')) closeModal();
      else if (clean3D) exit3D();
      else {
        document.body.classList.remove('menu-open');
        $('#mapcard')?.classList.remove('expanded');
      }
    }
  });
}
boot();
