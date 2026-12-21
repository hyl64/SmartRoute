// 对话框只在内存中编辑临时值，用户确认后提交到共享状态。
function modal(title, body, footer = '') {
  $('#overlay').innerHTML =
    `<div class="shade"><div class="dialog" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="box-title">${esc(title)}${ib('closeModal()', '关闭', 'X')}</div><div class="mbody">${body}</div>${footer ? '<div class="mfoot">' + footer + '</div>' : ''}</div></div>`;
  $('.shade').onmousedown = (e) => {
    if (e.target === $('.shade')) closeModal();
  };
  $('.dialog .ib').focus({ preventScroll: true });
  return $('.dialog');
}
function closeModal() {
  $('#overlay').innerHTML = '';
}
function confirmBox(title, body, action, label = '确定', danger = false) {
  let d = modal(
    title,
    body,
    btn('closeModal()', '取消') +
      `<button class="btn ${danger ? 'danger' : 'primary'}" id="sure">${label}</button>`
  );
  d.querySelector('#sure').onclick = () => {
    closeModal();
    action();
  };
}
function commit(msg) {
  if (msg) {
    toast(msg);
    alertLog(msg);
  }
  closeModal();
  save();
  if (page === 'home' || page === 'map') updateLive();
  else refresh();
}
const option = (value, text, cur) =>
  `<option value="${esc(value)}" ${cur === value ? 'selected' : ''}>${esc(text)}</option>`;
const stationSelect = (field, val) =>
  `<select name="${field}">${named()
    .map((n) => option(n.id, n.name, val))
    .join('')}</select>`;
function newOrder(from = 9) {
  orderForm(null, from);
}
function editOrder(id) {
  let o = findOrder(id);
  if (o?.status === 'pending') orderForm(o, o.from);
  else toast('仅待派单订单可修改');
}
function orderForm(o, from) {
  let users = S.users.filter((u) => !u.disabled || u.id === o?.user);
  if (!users.length) return toast('请先添加可用用户');
  let html = `<form class="fields" id="orderform"><label>取件地点${stationSelect('from', from)}</label><label>送达地点${stationSelect('to', o?.to ?? (from === 17 ? 19 : 17))}</label>
 <div class="distance wide"></div><label>订单类型<select name="type">${types.map((t) => option(t, t, o?.type)).join('')}</select></label>
 <label>下单用户<select name="user">${users.map((u) => option(u.id, u.name, o?.user)).join('')}</select></label>
 <label>配送费（元）<input type="number" step="0.01" name="fee" value="${o?.fee ?? 5}" min="0.01" max="9999" required></label><label>优先级<select name="priority">${option('normal', '普通', o?.priority ? 'urgent' : 'normal')}${option('urgent', '加急', o?.priority ? 'urgent' : 'normal')}</select></label>
 <label class="wide">订单备注<input name="note" placeholder="如取件码、交接位置（选填）" maxlength="80" value="${esc(o?.note)}"></label></form>`;
  modal(
    o ? '修改订单 ' + o.id : '新建订单',
    html,
    btn('closeModal()', '取消') +
      `<button form="orderform" class="btn">${o ? '保存修改' : '仅创建'}</button><button form="orderform" value="rank" class="btn primary">${icon('Sparkles', 16)}${o ? '保存并派单' : '创建并派单'}</button>`
  );
  let f = $('#orderform');
  f.onchange = () => {
    let a = +f.from.value,
      b = +f.to.value,
      path = route(a, b);
    $('.distance').innerHTML =
      icon('Route', 16) +
      (a === b
        ? '取送地点需要不同'
        : path.path.length
          ? `A* 推荐路线 · 约 ${Math.round(path.distance * 1.5)} 米，骑行约 ${Math.ceil(path.distance / 1.9 / 60)} 分钟`
          : '道路封闭，当前不可达');
  };
  f.onchange();
  f.onsubmit = (e) => {
    e.preventDefault();
    let data = Object.fromEntries(new FormData(f));
    for (let k of ['from', 'to', 'user', 'fee']) data[k] = Number(data[k]);
    data.priority = data.priority === 'urgent';
    if (data.from === data.to) return toast('请选择不同的取送地点');
    if (!o) {
      o = { id: newId(), createdAt: Date.now(), finishedAt: null, status: 'pending', rider: null };
      S.orders.unshift(o);
    }
    Object.assign(o, data);
    tab = 'pending';
    commit('已保存订单 ' + o.id);
    if (e.submitter?.value === 'rank') assignOrder(o.id);
  };
}
function journey(o) {
  return `<div class="itinerary"><span><small>取件</small>${esc(locationName(o.from))}</span>${icon('MoveRight', 26)}<span><small>送达</small>${esc(locationName(o.to))}</span></div>`;
}
function openOrder(id) {
  let o = findOrder(id);
  if (!o) return;
  let r = rider(o.rider),
    user = S.users.find((u) => u.id === o.user),
    d = route(o.from, o.to);
  let status = labels[o.status];
  if (o.status === 'delivering')
    status = !r.track ? '等待通路' : r.track.order !== o.id ? '排队中' : o.picked ? '送件中' : '前往取件';
  const kv = (k, v) => `<div class="kv"><span>${k}</span><b>${esc(v)}</b></div>`;
  modal(
    '订单详情 · ' + o.id,
    journey(o) +
      kv('类型与状态', o.type + ' · ' + status + (o.priority ? ' · 加急' : '')) +
      kv('下单时间', new Date(o.createdAt).toLocaleString('zh-CN')) +
      kv('下单用户', user?.name) +
      kv('配送员', r?.name || '未分配') +
      kv('配送费', money(o.fee)) +
      kv('当前最短路程', d.path.length ? Math.round(d.distance * 1.5) + ' 米' : '道路不通') +
      (o.finishedAt ? kv('送达时间', new Date(o.finishedAt).toLocaleString('zh-CN')) : '') +
      (o.note ? kv('备注', o.note) : ''),
    ['done', 'cancelled'].includes(o.status)
      ? btn(`deleteOrder('${id}')`, '删除订单', 'Trash2') + btn('closeModal()', '知道了', '', 'btn primary')
      : btn(`cancelOrder('${id}')`, '取消订单') +
          (o.status === 'pending'
            ? btn(`editOrder('${id}')`, '修改', 'Pencil') +
              btn(`assignOrder('${id}')`, '智能派单', 'Sparkles', 'btn primary')
            : btn(`locateOrder('${id}')`, '地图定位', 'LocateFixed', 'btn primary'))
  );
}
function locateOrder(id) {
  let r = rider(findOrder(id).rider);
  closeModal();
  if (page !== 'home') navigate('home');
  if (clean3D) exit3D();
  mode = 'normal';
  let p = position(r);
  cx = p.x;
  cy = p.y;
  zoom = 1.6;
  changeTab('delivering');
  setBox();
  focusTrack(r.id);
  setTimeout(() => focusTrack(0), 5000);
}
function assignOrder(id) {
  let o = findOrder(id);
  if (o?.status !== 'pending') return;
  let choices = rankOrder(o);
  modal(
    '智能派单 · ' + id,
    journey(o) +
      `<p class="note">按到取件点的距离、在手订单和绕行距离评分，${o.priority ? '加急单优先考虑距离。' : '分数越高越推荐。'}</p><div class="ranklist">${choices.map(({ r, score, load, distance }, i) => `<button onclick="chooseRider('${id}',${r.id})">${SmartAvatar(r.name, r.id, 34)}<span>${esc(r.name)}${!i ? '<em>推荐</em>' : ''}<small>距取件点 ${distance} m · ${load} 单在手</small></span><b>${score} 分</b>${icon('ChevronRight', 16)}</button>`).join('') || '暂无可达的在线骑手，请检查路网或骑手状态。'}</div>`,
    btn('closeModal()', '稍后分配') +
      (choices.length
        ? btn(`chooseRider('${id}',${choices[0].r.id})`, '采用首选推荐', 'Sparkles', 'btn primary')
        : '')
  );
}
function chooseRider(id, rid) {
  let o = findOrder(id),
    r = rider(rid);
  if (o?.status !== 'pending' || !r?.online) return;
  dispatch(o, r);
  tab = 'delivering';
  commit(id + ' 已分配给 ' + r.name);
}
function batch() {
  let n = autoDispatch(S.orders.filter((o) => o.status === 'pending'));
  if (n) tab = 'delivering';
  commit(n ? '已智能分配 ' + n + ' 单' : '当前暂无可用路线或在线骑手');
}
function cancelOrder(id) {
  confirmBox(
    '取消订单',
    '确定取消订单 ' + id + ' 吗？',
    () => {
      let o = findOrder(id);
      if (!o || !['pending', 'delivering'].includes(o.status)) return toast('订单状态已变化');
      let r = rider(o.rider);
      if (r?.track?.order === id) snap(r);
      o.status = 'cancelled';
      if (r && (!r.track || r.track.order === id)) plan(r);
      commit(id + ' 已取消');
    },
    '取消订单',
    true
  );
}
function deleteOrder(id) {
  let o = findOrder(id);
  if (!o || !['done', 'cancelled'].includes(o.status)) return toast('请先取消或完成订单');
  confirmBox(
    '删除订单',
    '删除后无法从订单列表恢复，统计数据也会重新计算。',
    () => {
      S.orders.splice(S.orders.indexOf(o), 1);
      commit('已删除 ' + id);
    },
    '确认删除',
    true
  );
}
function pointPanel(id) {
  let n = S.nodes[id];
  if (mode === 'points') {
    confirmBox(
      '编辑配送地点',
      `<label class="field">路口 ${id + 1} · 名称<input id="station" maxlength="12" value="${esc(n.name)}" placeholder="填写配送点名称"></label>`,
      () => {},
      '保存'
    );
    let input = $('#station');
    $('#sure').onclick = () => {
      let name = input.value.trim();
      if (!name || S.nodes.some((p) => p.id !== id && p.name === name))
        return toast('名称不得为空或与已有地点重复');
      n.name = name;
      commit('已更新配送点');
    };
    return;
  }
  let orders = S.orders.filter((o) => o.to === id || o.from === id);
  modal(
    n.name,
    `<p class="note">上海师范大学 · 奉贤校区</p><div class="kv">关联订单<b>${orders.length} 单</b></div><div class="kv">配送中<b>${orders.filter((o) => o.status === 'delivering').length} 单</b></div>`,
    btn('closeModal()', '返回') + btn('newOrder(' + id + ')', '从这里取件', 'Plus', 'btn primary')
  );
}
function peakDialog() {
  if (S.sim) {
    modal(
      '午高峰模拟中',
      `已完成 ${S.sim.ids.filter((id) => findOrder(id)?.status === 'done').length} 单，共 50 单。可在地图下方暂停或切换倍速。`,
      btn("navigate('home')", '查看调度', '', 'btn primary')
    );
    return;
  }
  modal(
    '午高峰模拟',
    `<div class="peak-data"><b>50<small>新增订单</small></b><b>${S.riders.length}<small>在线骑手</small></b><b>64×<small>初始倍速</small></b></div><p class="note">将全部骑手切换到在线状态，按优先级自动分配新增订单。现有订单继续执行，模拟结束后生成配送报告。模拟订单会保留在列表中。</p>`,
    (S.lastRun ? btn('peakReport()', '上次报告') : '') +
      btn('closeModal()', '取消') +
      btn('simulatePeak()', '开始模拟', 'Play', 'btn primary')
  );
}
function peakReport() {
  let r = S.lastRun;
  modal(
    '午高峰配送报告',
    `<div class="peak-data"><b>${r.count}/50<small>成功送达</small></b><b>${r.riders}<small>参与骑手</small></b><b>${Math.ceil(r.seconds / 60)}<small>模拟分钟</small></b></div><div class="kv">本批次配送收入<b>${money(r.amount)}</b></div>`,
    btn('closeModal()', '返回') + btn("navigate('analytics')", '数据分析', 'ChartSpline', 'btn primary')
  );
}
function alerts() {
  S.unread = false;
  $('#unread').hidden = true;
  save();
  modal(
    '消息中心',
    S.notifications
      .map((n) => `<div class="kv"><b>${esc(n.msg)}</b><span>${clock(n.time)}</span></div>`)
      .join('') || '暂无新消息。派单、封路和送达记录会显示在这里。'
  );
}
async function settings() {
  let v = $('#view');
  v.innerHTML = `<div class="setting"><h2>运行环境</h2><p>上海师范大学奉贤校区 · 本地配送模拟</p><div class="kv">调度引擎<b>C11 / WebAssembly</b></div><div class="kv">数据存储<b id="database">${server ? 'SQLite 已连接' : '浏览器本地存储'}</b></div><div class="kv">外观${btn('toggleTheme()', isLight() ? '切换至深色' : '切换至浅色', isLight() ? 'Moon' : 'Sun')}</div><div class="kv">课程大作业${btn('projectCover()', '项目封面', 'UsersRound')}</div><div class="kv">演示账号${btn('profile()', '切换身份', 'UserRound')}</div></div>
 <div class="setting"><h2>备份与恢复</h2><p>备份包括订单、配送团队、用户、当前路网和模拟进度。恢复前请先保存需要保留的状态。离线版保留最近 10 个备份。</p><div class="row">${btn('makeBackup()', '创建备份', 'DatabaseBackup', 'btn primary')}${btn('exportState()', '导出数据副本', 'Download')}${btn('resetAll()', '重置演示', 'RotateCcw')}</div><div id="backups"></div></div>
 <div class="setting"><h2>关于智途</h2><p>系统使用 A* 规划骑行路线，以 Dijkstra 校验最短路径，使用状态压缩动态规划优化多站访问顺序。派单按规则加权评分，需求预测在模拟的 14 天数据上按小时做线性回归。</p><p>建筑与道路参考<a href="https://www.shnu.edu.cn/" target="_blank" rel="noopener">上海师范大学公开校区图</a>简化绘制，模拟里程仅作算法演示。人员、订单和指标均为演示数据。此应用面向单机课堂演示，请勿填入真实个人信息。</p></div>`;
  try {
    let backups = server ? await request('backups') : local.get('snapshots') || [];
    if (page === 'settings')
      $('#backups').innerHTML =
        backups
          .map(
            (b) =>
              `<div class="kv">${new Date(b.createdAt).toLocaleString('zh-CN')}${btn(`restoreBackup(${Number(b.id)})`, '恢复', 'History')}</div>`
          )
          .join('') || '<p>尚未创建备份</p>';
  } catch {
    toast('读取备份失败');
  }
}
async function makeBackup() {
  try {
    if (server) await request('backups', 'POST', S);
    else if (
      !local.put(
        'snapshots',
        [
          { id: Date.now(), createdAt: new Date().toISOString(), data: S },
          ...(local.get('snapshots') || []),
        ].slice(0, 10)
      )
    )
      throw Error();
    toast('备份已保存');
    settings();
  } catch {
    toast('备份失败，请检查空间或本地服务');
  }
}
function exportState() {
  let a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' }));
  a.download = 'SmartRoute-' + Date.now() + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function restoreBackup(id) {
  confirmBox(
    '恢复备份',
    '确定将当前数据替换为所选备份吗？',
    async () => {
      try {
        let data = server
          ? await request('backups/' + id)
          : (local.get('snapshots') || []).find((b) => b.id === id)?.data;
        if (data?.version !== 1) throw Error();
        S = data;
        save();
        navigate('home');
        toast('已恢复备份');
      } catch {
        toast('未找到有效备份');
      }
    },
    '确认恢复'
  );
}
function resetAll() {
  confirmBox(
    '重置演示',
    '当前订单、用户及路网修改会被替换为初始示例。已创建的备份保留。',
    () => {
      S = seedData();
      initTracks();
      tab = 'delivering';
      save();
      navigate('home');
      toast('已重置演示数据');
    },
    '重置',
    true
  );
}

// 本地角色切换演示。验证码显示在当前设备，不发送短信，不承担权限隔离。
function profile() {
  const p = modal(
    '学生端 · 注册或登录',
    `<form id="auth" class="fields"><p class="wide note">体验学生下单与查单。未登记的号码会自动注册，验证码仅在本页模拟显示，请使用虚构号码。</p>
 <label class="wide">演示手机号<input type="tel" name="phone" pattern="1[0-9]{10}" maxlength="11" value="${esc(S.users.find((x) => !x.disabled)?.phone || '')}" required></label>
 <label class="wide">姓名（新用户填写）<input maxlength="10" name="nickname" placeholder="已有用户可直接登录"></label>
 <label>验证码<input name="pin" maxlength="6" inputmode="numeric" required></label><div style="align-self:end">${btn('', '获取演示码', 'MessageCircle', 'btn getpin')}</div><div class="distance wide" id="showpin"></div></form>`,
    btn('closeModal()', '返回调度台') + '<button form="auth" class="btn primary">登录学生端</button>'
  );
  const f = p.querySelector('#auth');
  let pin = '',
    phone = '';
  $('.getpin').onclick = () => {
    if (!f.phone.reportValidity()) return;
    phone = f.phone.value;
    pin = String(100000 + Math.floor(Math.random() * 900000));
    $('#showpin').textContent = '演示验证码 ' + pin + ' · 本次有效';
  };
  f.onsubmit = (e) => {
    e.preventDefault();
    if (!pin || f.pin.value !== pin || f.phone.value !== phone)
      return toast('请获取并填写正确的演示验证码');
    let u = S.users.find((x) => x.phone === phone);
    if (u?.disabled) return toast('该用户已停用');
    if (!u) {
      let name = f.nickname.value.trim();
      if (!name || /[<>]/.test(name)) return toast('请填写有效的演示姓名');
      u = { name, id: Math.max(0, ...S.users.map((t) => t.id)) + 1, phone };
      S.users.push(u);
      save();
    }
    studentView(u.id);
  };
}
function studentView(id) {
  let u = S.users.find((x) => x.id === id),
    orders = S.orders.filter((o) => o.user === id);
  modal(
    '我的配送 · ' + u.name,
    `<div class="note">学生演示账户　${esc(u.phone)}　·　共 ${orders.length} 单</div><div class="ranklist">${orders.map((o) => `<div class="kv"><div>${esc(locationName(o.from))} → ${esc(locationName(o.to))}<div class="note">${o.id} · ${esc(rider(o.rider)?.name || o.type)} · ${money(o.fee)}</div></div><b>${labels[o.status]}</b></div>`).join('') || '还没有订单，试试发布第一单。'}</div>`,
    btn('closeModal()', '退出学生端') +
      btn('studentView(' + id + ')', '刷新', 'RefreshCw') +
      btn('studentOrder(' + id + ')', '去下单', 'Plus', 'btn primary')
  );
}
function studentOrder(id) {
  orderForm(null, 9);
  let f = $('#orderform');
  f.user.value = String(id);
  f.user.closest('label').style.display = 'none';
  $('.mfoot').innerHTML =
    btn('studentView(' + id + ')', '返回') +
    '<button form="orderform" class="btn primary">提交订单</button>';
  let orig = f.onsubmit;
  f.onsubmit = (e) => {
    let count = S.orders.length;
    orig(e);
    if (S.orders.length > count) studentView(id);
  };
}

// 课程封面和模拟订单分开保存，不写入 SQLite，也不随数据副本导出。
function projectCover(edit = false) {
  const data = local.get('cover') || { group: '第 1 组', members: [] };
  const heading = `<div class="project-title"><img src="mark.svg" alt="" width="48">
    <div><b>智途 SmartRoute</b><h2>校园智能配送管理与路径优化系统</h2>
    <p>上海师范大学 · 奉贤校区 · ${esc(data.group)}</p></div></div>`;
  if (!edit) {
    const members = data.members.map(({ id, name, share }) =>
      `<tr><td>${esc(id)}</td><td>${esc(name)}</td><td>${esc(share)}%</td></tr>`
    );
    const list = members.length
      ? `<table class="project-team"><thead><tr><th>学号</th><th>姓名</th><th>工作量占比</th></tr></thead>
         <tbody>${members.join('')}</tbody><tfoot><tr><td colspan="2">共 ${members.length} 人</td><td>100%</td></tr></tfoot></table>`
      : '<p class="note">点击「填写成员」添加全组学号、姓名和工作量占比。封面仅保存在当前浏览器。</p>';
    modal('《基于 AI 的 C 程序设计基础》课程大作业', heading + list,
      btn('projectCover(true)', members.length ? '编辑封面' : '填写成员') +
      btn("navigate('home')", '进入调度台', 'ArrowRight', 'btn primary')
    ).classList.add('project-dialog');
    return;
  }
  const rows = data.members.map((m) => [m.id, m.name, m.share + '%'].join('    ')).join('\n');
  const form = `<form id="cover-form" class="field" autocomplete="off">
    <label for="project-group">班级与组别</label><input id="project-group" maxlength="50" required value="${esc(data.group)}">
    <label for="project-members">每行一人，依次填写学号、姓名、工作量占比，合计应为 100%。</label>
    <textarea id="project-members" rows="9" required placeholder="可直接粘贴表格的三列数据，或用空格分隔。例：&#10;0001    示例甲    50%&#10;0002    示例乙    50%">${esc(rows)}</textarea>
    <label><input type="checkbox" id="project-auto" ${data.show ? 'checked' : ''}> 下次打开网页时展示封面</label>
    <small>仅保存在当前浏览器。请在自己的设备上填写，使用公用电脑时请及时清除。</small>
    <strong role="alert" id="cover-error"></strong>
  </form>`;
  const clear = data.members.length ? btn('removeCover()', '清除名单') : '';
  modal('编辑项目封面', form, clear + btn('projectCover()', '取消') +
    '<button class="btn primary" form="cover-form">保存并预览</button>').classList.add('project-dialog');
  $('#cover-form').onsubmit = (event) => {
    event.preventDefault();
    const error = (message) => { $('#cover-error').textContent = message; };
    const group = $('#project-group').value.trim();
    if (!group) return error('请填写班级或组别。');
    const members = [];
    let total = 0;
    for (let line of $('#project-members').value.split('\n')) {
      if (!line.trim()) continue;
      const match = line.trim().match(/^(\S+)\s+(.+?)\s+(\d{1,3}(?:\.\d{1,2})?)\s*[%％]?$/);
      if (!match) return error(`请核对第 ${members.length + 1} 位成员的三项信息，占比最多保留两位小数。`);
      const [, id, name, value] = match;
      if (members.some((m) => m.id === id)) return error('学号重复，请核对名单。');
      total += Math.round(Number(value) * 100);
      members.push({ id, name, share: Number(value) });
    }
    if (total !== 10000) return error(`当前合计 ${total / 100}%，请调整至 100%。`);
    if (!local.put('cover', { group, members, show: $('#project-auto').checked }))
      return error('浏览器未能保存，请检查本地存储权限。');
    projectCover();
  };
}
function removeCover() {
  confirmBox('清除名单', '清除本浏览器保存的封面和成员信息？', () => {
    if (local.put('cover', null)) projectCover();
    else toast('清除未完成，请检查本地存储权限');
  }, '确认清除', true);
}

