// 地图与仿真数据相互独立。鼠标滚轮或按钮缩放，拖动平移。
let background = '',
  clean3D,
  mode = 'normal',
  zoom = 1,
  cx = 550,
  cy = 399,
  obs,
  dragged = false;
const coords = (id) => S.nodes[id].x + ',' + S.nodes[id].y;
function riderTone(r){
  const colors=['#00a18b','#7946d9','#ed8515','#1469ea','#e44966','#499b35','#4653c7','#bf4694','#a19d19','#0787bb'];
  return isLight()?colors[(r.id-1)%colors.length]:r.color;
}
function clearMap() {
  if (clean3D) clean3D();
  clean3D = null;
  obs?.disconnect();
  mode = 'normal';
}
function initMap() {
  let card = $('#mapcard');
  cx = 550;
  cy = 399;
  zoom = 1;
  if (!background)
    background =
      'data:image/svg+xml;charset=utf-8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-300 -240 1700 1280" width="3400" height="2560">${campusArt()}</svg>`
      );
  card.innerHTML = `<div class="box-title"><span class="map-title">${icon('MapPin', 19)}上海师范大学<span> · 奉贤校区</span></span><span class="spacer"></span><div id="mapbuttons"></div>${ib('expandMap()', '切换全屏地图', 'Maximize')}</div>
 <div class="map-wrap"><svg id="city" viewBox="0 0 1100 800" xmlns="http://www.w3.org/2000/svg"><image x="-300" y="-240" width="1700" height="1280" href="${background}"/><g id="roads"></g><g id="routes"></g><g id="heat"></g><g id="places"></g><g id="fleet"></g><g id="edit"></g></svg>
 <div id="maptools"></div><div class="magnify">${ib('changeZoom(1.23)', '放大', 'Plus')}${ib('changeZoom(.81)', '缩小', 'Minus')}${ib('resetView()', '回到全校视图', 'LocateFixed')}</div><div id="legend"></div><div id="hint"></div></div><div id="timeline"></div>`;
  let svg = $('#city');
  obs = new ResizeObserver(setBox);
  obs.observe(svg);
  let drag = null;
  svg.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      changeZoom(e.deltaY > 0 ? 0.9 : 1.11);
    },
    { passive: false }
  );
  svg.onpointerdown = (e) => {
    dragged = false;
    drag = { x: e.clientX, y: e.clientY, cx, cy };
  };
  svg.onpointermove = (e) => {
    if (!drag) return;
    let dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 4) {
      dragged = true;
      svg.setPointerCapture(e.pointerId);
      cx = drag.cx - dx / svg.getScreenCTM().a;
      cy = drag.cy - dy / svg.getScreenCTM().d;
      setBox();
    }
  };
  svg.onpointerup = svg.onpointercancel = () => {
    drag = null;
  };
  svg.onclick = (e) => {
    if (dragged) return;
    let k = e.target.closest('[data-node],[data-rider],[data-edge]')?.dataset;
    if (!k) return;
    if (k.rider) onRider(+k.rider);
    else if (k.edge) toggleRoad(+k.edge);
    else pointPanel(+k.node);
  };
}
function expandMap() {
  $('#mapcard').classList.toggle('expanded');
  setBox();
}
function setBox() {
  let svg = $('#city');
  if (!svg || !svg.clientHeight) return;
  let ratio = svg.clientWidth / svg.clientHeight,
    w =
      (ratio < 1.05 && page === 'home' && !$('#mapcard').classList.contains('expanded')
        ? 910
        : Math.max(1020, 740 * ratio)) / zoom,
    h = w / ratio;
  cx = Math.max(0, Math.min(1100, cx));
  cy = Math.max(0, Math.min(800, cy));
  svg.setAttribute('viewBox', `${cx - w / 2} ${cy - h / 2} ${w} ${h}`);
}
function changeZoom(k) {
  zoom = Math.max(0.85, Math.min(2.7, zoom * k));
  setBox();
}
function resetView() {
  cx = 550;
  cy = 399;
  zoom = 1;
  setBox();
}
function changeMap(m) {
  mode = mode === m ? 'normal' : m;
  syncMap();
}
function syncMap() {
  if (clean3D) {
    renderTime();
    return;
  }
  let edit = mode === 'road',
    dense = mode === 'heat',
    dots = mode === 'points';
  $('#mapbuttons').innerHTML =
    `<button class="${mode === 'normal' ? 'on' : ''}" onclick="changeMap('normal')">实况</button><button class="${dense ? 'on' : ''}" onclick="changeMap('heat')">热力</button><button onclick="enter3D()">${icon('Box', 15)}3D</button>`;
  $('#maptools').innerHTML =
    btn(
      "changeMap('road')",
      edit ? '退出封路' : '模拟封路',
      'Construction',
      'floatbtn ' + (edit ? 'on' : '')
    ) +
    (page === 'map'
      ? btn(
          "changeMap('points')",
          dots ? '完成编辑' : '编辑地点',
          'MapPinned',
          'floatbtn ' + (dots ? 'on' : '')
        )
      : '');
  $('#hint').innerHTML = edit
    ? '点击路段封闭或恢复通行' +
      (S.edges.some((e) => e.closed) ? btn('restoreRoads()', '全部恢复', '', 'link') : '')
    : dots
      ? '点击任意路口，新增或修改配送点'
      : '';
  $('#legend').innerHTML = dense
    ? '<span>订单少</span><i class="heatkey"></i>订单多'
    : '<i class="sample"></i>配送路线<i class="idle"></i>空闲骑手' +
      (S.edges.some((e) => e.closed) ? '<i class="cut"></i>已封闭' : '');
  let paths = S.edges.map(({ a, b }) => 'M' + coords(a) + 'L' + coords(b));
  $('#roads').innerHTML = (isLight()? [['#c6d4df',21],['#f6faff',18],['#ffffff',14],['#cdd7e2',1.5]] : [
    ['#142030', 21],
    ['#42556c', 17],
    ['#303f56', 14],
    ['#64758a', 1.2],
  ])
    .map(
      ([c, w], i) =>
        `<path d="${paths.join('')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${i === 3 ? 'stroke-dasharray="7 7"' : ''}/>`
    )
    .join('');
  $('#edit').innerHTML = S.edges
    .map(
      (e, i) =>
        `${e.closed ? `<path d="${paths[i]}" stroke="#ff675d" stroke-width="8" stroke-dasharray="12 6"/>` : ''}${edit ? `<path class="roadedit" data-edge="${i}" d="${paths[i]}" stroke="transparent" stroke-width="21"/>` : ''}`
    )
    .join('');
  $('#places').innerHTML = S.nodes
    .map((n) => {
      let offset = {
        3: [0, 37],
        7: [-9, -31],
        9: [-15, -33],
        11: [-8, -31],
        14: [-20, -30],
        15: [0, 47],
        17: [-45, -30],
        19: [-15, -32],
        22: [-30, 9],
        24: [26, 34],
        25: [6, -39],
        29: [27, 36],
        30: [-23, 33],
        1: [15, -27],
        32: [0, 38],
        33: [20, 36],
        57: [-4, -33],
        58: [20, -28],
      }[n.id] || [0, -25];
      if (
        !dots &&
        (!n.name || ([6, 26, 71, 75, 30, 60].includes(n.id) && S.nodes.length > 64 && page !== 'map'))
      )
        return '';
      return `<g transform="translate(${n.x} ${n.y})" data-node="${n.id}" class="poi">${dots ? '<circle r="10" fill="#27ddc2" stroke="#e9fffe" stroke-width="2"/>' : ''}<text x="${offset[0]}" y="${offset[1]}" text-anchor="middle">${esc(n.name)}</text></g>`;
    })
    .join('');
  $('#heat').innerHTML = dense
    ? `<defs><radialGradient id="hot"><stop stop-color="#ff503e"/><stop offset=".35" stop-color="#ffae00" stop-opacity=".8"/><stop offset=".65" stop-color="#29e2d4" stop-opacity=".45"/><stop offset="1" stop-color="#2188ef" stop-opacity="0"/></radialGradient></defs>` +
      named()
        .map((n) => {
          let k = S.orders.filter(
            (o) => o.status !== 'cancelled' && (o.to === n.id || o.from === n.id)
          ).length;
          return k
            ? `<circle data-node="${n.id}" cx="${n.x}" cy="${n.y}" r="${32 + Math.min(100, k * 1.25)}" fill="url(#hot)" opacity="${Math.min(0.98, 0.18 + k / 90)}"/>`
            : '';
        })
        .join('')
    : '';
  let fleet = dense || dots ? [] : S.riders.filter((r) => r.online);
  $('#routes').innerHTML = fleet
    .filter((r) => r.track)
    .map((r) => {
      let points = r.track.ids.map(coords).join(' '),
        c = riderTone(r),
        start = coords(r.track.ids[0]),
        end = coords(r.track.ids.at(-1));
      return `<g class="roadtrip" data-rider="${r.id}" style="color:${c}"><g fill="none" stroke-linejoin="round" stroke-linecap="round"><polyline points="${points}" stroke="${isLight()?'#ffffff':'#001c26'}" stroke-width="10" opacity=".94"/><polyline points="${points}" stroke="currentColor" opacity=".16" stroke-width="14"/><polyline points="${points}" stroke="currentColor" stroke-width="6"/><polyline points="${points}" stroke="white" stroke-width="2.8" stroke-dasharray="4 40" class="flow"/></g><circle transform="translate(${start})" r="7" stroke="currentColor" fill="${isLight()?'#ffffff':'#152137'}" stroke-width="4"/><g transform="translate(${end})"><circle r="16" fill="currentColor" opacity=".22"/><circle r="9" fill="currentColor" stroke="#fff" stroke-width="2.7"/></g></g>`;
    })
    .join('');
  $('#fleet').innerHTML = fleet
    .map(
      (r) =>
        `<g data-rider="${r.id}" id="r${r.id}" class="courier" style="color:${r.track ? riderTone(r) : isLight()?'#0aab7b':'#3ce5ab'}"><title>${esc(r.name)} · ${r.track ? r.track.order : '空闲'}</title>${r.track ? `<circle r="32" fill="currentColor" opacity=".15"/><circle r="23" stroke="white" stroke-width="2.6" fill="currentColor"/><g transform="translate(-14 -14)" color="${isLight()?'#ffffff':'#0c1d2c'}">${icon('Bike', 28)}</g>` : '<circle r="15" fill="currentColor" opacity=".25"/><circle r="7" fill="white" stroke="currentColor" stroke-width="4"/>'}</g>`
    )
    .join('');
  moveFleet();
  renderTime();
}
function renderTime() {
  $('#timeline').innerHTML =
    `${ib('pauseSim()', S.paused ? '继续' : '暂停', S.paused ? 'Play' : 'Pause')}<button class="speed" onclick="speedUp()">${S.speed}× ${icon('ChevronsRight', 14)}</button><span id="progress"></span><span class="spacer"></span><span class="simnote">${icon('Radio', 16)} ${S.sim ? '午高峰模拟' : '校园配送模拟'}</span><b id="now">${new Date().toTimeString().slice(0, 8)}</b>`;
}
function moveFleet() {
  for (let r of S.riders) {
    let el = $('#r' + r.id);
    if (el) {
      let p = position(r);
      el.setAttribute('transform', `translate(${p.x},${p.y})`);
    }
  }
}
function focusTrack(id) {
  let rr = rider(id);
  document
    .querySelectorAll('[data-rider]')
    .forEach((el) => (el.style.opacity = !rr?.track || +el.dataset.rider === id ? 1 : 0.2));
}
function pauseSim() {
  S.paused = !S.paused;
  save();
  updateLive();
}
function speedUp() {
  let speeds = [1, 4, 16, 32, 64, 128];
  S.speed = speeds[(speeds.indexOf(S.speed) + 1) % speeds.length];
  save();
  renderTime();
  tickLabels();
}
setInterval(() => {
  if ($('#now')) $('#now').textContent = new Date().toTimeString().slice(0, 8);
}, 1000);
function onRider(id) {
  let r = rider(id);
  if (r.track) openOrder(r.track.order);
  else toast(r.name + ' · ' + (queue(r).length ? '道路受阻' : '空闲，可接单'));
}
function reroute() {
  let count = 0,
    blocked = 0;
  for (let r of S.riders) {
    let o = queue(r)[0];
    if (!o) continue;
    if (!r.track) {
      plan(r);
      if (r.track) count++;
      else blocked++;
      continue;
    }
    let p = position(r),
      old = r.track,
      rest = old.ids.slice(p.at),
      [a, b] = rest;
    let closed = S.edges.some((e) => e.closed && ((e.a === a && e.b === b) || (e.a === b && e.b === a)));
    // 当前路段仍可通行时，先沿原路走到下一个路口。只修改剩余路线，避免未受影响的骑手跳动。
    let previous = r.pos,
      node = r.node,
      picked = o.picked;
    let carry = !closed && p.u > 0;
    r.node = carry ? b : a;
    plan(r);
    if (!r.track) {
      blocked++;
      o.picked = picked;
      r.node = a;
      continue;
    }
    if (carry) {
      let d = Math.hypot(S.nodes[a].x - S.nodes[b].x, S.nodes[a].y - S.nodes[b].y);
      r.node = a;
      r.track.ids.unshift(a);
      r.track.total += d;
      r.pos = p.u * d;
      if (!picked) r.track.pick++;
      o.picked = picked;
    }
    if (rest.join() === r.track.ids.join()) {
      r.track = old;
      r.pos = previous;
      r.node = node;
      o.picked = picked;
    } else count++;
  }
  let msg = `路网已更新 · ${count} 名骑手调整路线` + (blocked ? ` · ${blocked} 名等待通路` : '');
  toast(msg);
  alertLog(msg);
  save();
  updateLive();
}
function toggleRoad(i) {
  S.edges[i].closed = !S.edges[i].closed;
  reroute();
}
function restoreRoads() {
  S.edges.forEach((e) => (e.closed = false));
  reroute();
}
function enter3D() {
  if (clean3D) return;
  mode = 'normal';
  let host = document.createElement('div');
  host.id = 'three';
  $('.map-wrap').append(host);
  try {
    clean3D =
      startCampus3D(host, { state: S, position, onRider, onNode: pointPanel, esc, toast, exit: exit3D }) ||
      (() => {});
    $('#mapbuttons').innerHTML = btn('exit3D()', '返回 2D', 'Map', 'on');
  } catch (e) {
    console.warn(e);
    host.remove();
    toast('此浏览器未启用 WebGL，请打开硬件加速后使用 3D');
  }
}
function exit3D() {
  if (clean3D) clean3D();
  clean3D = null;
  $('#three')?.remove();
  syncMap();
}
