/* 智途 / 数据分析与算法实验。只读当前订单，所有路径、优化与预测经 C / WebAssembly 计算。 */
(() => {
  'use strict';
  const esc = (v) =>
    String(v ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
  const num = (n) => Number(n).toLocaleString('zh-CN', { maximumFractionDigits: 1 });
  const hour = (h) => String(h).padStart(2, '0') + ':00';
  const average = (list) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
  const distance = (d) => (Number.isFinite(d) ? num(Math.round(d * 1.5)) + ' m' : '不可达');
  const statusName = { done: '已完成', delivering: '配送中', pending: '待派单', cancelled: '已取消' };
  const statusColor = { done: 'mint', delivering: 'blue', pending: 'gold', cancelled: 'grey' };
  const title = (name, sub = '') =>
    '<div><h3>' + name + '</h3>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>';
  const button = (action, content, cls = '', attrs = '') =>
    '<button type="button" class="si-btn ' +
    cls +
    '" data-si="' +
    action +
    '" ' +
    attrs +
    '>' +
    content +
    '</button>';
  const pathTo = (s, a, b, how = 'astar') => Engine.path(s.nodes, s.edges, a, b, how);
  const place = (s, id) => s.nodes.find((n) => n.id === id)?.name || '路口 ' + (id + 1);

  // 阻止用户自定义名称被表格软件解释成公式，兼容 Excel 的 UTF-8 文件头。
  function exportOrders(s) {
    const rider = (id) => s.riders.find((r) => r.id === id)?.name || '';
    const date = (t) => (t ? new Date(t).toLocaleString('zh-CN', { hour12: false }) : '');
    const rows = [
      ['订单号', '取件点', '送达点', '订单状态', '配送员', '加急', '配送费（元）', '下单时间', '完成时间'],
      ...s.orders.map((o) => [
        o.id,
        place(s, o.from),
        place(s, o.to),
        statusName[o.status],
        rider(o.rider),
        o.priority ? '是' : '否',
        Number(o.fee).toFixed(2),
        date(o.createdAt),
        date(o.finishedAt),
      ]),
    ];
    const cell = (x) =>
      '"' +
      String(x)
        .replace(/^\s*(?=[=+@-])/, "'")
        .replace(/"/g, '""') +
      '"';
    const blob = new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], {
      type: 'text/csv;charset=utf-8',
    });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = '智途-订单明细-' + Date.now() + '.csv';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 4000);
  }

  function analytics(root, api) {
    const { state: s, icon } = api;
    const $ = (selector) => root.querySelector(selector);
    root.innerHTML =
      '<section class="si-panel si-summary"><div class="si-head">' +
      title('订单概况') +
      '<div class="si-tools"><span class="si-pulse">全部订单</span>' +
      button('download', icon('Download', 15) + '导出 CSV') +
      '</div></div><div class="si-metrics"></div></section>' +
      '<div class="si-chart-row"><section class="si-panel si-forecast"><div class="si-head">' +
      title('订单需求预测') +
      '<div class="si-switch">' +
      button('predict', '明日预测', 'is-on') +
      button('test', '模型回测') +
      '</div></div>' +
      '<div class="si-chart-key"></div><div class="si-chart" tabindex="0" role="group" aria-label="每小时单量，使用方向键逐小时查看"></div><div class="si-forecast-data"></div><p class="si-hint"></p></section>' +
      '<section class="si-panel si-shares">' +
      title('订单状态分布') +
      '<div class="si-share-content"></div></section></div>' +
      '<div class="si-pair"><section class="si-panel">' +
      title('热门送达点', '按有效订单量排序，不计已取消订单') +
      '<div class="si-places"></div></section>' +
      '<section class="si-panel">' +
      title('配送员排行', '按完单量排序，收入统计已完成订单的配送费') +
      '<div class="si-riders"></div></section></div>';
    function update() {
      const orders = s.orders,
        total = orders.length,
        valid = orders.filter((o) => o.status !== 'cancelled');
      const done = orders.filter((o) => o.status === 'done');
      const durations = done
        .filter((o) => o.finishedAt && o.finishedAt >= o.createdAt)
        .map((o) => (o.finishedAt - o.createdAt) / 60000);
      const revenue = done.reduce((a, o) => a + Number(o.fee), 0);
      const counts = Object.fromEntries(
        Object.keys(statusName).map((k) => [k, orders.filter((o) => o.status === k).length])
      );
      const rate = total ? ((done.length / total) * 100).toFixed(1) : '0';
      $('.si-metrics').innerHTML = [
        ['Package', '累计订单', num(total), '单', 'blue'],
        ['CircleCheck', '已完成', num(done.length), '单', 'mint'],
        [
          'Wallet',
          '配送收入',
          '¥' + revenue.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
          '',
          'gold',
        ],
        ['Timer', '平均送达用时', durations.length ? average(durations).toFixed(1) : '—', '分钟', 'violet'],
      ]
        .map(
          ([key, name, value, unit, color]) =>
            '<div class="si-metric"><i style="color:var(--si-' +
            color +
            ')">' +
            icon(key, 21) +
            '</i><div><small>' +
            name +
            '</small><strong>' +
            value +
            '<em>' +
            unit +
            '</em></strong></div></div>'
        )
        .join('');
      let offset = 0;
      const arcs = Object.keys(counts)
        .map((k) => {
          const pct = total ? (counts[k] / total) * 100 : 0;
          const gap = pct === 100 ? 0 : Math.min(pct * 0.25, 0.8);
          const arc =
            '<circle cx="60" cy="60" r="50" pathLength="100" stroke="var(--si-' +
            statusColor[k] +
            ')" stroke-dasharray="' +
            (pct - gap) +
            ' 100" stroke-dashoffset="-' +
            offset +
            '"><title>' +
            statusName[k] +
            ' · ' +
            counts[k] +
            ' 单</title></circle>';
          offset += pct;
          return arc;
        })
        .join('');
      $('.si-share-content').innerHTML =
        '<div class="si-ring"><svg viewBox="0 0 120 120" fill="none" stroke-width="11" transform="rotate(-90)"><circle cx="60" cy="60" r="50" stroke="var(--si-line)"/>' +
        arcs +
        '</svg><div><strong>' +
        rate +
        '<em>%</em></strong><small>完成率</small></div></div><div class="si-legend">' +
        Object.entries(counts)
          .map(
            ([k, v]) =>
              '<div><i class="si-dot" style="background:var(--si-' +
              statusColor[k] +
              ')"></i><span>' +
              statusName[k] +
              '</span><b>' +
              num(v) +
              ' 单</b><small>' +
              (total ? ((v / total) * 100).toFixed(1) : '0.0') +
              '%</small></div>'
          )
          .join('') +
        '</div>';
      const places = new Map(),
        board = new Map();
      for (const o of valid) places.set(o.to, (places.get(o.to) || 0) + 1);
      for (const o of done) {
        if (o.rider == null) continue;
        if (!board.has(o.rider)) board.set(o.rider, { count: 0, fee: 0 });
        const record = board.get(o.rider);
        record.count++;
        record.fee += Number(o.fee);
      }
      const top = [...places].sort((a, b) => b[1] - a[1]).slice(0, 5);
      $('.si-places').innerHTML =
        top
          .map(
            ([id, count], i) =>
              '<div><b class="si-rank">0' +
              (i + 1) +
              '</b><span>' +
              esc(place(s, id)) +
              '</span><i><u style="width:' +
              (100 * count) / top[0][1] +
              '%"></u></i><b>' +
              num(count) +
              ' 单</b></div>'
          )
          .join('') || '<p class="si-empty">暂无有效订单</p>';
      $('.si-riders').innerHTML =
        [...board]
          .sort((a, b) => b[1].count - a[1].count || b[1].fee - a[1].fee)
          .slice(0, 5)
          .map(
            ([id, r], i) =>
              '<div><b class="si-rank">0' +
              (i + 1) +
              '</b><span>' +
              esc(s.riders.find((x) => x.id === id)?.name || '已移除配送员') +
              '</span><small>' +
              r.count +
              ' 单</small><b>¥' +
              r.fee.toFixed(2) +
              '</b></div>'
          )
          .join('') || '<p class="si-empty">暂无完单记录</p>';
    }
    update();
    // 保留图表的指针与键盘焦点，只在订单或人员发生变动时更新实时指标。
    let previous = JSON.stringify([s.orders, s.riders.map((r) => [r.id, r.name])]);
    const timer = setInterval(() => {
      if (!root.isConnected) return clearInterval(timer);
      const data = JSON.stringify([s.orders, s.riders.map((r) => [r.id, r.name])]);
      if (previous !== data) {
        update();
        previous = data;
      }
    }, 2000);
    $('[data-si="download"]').onclick = () => exportOrders(s);
    forecastPanel(root, s.history);
  }

  // 留出最后一天进行验证，既不混入实际业务统计，也不使用验证日参与回测拟合。
  function forecastPanel(root, history) {
    const $ = (selector) => root.querySelector(selector);
    const chart = $('.si-chart');
    if (
      !Array.isArray(history) ||
      history.length < 3 ||
      !history.every((d) => Array.isArray(d) && d.length === 24)
    ) {
      chart.innerHTML = '<p class="si-empty">预测需要至少三天完整的分时历史</p>';
      $('.si-switch').remove();
      return;
    }
    const actual = history.at(-1),
      validation = Engine.forecast(history.slice(0, -1)),
      future = Engine.forecast(history);
    const mae = average(validation.map((v, i) => Math.abs(v - actual[i])));
    let testing = false,
      values = future,
      focus = 0;
    const staff = (q) => Math.ceil(q / 4);
    function setMode(test) {
      testing = test;
      values = test ? validation : future;
      const max = Math.max(...values),
        peak = values.indexOf(max);
      focus = peak;
      $('[data-si="predict"]').classList.toggle('is-on', !test);
      $('[data-si="test"]').classList.toggle('is-on', test);
      $('.si-chart-key').innerHTML =
        '<span><i></i>' +
        (test ? '回测预测' : '明日预测') +
        '</span><span><i></i>' +
        (test ? '当日实际' : '最近一天') +
        '</span><small>' +
        history.length +
        ' 天模拟样本</small>';
      $('.si-forecast-data').innerHTML = [
        ['预测高峰', hour(peak)],
        ['峰值需求', num(max) + ' 单'],
        ['建议运力', staff(max) + ' 人'],
        ['回测 MAE', mae.toFixed(1) + ' 单'],
      ]
        .map(([label, v]) => '<div><small>' + label + '</small><b>' + v + '</b></div>')
        .join('');
      $('.si-hint').textContent =
        (test
          ? '用前 ' + (history.length - 1) + ' 天预测最后一天，MAE 为 24 小时的平均绝对误差。'
          : '按小时做线性回归，留出最后一天回测。') + '按每人每小时 4 单估算运力。';
      draw();
    }
    function draw() {
      const w = chart.clientWidth,
        h = chart.clientHeight;
      if (w < 50 || h < 50) return;
      const top = 18,
        left = 34,
        right = w - 15,
        base = h - 26;
      const step = Math.max(1, Math.ceil(Math.max(...actual, ...values) / 20)) * 5;
      const x = (i) => left + (i * (right - left)) / 23,
        y = (v) => base - ((base - top) * v) / (step * 4);
      const line = (list) => list.map((v, i) => (i ? 'L' : 'M') + x(i) + ' ' + y(v)).join(' ');
      const grid = [0, 1, 2, 3, 4]
        .map(
          (i) =>
            '<path d="M' +
            left +
            ' ' +
            y(i * step) +
            ' H' +
            right +
            '" stroke="var(--si-line)" stroke-dasharray="4 4"/><text x="' +
            (left - 9) +
            '" y="' +
            (y(i * step) + 4) +
            '" text-anchor="end">' +
            i * step +
            '</text>'
        )
        .join('');
      const ticks = (w < 460 ? [0, 6, 12, 18, 23] : [0, 3, 6, 9, 12, 15, 18, 21, 23])
        .map(
          (i) =>
            '<text x="' +
            x(i) +
            '" y="' +
            (h - 5) +
            '" text-anchor="middle">' +
            String(i).padStart(2, '0') +
            '</text>'
        )
        .join('');
      const peak = values.indexOf(Math.max(...values));
      chart.innerHTML =
        '<svg viewBox="0 0 ' +
        w +
        ' ' +
        h +
        '" fill="none"><defs><linearGradient id="si-fade" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="var(--si-mint)" stop-opacity=".28"/><stop offset="100%" stop-color="var(--si-mint)" stop-opacity="0"/></linearGradient></defs>' +
        grid +
        ticks +
        '<path d="' +
        line(values) +
        ' V' +
        base +
        ' H' +
        left +
        ' Z" fill="url(#si-fade)"/><path d="' +
        line(actual) +
        '" stroke="var(--si-blue)" stroke-dasharray="5 5" stroke-width="1.7" stroke-linejoin="round"/><path d="' +
        line(values) +
        '" stroke="var(--si-mint)" stroke-width="2.5" stroke-linejoin="round"/>' +
        '<circle cx="' +
        x(peak) +
        '" cy="' +
        y(values[peak]) +
        '" r="9" fill="var(--si-mint)" opacity=".16"/><circle cx="' +
        x(peak) +
        '" cy="' +
        y(values[peak]) +
        '" r="4" stroke="var(--si-bg)" stroke-width="1.5" fill="var(--si-mint)"/><g class="si-focus"></g></svg><div hidden class="si-tip"></div>';
      const tip = $('.si-tip'),
        cross = $('.si-focus');
      function show(i) {
        focus = Math.max(0, Math.min(23, i));
        const p = x(focus),
          value = values[focus];
        cross.innerHTML =
          '<path d="M' +
          p +
          ' ' +
          top +
          ' V' +
          base +
          '" stroke="var(--si-sub)" stroke-dasharray="3 3"/><circle cx="' +
          p +
          '" cy="' +
          y(value) +
          '" r="4" fill="var(--si-mint)"/><circle cx="' +
          p +
          '" cy="' +
          y(actual[focus]) +
          '" r="3" fill="var(--si-blue)"/>';
        tip.hidden = false;
        tip.innerHTML =
          '<b>' +
          hour(focus) +
          ' – ' +
          hour(focus + 1) +
          '</b><div>预测单量<strong>' +
          num(value) +
          ' 单</strong></div><div>' +
          (testing ? '实际单量' : '最近一天') +
          '<span>' +
          num(actual[focus]) +
          ' 单</span></div><div>建议运力<span>' +
          staff(value) +
          ' 人</span></div>';
        tip.style.left =
          Math.max(0, Math.min(w - tip.offsetWidth, p > w * 0.5 ? p - tip.offsetWidth - 12 : p + 12)) +
          'px';
      }
      chart.onpointermove = chart.onpointerdown = (e) =>
        show(Math.round(((e.clientX - chart.getBoundingClientRect().left - left) * 23) / (right - left)));
      chart.onpointerleave = chart.onblur = () => {
        cross.innerHTML = '';
        tip.hidden = true;
      };
      chart.onfocus = () => show(focus);
      chart.onkeydown = (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          show(focus + (e.key === 'ArrowRight' ? 1 : -1));
        }
        if (e.key === 'Escape') chart.onblur();
      };
    }
    $('[data-si="predict"]').onclick = () => setMode(false);
    $('[data-si="test"]').onclick = () => setMode(true);
    setMode(false);
    const observer = new ResizeObserver(() => (root.isConnected ? draw() : observer.disconnect()));
    observer.observe(chart);
  }

  // 图中点位使用与调度地图相同的坐标，只做等比缩放。封闭道路仅展示，不参与求解。
  function network(s, result, start, end, multi) {
    const xs = s.nodes.map((n) => n.x),
      ys = s.nodes.map((n) => n.y);
    const minX = Math.min(...xs),
      minY = Math.min(...ys),
      dx = Math.max(...xs) - minX,
      dy = Math.max(...ys) - minY;
    const scale = Math.min(510 / Math.max(1, dx), 258 / Math.max(1, dy));
    const xy = new Map(
      s.nodes.map((n) => [n.id, [280 + (n.x - minX - dx / 2) * scale, 150 + (n.y - minY - dy / 2) * scale]])
    );
    const roads = s.edges
      .map(
        (e) =>
          '<path d="M' +
          xy.get(e.a) +
          ' L' +
          xy.get(e.b) +
          '" class="si-road' +
          (e.closed ? ' si-closed' : '') +
          '"/>'
      )
      .join('');
    const route = result.path.length > 1 ? result.path.map((i) => xy.get(i).join(',')).join(' ') : '';
    const nodes = s.nodes
      .map(
        (n) =>
          '<g transform="translate(' +
          xy.get(n.id) +
          ')" class="si-node" data-node="' +
          Number(n.id) +
          '"><title>' +
          esc(place(s, n.id)) +
          '</title><circle r="' +
          (n.name ? 5 : 3.5) +
          '"/></g>'
      )
      .join('');
    const markers = [start, ...(multi ? result.order : [end])]
      .map((id, j) => {
        const label = j === 0 ? '起' : multi ? j : '终';
        return (
          '<g transform="translate(' +
          xy.get(id) +
          ')" class="si-marker ' +
          (j ? '' : 'si-start') +
          '"><title>' +
          esc(place(s, id)) +
          '</title><circle r="12"/><text text-anchor="middle" y="4.5">' +
          label +
          '</text></g>'
        );
      })
      .join('');
    return (
      '<svg class="si-network" viewBox="0 0 560 300" fill="none">' +
      roads +
      '<g class="si-reached"></g>' +
      nodes +
      (route
        ? '<g class="si-path"><polyline pathLength="1" points="' +
          route +
          '" stroke-width="11" opacity=".2"/><polyline pathLength="1" points="' +
          route +
          '" stroke-width="4"/></g>'
        : '') +
      markers +
      '</svg>'
    );
  }

  function searchExperiment(s, start, end) {
    const systems = [() => pathTo(s, start, end, 'dijkstra'), () => pathTo(s, start, end)];
    // 对小路网批量调用再取均值，减小浏览器时钟精度对微秒级读数的影响。
    const results = systems.map((fn) => fn());
    for (let i = 0; i < 8; i++) {
      systems[0]();
      systems[1]();
    }
    for (const [index, fn] of systems.entries()) {
      const startTime = performance.now();
      for (let n = 0; n < 64; n++) fn();
      results[index].time = ((performance.now() - startTime) * 1000) / 64;
    }
    return results;
  }

  function tripExperiment(s, start, stops) {
    const best = Engine.optimize(s.nodes, s.edges, start, stops);
    function itinerary(order) {
      let node = start,
        length = 0;
      const path = [start];
      for (const id of order) {
        const leg = pathTo(s, node, id);
        if (!leg.path.length) return { order, path: [], visited: [], distance: Infinity };
        length += leg.distance;
        path.push(...leg.path.slice(1));
        node = id;
      }
      return { order, path, visited: [], distance: length };
    }
    return [
      itinerary(stops),
      Number.isFinite(best.distance)
        ? itinerary(best.order)
        : { order: [], path: [], visited: [], distance: Infinity },
    ];
  }

  function lab(root, api) {
    const { state: s, icon } = api;
    const $ = (selector) => root.querySelector(selector);
    const places = s.nodes.filter((n) => n.name);
    if (places.length < 2) {
      root.innerHTML =
        '<section class="si-panel si-empty">实验至少需要两个地点，请先在地图中添加地点。</section>';
      return;
    }
    const pickup = places.find((n) => /食堂|餐厅/.test(n.name)) || places[0];
    const drop = places
      .filter((n) => n.id !== pickup.id)
      .sort(
        (a, b) => Math.hypot(b.x - pickup.x, b.y - pickup.y) - Math.hypot(a.x - pickup.x, a.y - pickup.y)
      );
    const defaults = [pickup.id, (drop.find((n) => /宿舍|公寓|舍|苑/.test(n.name)) || drop[0]).id];
    let [start, end] = defaults;
    let multi = false,
      speed = 1,
      stops = [],
      playing = false,
      frame = 0,
      elapsed = 0,
      length = 0;
    let draw = () => {};
    const available = () => places.filter((n) => n.id !== start);
    function sample(random = false) {
      const left = available();
      stops = [];
      while (left.length && stops.length < 6) {
        const k = random ? Math.floor(Math.random() * left.length) : stops.length % 2 ? 0 : left.length - 1;
        stops.push(left.splice(k, 1)[0].id);
      }
    }
    sample();
    function options(list, selected) {
      return list
        .map(
          (n) =>
            '<option value="' +
            Number(n.id) +
            '" ' +
            (n.id === selected ? 'selected' : '') +
            '>' +
            esc(n.name) +
            '</option>'
        )
        .join('');
    }
    const select = (what, label, content, disabled = false) =>
      '<label class="si-select"><span>' +
      label +
      '</span><select aria-label="' +
      label +
      '" data-si="' +
      what +
      '" ' +
      (disabled ? 'disabled' : '') +
      '>' +
      content +
      '</select>' +
      icon('ChevronDown', 15) +
      '</label>';
    function controls() {
      const more = available().filter((n) => !stops.includes(n.id)),
        full = !more.length || stops.length >= 10;
      const from = select('start', '起点', options(places, start));
      const to = multi
        ? select(
            'add',
            '配送点',
            '<option value="">' + (full ? '已满' : '添加站点') + '</option>' + options(more),
            full
          ) + button('random', icon('Shuffle', 16) + '换一组')
        : button(
            'swap',
            icon('ArrowRightLeft', 16),
            'si-icon',
            'title="交换起终点" aria-label="交换起终点"'
          ) + select('end', '终点', options(available(), end));
      const actions =
        select(
          'speed',
          '速度',
          [0.5, 1, 2, 4]
            .map(
              (v) => '<option value="' + v + '" ' + (v === speed ? 'selected' : '') + '>' + v + '×</option>'
            )
            .join('')
        ) +
        button('go', '', 'si-primary') +
        button('reset', icon('RotateCcw', 16), 'si-icon', 'title="恢复默认参数" aria-label="恢复默认参数"');
      const chips = multi
        ? '<div class="si-stops"><span>初始顺序 · ' +
          stops.length +
          '/10</span>' +
          stops
            .map((id, i) =>
              button(
                'remove',
                '<b>' + (i + 1) + '</b>' + esc(place(s, id)) + icon('X', 13),
                '',
                'data-stop="' + id + '" title="移除站点" ' + (stops.length === 1 ? 'disabled' : '')
              )
            )
            .join('') +
          '</div>'
        : '';
      return (
        '<section class="si-panel si-settings"><div class="si-head"><div class="si-switch">' +
        button('search', icon('Route', 16) + '路径搜索', multi ? '' : 'is-on') +
        button('trip', icon('MapPin', 16) + '多点配送', multi ? 'is-on' : '') +
        '</div>' +
        '<span class="si-tag">' +
        s.nodes.length +
        ' 个节点 · ' +
        s.edges.length +
        ' 条道路 · ' +
        s.edges.filter((e) => e.closed).length +
        ' 条封闭</span></div>' +
        '<div class="si-params"><div class="si-tools">' +
        from +
        to +
        '</div><div class="si-tools">' +
        actions +
        '</div></div>' +
        chips +
        '</section>'
      );
    }
    function render() {
      cancelAnimationFrame(frame);
      playing = false;
      root.innerHTML =
        controls() + '<div class="si-pair si-comparison"></div><div class="si-panel si-conclusion"></div>';
      const results = multi ? tripExperiment(s, start, stops) : searchExperiment(s, start, end);
      const [first, second] = results;
      const possible = results.every((r) => Number.isFinite(r.distance));
      const headings = multi
        ? [
            ['按添加顺序', '依次送达'],
            ['最优顺序', '状态压缩 DP'],
          ]
        : [
            ['Dijkstra', '按累计距离搜索'],
            ['A*', '加入直线距离启发'],
          ];
      const visitedCount = Math.max(1, ...results.map((r) => r.visited.length));
      const maxDistance = Math.max(1, ...results.map((r) => r.distance));
      length = multi ? 5200 : Math.min(6500, Math.max(2200, visitedCount * 65)) + 850;
      $('.si-comparison').innerHTML = results
        .map((r, i) => {
          const [name, sub] = headings[i];
          const metric = (label, value, cls = '') =>
            '<div><small>' + label + '</small><strong class="' + cls + '">' + value + '</strong></div>';
          const stats = multi
            ? '<div class="si-tour"><strong>' +
              distance(r.distance) +
              '</strong><p>' +
              (r.order.length
                ? [start, ...r.order].map((id) => esc(place(s, id))).join(' <span>→</span> ')
                : '当前路网无法完成配送') +
              '</p></div>'
            : '<div class="si-results">' +
              metric('最短距离', distance(r.distance), 'si-dist') +
              metric('搜索节点', r.visited.length, 'si-count') +
              metric('平均耗时', r.time ? num(r.time) + ' μs' : '< 1 μs') +
              '</div>';
          return (
            '<section class="si-panel si-graph" style="--tone:var(--si-' +
            (i ? 'mint' : 'blue') +
            ')"><div class="si-head"><h3><i class="si-dot"></i>' +
            name +
            '</h3><span class="si-tag">' +
            sub +
            '</span></div>' +
            network(s, r, start, end, multi) +
            stats +
            '</section>'
          );
        })
        .join('');
      const delta = multi
        ? Math.max(0, first.distance - second.distance)
        : first.visited.length - second.visited.length;
      const ratio = (100 * delta) / Math.max(1, multi ? first.distance : first.visited.length);
      const summary = !possible
        ? '存在不可达的站点，请检查道路封闭情况。'
        : multi
          ? delta > 0.0001
            ? '调整配送顺序后，少走 <b>' +
              distance(delta) +
              '</b>，节省 <b>' +
              ratio.toFixed(1) +
              '%</b> 路程。'
            : '当前站点顺序已达到最短路程。'
          : '两种算法的最短距离均为 <b>' +
            distance(first.distance) +
            '</b>。' +
            (delta > 0
              ? 'A* 少搜索 <b>' + delta + '</b> 个节点，减少 <b>' + ratio.toFixed(1) + '%</b>。'
              : delta === 0
                ? '本次搜索节点数相同。'
                : 'A* 多搜索 ' + -delta + ' 个节点。');
      const note = multi
        ? '固定起点，按路网最短距离计算，无需返回起点。数字代表实际送达顺序，途中允许经过其他站点。'
        : '彩色节点表示已搜索，亮线表示最短路径。耗时取浏览器连续调用 64 次的平均值，包含路网传入时间。';
      $('.si-conclusion').innerHTML =
        '<i>' + icon('Sparkles', 21) + '</i><div><div>' + summary + '</div><p>' + note + '</p></div>';
      const panels = [...root.querySelectorAll('.si-graph')].map((el, i) => ({
        route: el.querySelector('.si-path'),
        points: results[i].visited.map((id) => el.querySelector('[data-node="' + id + '"]')),
        count: el.querySelector('.si-count'),
        dist: el.querySelector('.si-dist'),
        seen: -1,
      }));
      draw = (t) => {
        panels.forEach((g, i) => {
          const r = results[i],
            searchDuration = length - 850;
          let fraction = 1;
          if (!multi) {
            const count = Math.min(g.points.length, Math.floor((t / searchDuration) * visitedCount));
            if (count !== g.seen) {
              g.points.forEach((el, j) => el.classList.toggle('si-seen', j < count));
              g.count.textContent = count;
              g.dist.textContent = count === g.points.length ? distance(r.distance) : '搜索中';
              g.seen = count;
            }
            fraction = (t - (searchDuration * r.visited.length) / visitedCount) / 850;
          } else if (possible) fraction = ((t / length) * maxDistance) / Math.max(0.001, r.distance);
          if (g.route) {
            g.route.style.opacity = fraction > 0 ? '1' : '0';
            g.route.style.strokeDashoffset = 1 - Math.min(1, Math.max(0, fraction));
          }
        });
      };
      elapsed = length;
      draw(elapsed);
      updatePlay();
      $('[data-si="go"]').disabled = multi && !possible;
    }
    function updatePlay() {
      $('[data-si="go"]').innerHTML = playing
        ? icon('Pause', 15) + '暂停'
        : icon('Play', 15) + (elapsed < length ? '继续' : multi ? '演示路线' : '演示搜索');
    }
    function play() {
      playing = !playing;
      if (elapsed >= length) elapsed = 0;
      updatePlay();
      if (!playing) {
        cancelAnimationFrame(frame);
        return;
      }
      let last = performance.now();
      function step(now) {
        if (!root.isConnected) return;
        elapsed = Math.min(length, elapsed + Math.max(0, now - last) * speed);
        last = now;
        draw(elapsed);
        if (elapsed < length) frame = requestAnimationFrame(step);
        else {
          playing = false;
          updatePlay();
        }
      }
      frame = requestAnimationFrame(step);
    }
    root.onchange = (e) => {
      const { dataset, value } = e.target;
      if (dataset.si === 'speed') {
        speed = Number(value);
        return;
      }
      if (dataset.si === 'start') {
        const prev = start;
        start = Number(value);
        if (end === start) end = prev;
        stops = stops.map((id) => (id === start ? prev : id));
      } else if (dataset.si === 'end') end = Number(value);
      else if (dataset.si === 'add' && value && stops.length < 10) stops.push(Number(value));
      else return;
      render();
    };
    root.onclick = (e) => {
      const btn = e.target.closest('button[data-si]');
      if (!btn || btn.disabled) return;
      switch (btn.dataset.si) {
        case 'search':
          multi = false;
          break;
        case 'trip':
          multi = true;
          break;
        case 'go':
          play();
          return;
        case 'swap':
          [start, end] = [end, start];
          stops = stops.map((id) => (id === start ? end : id));
          break;
        case 'random':
          sample(true);
          break;
        case 'remove':
          stops = stops.filter((id) => id !== Number(btn.dataset.stop));
          break;
        case 'reset':
          [start, end] = defaults;
          speed = 1;
          sample();
          break;
        default:
          return;
      }
      render();
    };
    render();
  }

  window.renderInsights = (page, host, api) => {
    const root = document.createElement('div');
    root.className = 'sr-insights';
    host.replaceChildren(root);
    if (page === 'analytics') analytics(root, api);
    else lab(root, api);
  };
})();
