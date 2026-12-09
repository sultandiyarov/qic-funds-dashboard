(function () {
  const show = window.qShow, fmt = window.qFmt;
  const byId = (rows, id) => rows.find((r) => r.fund_id === id);
  const done = (el) => el.classList.remove('dash-skeleton');

  dash.draw('fv', (el) => {
    const d = dash.data('funds');
    if (d.status !== 'ok') { if (d.status !== 'loading') done(el); el.textContent = d.status === 'error' ? 'ошибка загрузки' : '—'; return; }
    done(el);
    const r = byId(d.data, el.dataset.fund);
    el.textContent = r ? show(r[el.dataset.col], el.dataset.fmt) : '—';
  });
  dash.draw('tv', (el) => {
    const d = dash.data('totals');
    if (d.status !== 'ok' || !d.data || !d.data[0]) { if (d.status !== 'loading') done(el); el.textContent = '—'; return; }
    done(el);
    el.textContent = show(d.data[0][el.dataset.col], el.dataset.fmt);
  });
  dash.draw('pfs', (el) => {
    const d = dash.data('pf_summary');
    if (d.status !== 'ok' || !d.data) { el.textContent = '—'; return; }
    const r = byId(d.data, el.dataset.fund);
    el.textContent = r ? (el.dataset.col === 'kz_n' ? fmt.int(r.kz_n) : fmt.m(r[el.dataset.col])) : '—';
  });

  dash.draw('cards', (el) => {
    const d = dash.data('funds');
    el.replaceChildren();
    if (d.status !== 'ok') { const p = document.createElement('p'); p.className = d.status === 'error' ? 'q-err' : 'q-cap'; p.textContent = d.status === 'error' ? 'Не удалось загрузить данные по фондам.' : 'Загрузка…'; el.append(p); return; }
    [...d.data].sort((a, b) => a.order - b.order).forEach((f) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'q-fcard'; b.id = 'card-' + f.fund_id;
      b.addEventListener('click', () => window.qGo(f.fund_id));
      const el2 = (tag, cls, txt, parent) => { const e = document.createElement(tag); e.className = cls; if (txt !== undefined) e.textContent = txt; (parent || b).append(e); return e; };
      const top = el2('div', 'fc-top');
      el2('span', 'badge', f.status, top);
      el2('div', 'nm', f.name, top);
      el2('div', 'gp', f.gp, top);
      const body = el2('div', 'fc-body');
      const pct = f.qic_commitment ? Math.min(1, f.qic_paid / f.qic_commitment) : 0;
      const ring = el2('div', 'fc-ring', undefined, body);
      const sz = 92, th = 10;
      const svg = d3.select(ring).append('svg').attr('width', sz).attr('height', sz).attr('viewBox', `0 0 ${sz} ${sz}`).attr('role', 'img').attr('aria-label', 'Оплачено ' + fmt.pct0(pct) + ' обязательства QIC');
      const grad = svg.append('defs').append('linearGradient').attr('id', 'qring').attr('x1', 0).attr('y1', 0).attr('x2', 1).attr('y2', 1);
      grad.append('stop').attr('offset', '0%').style('stop-color', '#0a8a45');
      grad.append('stop').attr('offset', '100%').style('stop-color', '#be9f55');
      const g = svg.append('g').attr('transform', `translate(${sz / 2},${sz / 2})`);
      const arc = d3.arc().innerRadius(sz / 2 - th).outerRadius(sz / 2).cornerRadius(th / 2).startAngle(0);
      g.append('path').attr('d', arc({ endAngle: 2 * Math.PI })).style('fill', 'var(--q-track)');
      if (pct > 0) g.append('path').attr('d', arc({ endAngle: Math.max(0.04, pct) * 2 * Math.PI })).style('fill', 'url(#qring)');
      g.append('text').attr('class', 'fc-pct').attr('text-anchor', 'middle').attr('dy', '0.1em').text(fmt.pct0(pct));
      g.append('text').attr('class', 'fc-pcl').attr('text-anchor', 'middle').attr('dy', '1.5em').text('оплачено');
      const stats = el2('div', 'fc-stats', undefined, body);
      const stat = (label, val) => { const s = el2('div', 'fc-stat', undefined, stats); el2('div', 'l', label, s); el2('div', 'v', val, s); };
      stat('Обязательство QIC', show(f.qic_commitment, 'm'));
      stat('Оплачено', show(f.qic_paid, 'm'));
      stat('NAV доли QIC', show(f.qic_nav, 'm'));
      const foot = el2('div', 'fc-foot');
      const chip = (label, val) => { const c = el2('span', 'chip', undefined, foot); el2('span', 'cl', label + ' ', c); el2('b', '', val, c); };
      chip('Фонд', show(f.fund_size, 'm'));
      chip('Доля', show(f.qic_share, 'pct1'));
      chip('TVPI', show(f.tvpi, 'x'));
      chip('Возвращено', show(f.qic_distributions, 'm'));
      chip('Срок до', fmt.date(f.life_end));
      chip('Позиций', show(f.n_companies, 'int'));
      el2('div', 'open', 'Открыть фонд →');
      el.append(b);
    });
  });

  dash.draw('donut', (el) => {
    const d = dash.data('funds'); el.replaceChildren();
    if (d.status !== 'ok') return;
    const rows = [...d.data].sort((a, b) => a.order - b.order);
    const cols = ['#00602c', '#0a8a45', '#5fb98a', '#be9f55'];
    const total = d3.sum(rows, (r) => r.qic_commitment);
    const W = el.clientWidth || 400, sz = Math.min(200, Math.max(150, W * 0.45));
    const wrap = document.createElement('div'); wrap.className = 'dn-wrap'; el.append(wrap);
    const svg = d3.select(wrap).append('svg').attr('width', sz).attr('height', sz).attr('role', 'img').attr('aria-label', 'Доли фондов в общем обязательстве QIC');
    const g = svg.append('g').attr('transform', `translate(${sz / 2},${sz / 2})`);
    const pie = d3.pie().sort(null).value((r) => r.qic_commitment).padAngle(0.02);
    const arc = d3.arc().innerRadius(sz / 2 - 26).outerRadius(sz / 2).cornerRadius(4);
    const tp = window.qTip(el);
    g.selectAll('path').data(pie(rows)).join('path').attr('d', arc).style('fill', (p, i) => cols[i % cols.length])
      .on('mousemove', (ev, p) => tp.show(ev, p.data.short, ['Обязательство QIC: ' + show(p.data.qic_commitment, 'm'), 'Доля в обязательствах: ' + fmt.pct0(p.data.qic_commitment / total)]))
      .on('mouseleave', () => tp.hide());
    g.append('text').attr('class', 'dn-v').attr('text-anchor', 'middle').attr('dy', '0.15em').text(fmt.m1(total));
    g.append('text').attr('class', 'dn-l').attr('text-anchor', 'middle').attr('dy', '1.7em').text('млн $ всего');
    const ul = document.createElement('ul'); ul.className = 'dn-leg'; wrap.append(ul);
    rows.forEach((r, i) => {
      const li = document.createElement('li'); const sw = document.createElement('i'); sw.style.background = cols[i % cols.length];
      const n = document.createElement('span'); n.className = 'n'; n.textContent = r.short;
      const v = document.createElement('span'); v.className = 'v'; v.textContent = show(r.qic_commitment, 'm');
      const p = document.createElement('span'); p.className = 'p'; p.textContent = fmt.pct0(r.qic_commitment / total);
      li.append(sw, n, v, p); ul.append(li);
    });
  });

  dash.draw('ftable', (tb) => {
    const d = dash.data('funds'); tb.replaceChildren();
    if (d.status !== 'ok') return;
    const cols = [['short', 'text'], ['fund_type', 'text'], ['fund_size', 'm'], ['qic_commitment', 'm'], ['qic_share', 'pct1'], ['qic_paid', 'm'], ['qic_distributions', 'm'], ['qic_nav', 'm'], ['tvpi', 'x'], ['life_end', 'date'], ['status', 'text']];
    [...d.data].sort((a, b) => a.order - b.order).forEach((f) => {
      const tr = document.createElement('tr'); tr.className = 'clk';
      tr.addEventListener('click', () => window.qGo(f.fund_id));
      cols.forEach(([c, fm]) => { const td = document.createElement('td'); td.textContent = show(f[c], fm); if (!['text', 'date'].includes(fm)) td.className = 'num'; if (c === 'short') td.className = 'nm'; tr.append(td); });
      tb.append(tr);
    });
  });

  function tip(host) {
    let t = host.querySelector('.q-tip');
    if (!t) { t = document.createElement('div'); t.className = 'q-tip'; t.hidden = true; host.append(t); }
    return {
      show(ev, title, lines) {
        t.replaceChildren(); const b = document.createElement('b'); b.textContent = title; t.append(b);
        lines.forEach((l) => { const dv = document.createElement('div'); dv.textContent = l; t.append(dv); });
        t.hidden = false; const r = host.getBoundingClientRect();
        let x = ev.clientX - r.left + 12; const y = ev.clientY - r.top + 12;
        if (x + t.offsetWidth > r.width) x = Math.max(0, ev.clientX - r.left - t.offsetWidth - 12);
        t.style.left = x + 'px'; t.style.top = y + 'px';
      },
      hide() { t.hidden = true; },
    };
  }
  window.qTip = tip;
  const parse = (s) => new Date(s + 'T00:00:00Z');

  dash.draw('timeline', (el) => {
    const d = dash.data('funds'); el.replaceChildren();
    if (d.status !== 'ok') return;
    const rows = [...d.data].sort((a, b) => a.order - b.order);
    const W = el.clientWidth || 600, rowH = 38, m = { t: 10, r: 16, b: 26, l: Math.min(150, W * 0.3) };
    const H = m.t + m.b + rows.length * rowH;
    const x = d3.scaleUtc().domain([parse('2019-01-01'), parse('2038-12-31')]).range([m.l, W - m.r]);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Срок жизни и инвестиционный период каждого фонда');
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(W < 500 ? 5 : 10).tickFormat(d3.utcFormat('%Y')));
    const tp = tip(el);
    rows.forEach((f, i) => {
      const y = m.t + i * rowH;
      svg.append('text').attr('x', m.l - 8).attr('y', y + rowH / 2 + 4).attr('text-anchor', 'end').text(f.short);
      svg.append('rect').attr('x', x(parse(f.life_start))).attr('y', y + 8).attr('width', Math.max(1, x(parse(f.life_end)) - x(parse(f.life_start)))).attr('height', rowH - 16).attr('rx', 6).style('fill', 'var(--q-c2)').style('opacity', 0.45);
      svg.append('rect').attr('x', x(parse(f.ip_start))).attr('y', y + 8).attr('width', Math.max(1, x(parse(f.ip_end)) - x(parse(f.ip_start)))).attr('height', rowH - 16).attr('rx', 6).style('fill', 'var(--q-c0)');
      svg.append('rect').attr('x', m.l).attr('y', y).attr('width', Math.max(0, W - m.l - m.r)).attr('height', rowH).style('fill', 'transparent')
        .on('mousemove', (ev) => tp.show(ev, f.short, ['Срок жизни: ' + fmt.date(f.life_start) + ' – ' + fmt.date(f.life_end) + (f.life_ext ? ' (' + f.life_ext + ')' : ''), 'Инвест. период: ' + fmt.date(f.ip_start) + ' – ' + fmt.date(f.ip_end)]))
        .on('mouseleave', () => tp.hide());
    });
    const rx = x(parse('2026-09-30'));
    svg.append('line').attr('x1', rx).attr('x2', rx).attr('y1', m.t - 4).attr('y2', H - m.b).style('stroke', 'var(--cds-chart-reference)').style('stroke-dasharray', '4 3');
  });

  dash.draw('commit', (el) => {
    const d = dash.data('funds'); el.replaceChildren();
    if (d.status !== 'ok') return;
    const rows = [...d.data].sort((a, b) => a.order - b.order);
    const keys = [['qic_commitment', 'Обязательство', 'var(--q-c1)'], ['qic_paid', 'Оплачено', 'var(--q-c0)'], ['qic_distributions', 'Возвращено', 'var(--q-c2)'], ['qic_nav', 'NAV доли', 'var(--q-c3)']];
    const W = el.clientWidth || 600, gH = 64, m = { t: 6, r: 50, b: 24, l: Math.min(150, W * 0.3) };
    const H = m.t + m.b + rows.length * gH;
    const x = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.qic_commitment)]).nice().range([m.l, W - m.r]);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Обязательство, оплата, возвраты и NAV доли QIC по каждому фонду');
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(W < 500 ? 4 : 6).tickFormat((v) => v / 1e6));
    const tp = tip(el), bh = (gH - 12) / keys.length;
    rows.forEach((f, i) => {
      const y0 = m.t + i * gH;
      svg.append('text').attr('x', m.l - 8).attr('y', y0 + gH / 2).attr('text-anchor', 'end').text(f.short);
      keys.forEach(([k, , c], j) => {
        const v = +f[k] || 0;
        svg.append('rect').attr('x', m.l).attr('y', y0 + 4 + j * bh).attr('width', Math.max(0, x(v) - m.l)).attr('height', bh - 3).attr('rx', 3).style('fill', c)
          .on('mousemove', (ev) => tp.show(ev, f.short, keys.map(([kk, ll]) => ll + ': ' + show(f[kk], 'm')))).on('mouseleave', () => tp.hide());
        svg.append('text').attr('x', x(v) + 4).attr('y', y0 + 4 + j * bh + bh / 2 + 3).text(fmt.m1(v));
      });
    });
  });
})();
