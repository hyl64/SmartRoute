/* 智途 · 订单、配送员和用户共享查询、分页与导出逻辑。 */
(() => {
  'use strict';
  const statuses = { pending: '待派单', delivering: '配送中', done: '已完成', cancelled: '已取消' };
  const palette = ['#37cfb7', '#8d9fff', '#fc9e6b', '#cb8ffa', '#54c1f7', '#f88aab', '#ddbb4d'];
  const types = ['餐饮外卖', '快递代取', '文件代送', '其他'];
  const views = {};
  const pad = (n) => String(n).padStart(2, '0');
  const date = (t, full = false) => {
    if (!t) return '—';
    const d = new Date(t);
    return (
      (full ? d.getFullYear() + '-' : '') +
      pad(d.getMonth() + 1) +
      '-' +
      pad(d.getDate()) +
      ' ' +
      pad(d.getHours()) +
      ':' +
      pad(d.getMinutes())
    );
  };
  const safe = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
  const avatar = (name, id, size = 32) => {
    const tone = palette[(Number(id) || 0) % palette.length] || palette[0];
    return `<span aria-hidden="true" class="sl-avatar" style="--tone:${tone};--sz:${Number(size)}px">${safe([...String(name || '?')][0])}</span>`;
  };
  window.SmartAvatar = avatar;
  // UTF-8 BOM 方便电子表格识别中文，避免将备注等文本解析为公式。
  function download(name, rows) {
    const cell = (v) => {
      const s = String(v ?? '');
      return '"' + (/^\s*[=+@-]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"';
    };
    const url = URL.createObjectURL(
      new Blob(['\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], {
        type: 'text/csv;charset=utf-8',
      })
    );
    const link = Object.assign(document.createElement('a'), { href: url, download: name + '.csv' });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }
  window.renderLists = function (page, host, api) {
    const { state: s, icon: I, toast, money } = api;
    api.avatar = avatar;
    const orders = page === 'orders',
      riders = page === 'riders';
    const kind = orders ? '订单' : riders ? '配送员' : '用户';
    const tabs = orders
      ? { all: '全部', ...statuses }
      : riders
        ? { all: '全部', online: '在线', busy: '配送中', idle: '空闲', offline: '离线' }
        : { all: '全部', on: '已启用', off: '已停用' };
    const sortOptions = orders
      ? { date: '最新下单', old: '最早下单', price: '配送费最高', priority: '加急优先' }
      : riders
        ? { id: '按编号', active: '在送单量', count: '完成量最高', income: '收入最高' }
        : { id: '按编号', date: '最近下单', count: '订单最多', income: '消费最高' };
    const defaults = { q: '', tab: 'all', type: '', sort: orders ? 'date' : 'id', priority: false, p: 1 };
    const v = (views[page] ??= { ...defaults, size: 10 });
    const node = (id) => s.nodes.find((n) => n.id === id)?.name || '路口 ' + (id + 1);
    // 使用与地图相同的沿路进度，显示离配送员最近的道路节点。
    const locationOf = (x) => {
      if (!x.track || typeof position !== 'function') return node(x.node);
      const point = position(x);
      return node(x.track.ids[point.at + (point.u > 0.5 ? 1 : 0)] ?? x.node);
    };
    const rider = (id) => s.riders.find((x) => x.id === id);
    const user = (id) => s.users.find((x) => x.id === id);
    const code = (id) => (riders ? 'R' : 'U') + String(id).padStart(3, '0');
    const related = (x) =>
      s.orders
        .filter((o) => (riders ? o.rider : o.user) === x.id)
        .sort((a, b) => b.createdAt - a.createdAt);
    const active = (x) => related(x).some((o) => o.status === 'delivering');
    function summarize(x) {
      const history = related(x),
        completed = history.filter((o) => o.status === 'done');
      return {
        history,
        active: history.filter((o) => o.status === 'delivering').length,
        count: riders ? completed.length : history.length,
        income: completed.reduce((a, o) => a + Number(o.fee), 0),
        date: history[0]?.createdAt || 0,
      };
    }
    const badge = (status) =>
      `<span class="sl-badge sl-${safe(status)}"><i></i>${statuses[status] || '—'}</span>`;
    function dropdown(field, options, value, label, icon = '') {
      return `<label class="sl-select">${icon ? I(icon, 15) : ''}<select aria-label="${label}" data-filter="${field}">${Object.entries(
        options
      )
        .map(
          ([k, n]) =>
            `<option value="${safe(k)}"${String(value) === k ? ' selected' : ''}>${safe(n)}</option>`
        )
        .join('')}</select>${I('ChevronDown', 14)}</label>`;
    }
    const btn = (cmd, txt, icon = '', style = '') =>
      `<button type="button" class="sl-btn ${style}" data-cmd="${cmd}">${icon ? I(icon, 16) : ''}${txt}</button>`;
    const previous = host.querySelector('.sl-' + page + ' .sl-search input');
    const caret =
      previous && document.activeElement === previous
        ? [previous.selectionStart, previous.selectionEnd]
        : null;
    const searchHint = orders ? '搜索订单号、姓名或地点' : '姓名、编号或手机号';
    const typesMap = { '': '全部类型', ...Object.fromEntries(types.map((t) => [t, t])) };
    host.innerHTML = `<section class="sl-view sl-${page}">
      <div class="sl-head"><nav class="sl-tabs" aria-label="状态筛选"></nav><div class="sl-actions">
        ${btn('export', '导出 CSV', 'Download')}${btn('add', orders ? '新建订单' : '添加' + kind, 'Plus', 'sl-primary')}
      </div></div>
      <div class="sl-tools">
        <label class="sl-search">${I('Search', 17)}<input aria-label="${searchHint}" type="search" autocomplete="off" placeholder="${searchHint}" value="${safe(v.q)}"></label>
        ${orders ? dropdown('type', typesMap, v.type, '订单类型') + btn('priority', '只看加急', 'Zap', 'sl-urgent') : ''}
        <button class="sl-reset" data-cmd="reset">重置筛选</button>
        <div class="sl-sort">${dropdown('sort', sortOptions, v.sort, '排序', 'ArrowUpDown')}</div>
      </div>
      <div class="sl-results"></div><div class="sl-footer"></div>
      <div class="sl-menu" hidden></div>
    </section>`;
    const root = host.querySelector('.sl-view');
    const $ = (sel) => root.querySelector(sel);
    const menu = $('.sl-menu');
    let rows = [],
      stats;
    function category(x, k) {
      if (k === 'all') return true;
      if (orders) return x.status === k;
      if (!riders) return k === 'off' ? x.disabled : !x.disabled;
      if (k === 'offline') return !x.online;
      if (k === 'online') return x.online;
      return x.online && (k === 'busy' ? stats.get(x.id).active > 0 : !stats.get(x.id).active);
    }
    function filter() {
      const key = v.q.toLowerCase().trim();
      stats = new Map();
      if (!orders) s[page].forEach((x) => stats.set(x.id, summarize(x)));
      const records = s[page].filter((x) => {
        if (orders && ((v.type && x.type !== v.type) || (v.priority && !x.priority))) return false;
        if (!key) return true;
        const values = orders
          ? [x.id, x.note, node(x.from), node(x.to), user(x.user)?.name, rider(x.rider)?.name]
          : [x.name, x.phone, code(x.id)];
        return values.join(' ').toLowerCase().includes(key);
      });
      $('.sl-tabs').innerHTML = Object.entries(tabs)
        .map(
          ([k, t]) =>
            `<button data-tab="${k}" aria-pressed="${v.tab === k}">${t}<span>${records.filter((x) => category(x, k)).length}</span></button>`
        )
        .join('');
      $('.sl-reset').hidden = !(v.q || v.type || v.priority || v.tab !== 'all' || v.sort !== defaults.sort);
      if (orders) $('.sl-urgent').setAttribute('aria-pressed', String(v.priority));
      rows = records
        .filter((x) => category(x, v.tab))
        .sort((a, b) => {
          if (!orders)
            return (v.sort === 'id' ? 0 : stats.get(b.id)[v.sort] - stats.get(a.id)[v.sort]) || a.id - b.id;
          if (v.sort === 'old') return a.createdAt - b.createdAt;
          return (
            (v.sort === 'price'
              ? b.fee - a.fee
              : v.sort === 'priority'
                ? Number(!!b.priority) - Number(!!a.priority)
                : 0) || b.createdAt - a.createdAt
          );
        });
    }
    const address = (x) =>
      `<div class="sl-address"><span title="${safe(node(x.from))}">${safe(node(x.from))}</span><span title="${safe(node(x.to))}">${safe(node(x.to))}</span></div>`;
    const at = (name, body, cls = '') => `<td data-label="${name}" class="${cls}">${body}</td>`;
    const textLink = (cmd, label) =>
      `<button class="sl-text" type="button" data-cmd="${cmd}">${label}</button>`;
    function row(x) {
      const summary = stats.get(x.id),
        person = rider(x.rider),
        available = riders ? x.online : !x.disabled;
      const primary = orders && x.status === 'pending';
      const status = riders
        ? x.online
          ? summary.active
            ? '配送中'
            : '空闲'
          : '离线'
        : available
          ? '已启用'
          : '已停用';
      const action = at(
        '操作',
        `<div class="sl-row-actions">${textLink(primary ? 'assign' : 'detail', primary ? '派单' : '详情')}<button class="sl-more" data-cmd="more" aria-expanded="false" aria-label="更多操作">${I('Ellipsis', 18)}</button></div>`,
        'sl-end'
      );
      const title = orders
        ? `<div class="sl-code">${textLink('detail', safe(x.id))}${x.priority ? `<span class="sl-flash" title="加急订单" aria-label="加急">${I('Zap', 13)}</span>` : ''}</div><small>${date(x.createdAt)}</small>`
        : `<div class="sl-person">${avatar(x.name, x.id, 35)}<div>${textLink('detail', safe(x.name))}<small>${code(x.id)}</small></div></div>`;
      const toggle = orders
        ? ''
        : `<button data-cmd="toggle" role="switch" aria-checked="${!!available}" aria-label="${safe(x.name)}${riders ? '接单' : '启用'}" class="sl-toggle"><i></i>${status}</button>`;
      let cells = at(kind, title, 'sl-lead');
      if (orders) {
        cells +=
          at('服务类型', safe(x.type), 'sl-type') +
          at('取送地点', address(x), 'sl-route') +
          at('下单人', safe(user(x.user)?.name || '—'), 'sl-client') +
          at(
            '配送员',
            person
              ? `<div class="sl-person">${avatar(person.name, person.id, 25)}${safe(person.name)}</div>`
              : '<span class="sl-faint">—</span>'
          ) +
          at('配送费', safe(money(x.fee)), 'sl-number') +
          at('状态', badge(x.status), 'sl-state');
      } else {
        cells += at('手机号码', safe(x.phone || '—'), 'sl-tel');
        if (riders)
          cells +=
            at('所在位置', `<span class="sl-location">${I('MapPin', 14)}${safe(locationOf(x))}</span>`) +
            at('在送', summary.active, 'sl-number');
        cells += at(riders ? '已完成' : '下单量', summary.count, 'sl-number');
        if (!riders) cells += at('最近下单', date(summary.date), 'sl-date');
        cells +=
          at(riders ? '累计收入' : '累计消费', safe(money(summary.income)), 'sl-number') +
          at(riders ? '接单' : '账户状态', toggle, 'sl-state');
      }
      return `<tr data-item="${safe(x.id)}">${cells}${action}</tr>`;
    }
    function render() {
      closeMenu();
      filter();
      const n = Math.max(1, Math.ceil(rows.length / v.size));
      v.p = Math.max(1, Math.min(n, v.p));
      const start = (v.p - 1) * v.size;
      const cols = orders
        ? ['订单 / 下单时间', '服务类型', '取送地点', '下单人', '配送员', '配送费', '状态', '操作']
        : riders
          ? ['配送员', '手机号码', '所在位置', '在送', '已完成', '累计收入', '接单', '操作']
          : ['用户', '手机号码', '下单量', '最近下单', '累计消费', '账户状态', '操作'];
      $('.sl-results').innerHTML = rows.length
        ? `<table aria-label="${kind}列表"><thead><tr>${cols.map((c) => '<th>' + c + '</th>').join('')}</tr></thead><tbody>${rows
            .slice(start, start + v.size)
            .map(row)
            .join('')}</tbody></table>`
        : `<div class="sl-empty">${I('Search', 30)}没有符合条件的${kind}${s[page].length ? btn('reset', '清除筛选') : btn('add', '添加' + kind, 'Plus')}</div>`;
      const pages = Array.from({ length: n }, (_, i) => i + 1).filter(
        (p) => p === 1 || p === n || Math.abs(p - v.p) <= 1 || n <= 5
      );
      const pg = (p, t, label) =>
        `<button data-page="${p}" aria-label="${label || '第 ' + p + ' 页'}" ${p === v.p ? 'aria-current="page"' : ''} ${p < 1 || p > n ? 'disabled' : ''}>${t}</button>`;
      $('.sl-footer').innerHTML =
        `<span>共 ${rows.length} 条</span>${dropdown('size', { 10: '10 条 / 页', 20: '20 条 / 页', 50: '50 条 / 页' }, v.size, '每页条数')}
        <nav class="sl-pages" aria-label="分页">${pg(v.p - 1, I('ChevronLeft', 15), '上一页')}${pages.map((p, i) => (p > pages[i - 1] + 1 ? '…' : '') + pg(p, p)).join('')}${pg(v.p + 1, I('ChevronRight', 15), '下一页')}</nav>`;
    }
    function exportCsv() {
      filter();
      if (!rows.length) return toast('当前筛选下没有可导出的数据');
      const header = orders
        ? [
            '订单号',
            '下单时间',
            '服务类型',
            '加急',
            '取件地',
            '送达地',
            '下单人',
            '配送员',
            '配送费',
            '状态',
            '完成时间',
            '备注',
          ]
        : riders
          ? ['编号', '姓名', '手机号码', '位置', '在线', '在送', '已完成', '累计收入']
          : ['编号', '姓名', '手机号码', '启用', '累计下单', '最近下单', '累计消费'];
      const data = rows.map((x) => {
        if (orders)
          return [
            x.id,
            date(x.createdAt, true),
            x.type,
            x.priority ? '是' : '否',
            node(x.from),
            node(x.to),
            user(x.user)?.name,
            rider(x.rider)?.name,
            x.fee,
            statuses[x.status],
            date(x.finishedAt, true),
            x.note,
          ];
        const m = stats.get(x.id);
        return [
          code(x.id),
          x.name,
          x.phone,
          ...(riders
            ? [locationOf(x), x.online ? '是' : '否', m.active, m.count]
            : [x.disabled ? '否' : '是', m.count, date(m.date, true)]),
          m.income.toFixed(2),
        ];
      });
      download('智途-' + kind + '明细', [header, ...data]);
      toast('已导出 ' + rows.length + ' 条' + kind + '记录');
    }
    function dialog(title, body, actions, handlers) {
      const d = api.modal(title, body, actions);
      d.querySelectorAll('[data-cmd]').forEach((b) =>
        b.addEventListener('click', () => {
          if (b.dataset.cmd === 'back') api.closeModal();
          else handlers[b.dataset.cmd]?.();
        })
      );
      return d;
    }
    function commit(msg) {
      api.save();
      api.refresh();
      toast(msg);
    }
    const cancel = btn('back', '取消');
    function profile(x) {
      const m = summarize(x),
        label = riders ? (x.online ? '在线' : '离线') : x.disabled ? '已停用' : '已启用';
      const d = dialog(
        kind + '详情',
        `<div class="sl-profile">
        <div class="sl-person">${avatar(x.name, x.id, 48)}<div><strong>${safe(x.name)}</strong><small>${code(x.id)} · ${safe(x.phone)}</small></div><span>${label}</span></div>
        <div class="sl-stats"><div>${riders ? '所在位置' : '最近下单'}<strong>${riders ? safe(locationOf(x)) : date(m.date)}</strong></div>
          <div>${riders ? '已完成' : '累计下单'}<strong>${m.count} 单</strong></div><div>${riders ? '累计收入' : '累计消费'}<strong>${safe(money(m.income))}</strong></div></div>
        <h4>关联订单 · ${m.history.length}</h4>
        <div class="sl-history">${m.history.map((o) => `<button data-ref="${safe(o.id)}"><div>${safe(o.id)}<small>${date(o.createdAt)}</small></div>${address(o)}${badge(o.status)}${I('ChevronRight', 15)}</button>`).join('') || '暂无订单记录'}</div></div>`,
        btn('back', '关闭') + btn('edit', '编辑资料', 'Pencil', 'sl-primary'),
        {
          edit() {
            api.closeModal();
            edit(x);
          },
        }
      );
      d.querySelectorAll('[data-ref]').forEach(
        (b) =>
          (b.onclick = () => {
            api.closeModal();
            api.openOrder(b.dataset.ref);
          })
      );
    }
    function edit(x) {
      const title = (x ? '编辑' : '添加') + kind;
      const options = s.nodes
        .filter((n) => n.name)
        .map((n) => `<option value="${n.id}">${safe(n.name)}</option>`)
        .join('');
      const d = dialog(
        title,
        `<form class="sl-form">
        <label>姓名<input name="realname" value="${safe(x?.name)}" placeholder="输入姓名" required maxlength="12"></label>
        <label>手机号码<input name="phone" type="tel" value="${safe(x?.phone)}" placeholder="输入 11 位手机号码" required maxlength="16"></label>
        ${riders && !x ? `<label>初始位置<select name="node">${options}</select></label>` : ''}
        <button type="submit" hidden>保存</button><div class="sl-error" role="alert"></div>
      </form>`,
        cancel + btn('save', x ? '保存修改' : title, 'Check', 'sl-primary'),
        {
          save() {
            form.requestSubmit();
          },
        }
      );
      const form = d.querySelector('.sl-form');
      form.elements.realname.focus();
      form.onsubmit = (e) => {
        e.preventDefault();
        const name = form.elements.realname.value.trim(),
          phone = form.elements.phone.value.trim();
        const error = (msg) => (form.querySelector('.sl-error').textContent = msg);
        if (!name || /[<>]/.test(name)) return error('请输入有效姓名');
        if (phone !== x?.phone && !/^1\d{10}$/.test(phone)) return error('请填写以 1 开头的 11 位手机号码');
        if (s[page].some((t) => t !== x && t.phone === phone))
          return error('该手机号码已被其他' + kind + '使用');
        if (x) Object.assign(x, { name, phone });
        else {
          const id = s[page].reduce((n, t) => Math.max(n, t.id), 0) + 1;
          const info = riders
            ? { online: true, node: Number(form.elements.node.value), color: palette[id % palette.length] }
            : { disabled: false };
          s[page].push({ id, name, phone, ...info });
          Object.assign(v, defaults, { q: phone });
        }
        api.closeModal();
        commit(x ? '已更新' + kind + '资料' : '已添加' + kind + ' ' + name);
      };
    }
    function remove(x) {
      const blocked = () => {
        if (related(x).length) {
          toast('存在关联订单，无法删除。可改为' + (riders ? '离线' : '停用'));
          return true;
        }
      };
      if (blocked()) return;
      dialog(
        '删除' + kind,
        `确认删除${kind}「${safe(x.name)}」？删除后无法恢复。`,
        cancel + btn('remove', '确认删除', 'Trash2', 'sl-danger'),
        {
          remove() {
            api.closeModal();
            if (blocked()) return;
            const index = s[page].indexOf(x);
            if (index >= 0) s[page].splice(index, 1);
            if (v.q === x.phone) Object.assign(v, defaults);
            commit('已删除' + kind);
          },
        }
      );
    }
    function toggle(x) {
      if (riders) {
        if (x.online && active(x)) return toast('该配送员仍有配送任务，完成后可离线');
        x.online = !x.online;
      } else x.disabled = !x.disabled;
      commit(x.name + (riders ? (x.online ? ' 已上线' : ' 已离线') : x.disabled ? ' 已停用' : ' 已启用'));
    }
    let anchor, controller;
    function closeMenu() {
      controller?.abort();
      anchor?.setAttribute('aria-expanded', 'false');
      menu.hidden = true;
    }
    function showMenu(el, x) {
      if (!menu.hidden && el === anchor) return closeMenu();
      closeMenu();
      anchor = el;
      menu.dataset.item = x.id;
      const allowed = orders
        ? {
            pending: ['detail', 'edit', 'cancel'],
            delivering: ['detail', 'cancel'],
            done: ['detail', 'delete'],
            cancelled: ['detail', 'delete'],
          }[x.status]
        : ['edit', 'delete'];
      const choices = {
        detail: btn('detail', '订单详情', 'Package'),
        edit: btn('edit', orders ? '编辑订单' : '编辑资料', 'Pencil'),
        cancel: btn('cancel', '取消订单', 'X', 'sl-red'),
        delete: btn('delete', '删除' + kind, 'Trash2', 'sl-red'),
      };
      menu.innerHTML = allowed.map((k) => choices[k]).join('');
      menu.hidden = false;
      anchor.setAttribute('aria-expanded', 'true');
      const pos = el.getBoundingClientRect(),
        bounds = root.getBoundingClientRect();
      menu.style.left = pos.right - bounds.left - menu.offsetWidth - 1 + 'px';
      menu.style.top =
        (pos.bottom + menu.offsetHeight + 8 > innerHeight
          ? pos.top - menu.offsetHeight - 5
          : pos.bottom + 5) -
        bounds.top +
        'px';
      controller = new AbortController();
      const opts = { signal: controller.signal };
      document.addEventListener(
        'pointerdown',
        (e) => {
          if (!menu.contains(e.target) && !el.contains(e.target)) closeMenu();
        },
        opts
      );
      document.addEventListener(
        'keydown',
        (e) => {
          if (e.key === 'Escape') {
            closeMenu();
            el.focus();
          }
        },
        opts
      );
      window.addEventListener('resize', closeMenu, opts);
      menu.querySelector('button')?.focus({ preventScroll: true });
    }
    root.oninput = (e) => {
      if (e.target.type === 'search') {
        v.q = e.target.value;
        v.p = 1;
        render();
      }
    };
    root.onchange = (e) => {
      const field = e.target.dataset.filter;
      if (!field) return;
      v[field] = field === 'size' ? Number(e.target.value) : e.target.value;
      v.p = 1;
      render();
    };
    root.onclick = (e) => {
      const b = e.target.closest('button');
      const id = e.target.closest('[data-item]')?.dataset.item;
      if (!b && !id) return;
      if (!b && window.getSelection()?.toString()) return;
      if (b?.dataset.tab) {
        v.tab = b.dataset.tab;
        v.p = 1;
        return render();
      }
      if (b?.dataset.page) {
        v.p = Number(b.dataset.page);
        render();
        if (root.getBoundingClientRect().top < 0) root.scrollIntoView({ block: 'start' });
        return;
      }
      const cmd = b?.dataset.cmd || 'detail';
      const x = s[page].find((y) => String(y.id) === id);
      if (cmd === 'more') return showMenu(b, x);
      closeMenu();
      switch (cmd) {
        case 'reset':
          Object.assign(v, defaults);
          return window.renderLists(page, host, api);
        case 'priority':
          v.priority = !v.priority;
          v.p = 1;
          return render();
        case 'export':
          return exportCsv();
        case 'add':
          return orders ? api.newOrder() : edit();
        case 'detail':
          return orders ? api.openOrder(id) : profile(x);
        case 'edit':
          return orders ? api.editOrder(id) : edit(x);
        case 'toggle':
          return toggle(x);
        case 'delete':
          return orders ? api.deleteOrder(id) : remove(x);
        case 'assign':
          return api.assignOrder(id);
        case 'cancel':
          return api.cancelOrder(id);
      }
    };
    window.updateListView = () => {
      if (root.isConnected && menu.hidden) render();
    };
    render();
    if (caret) {
      const input = $('.sl-search input');
      input.focus({ preventScroll: true });
      input.setSelectionRange(...caret);
    }
  };
})();
