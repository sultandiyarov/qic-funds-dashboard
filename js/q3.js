
(function () {
  const show = window.qShow, fmt = window.qFmt, tip = window.qTip;
  const parse = (s) => new Date(s + 'T00:00:00Z');
  const COLS = {
    default: ['company', 'country', 'sector', 'invest_date', 'cost', 'fair_value', 'proceeds', 'moic', 'ownership', 'status', 'note'],
    qva2: ['company', 'country', 'sector', 'cost', 'fair_value', 'proceeds', 'moic', 'ownership', 'status', 'note'],
    s500: ['company', 'cost', 'fair_value', 'proceeds', 'moic', 'status', 'note'],
    avf: ['company', 'sector', 'country', 'commitment', 'cost', 'invest_date', 'status', 'note'],
  };
  const stCls = (s) => /Лидер|Рост|Выход|Подписан/.test(s) ? 'good' : /Списан|Ликвид|Обесцен/.test(s) ? 'bad' : /Отстающ|наблюд|Наблюд/.test(s) ? 'warn' : '';
  const order = (p) => -((p.fair_value || 0) + (p.proceeds || 0)) || -(p.commitment || 0) || -p.cost;

  dash.draw('pfstatus', (sel) => {
    const d = dash.data('portfolio'); const f = sel.dataset.fund;
    const sts = d.status === 'ok' ? [...new Set(d.data.filter((p) => p.fund_id === f).map((p) => p.status))].sort() : [];
    sel.replaceChildren(new Option('Все статусы', ''), ...sts.map((s) => new Option(s, s)));
    sel.value = window.qSt(f).status;
    sel.onchange = () => { window.qSt(f).status = sel.value; dash.draw('pf'); dash.draw('pfcount'); };
  });
  dash.draw('pfcount', (el) => {
    const d = dash.data('portfolio');
    if (d.status !== 'ok') { el.textContent = '—'; return; }
    const all = d.data.filter((p) => p.fund_id === el.dataset.fund).length;
    el.textContent = 'Показано ' + window.qFilter(el.dataset.fund, d.data).length + ' из ' + all;
  });
  dash.draw('pf', (tb) => {
    const d = dash.data('portfolio'); const f = tb.dataset.fund; tb.replaceChildren();
    const cols = COLS[f] || COLS.default;
    if (d.status !== 'ok') {
      if (d.status === 'error') { const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = cols.length; td.className = 'q-err'; td.textContent = 'Не удалось загрузить портфель.'; tr.append(td); tb.append(tr); }
      return;
    }
    window.qFilter(f, d.data).sort((a, b) => order(a) - order(b)).forEach((p) => {
      const tr = document.createElement('tr'); tr.dataset.key = encodeURIComponent(p.fund_id) + ',' + encodeURIComponent(p.company);
      cols.forEach((c) => {
        const td = document.createElement('td'); const v = p[c];
        if (c === 'company') { td.className = 'nm'; td.textContent = v; if (p.kz) { const k = document.createElement('span'); k.className = 'q-kzb'; k.textContent = 'KZ'; td.append(k); } }
        else if (['cost', 'fair_value', 'proceeds', 'commitment'].includes(c)) { td.className = 'num'; td.textContent = v ? fmt.usd(v) : (v === 0 ? '–' : ''); }
        else if (c === 'moic') { td.className = 'num'; td.textContent = v === null || v === undefined ? '' : fmt.x(v); if (v !== null && v !== undefined) td.classList.add(v >= 1.0001 ? 'pos' : v < 0.9999 ? 'neg' : 'x'); }
        else if (c === 'ownership') { td.className = 'num'; td.textContent = v === null || v === undefined ? '' : fmt.pct2(v); }
        else if (c === 'invest_date') { td.textContent = v ? fmt.date(v) : ''; td.style.whiteSpace = 'nowrap'; }
        else if (c === 'status') { const s = document.createElement('span'); s.className = 'q-st ' + stCls(v); s.textContent = v; td.append(s); }
        else if (c === 'note') { td.className = 'note'; td.textContent = v || ''; }
        else td.textContent = v || '';
        tr.append(td);
      });
      tb.append(tr);
    });
  });

  dash.draw('pfchart', (el) => {
    const d = dash.data('portfolio'); el.replaceChildren(); const f = el.dataset.fund;
    if (d.status !== 'ok') return;
    const rows = d.data.filter((p) => p.fund_id === f).sort((a, b) => order(a) - order(b)).slice(0, 15);
    const W = el.clientWidth || 600, bh = 22, m = { t: 4, r: 64, b: 22, l: Math.min(190, W * 0.38) };
    const H = m.t + m.b + rows.length * bh;
    const x = d3.scaleLinear().domain([0, d3.max(rows, (r) => Math.max(r.cost, r.fair_value + r.proceeds))]).nice().range([m.l, W - m.r]);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Крупнейшие позиции фонда: вложено и текущая стоимость с возвратами');
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(W < 500 ? 4 : 6).tickFormat((v) => fmt.m1(v)));
    const tp = tip(el);
    rows.forEach((p, i) => {
      const y = m.t + i * bh, val = p.fair_value + p.proceeds;
      const nm = p.company.length > 26 ? p.company.slice(0, 25) + '…' : p.company;
      svg.append('text').attr('x', m.l - 6).attr('y', y + bh / 2 + 4).attr('text-anchor', 'end').text(nm);
      svg.append('rect').attr('x', m.l).attr('y', y + 3).attr('width', Math.max(0, x(p.cost) - m.l)).attr('height', bh - 6).attr('rx', 3).style('fill', 'var(--q-c1)');
      svg.append('rect').attr('x', m.l).attr('y', y + 7).attr('width', Math.max(0, x(val) - m.l)).attr('height', bh - 14).style('fill', 'var(--q-c0)');
      svg.append('text').attr('x', Math.max(x(val), x(p.cost)) + 4).attr('y', y + bh / 2 + 4).text(p.moic !== null ? fmt.x(p.moic) : '');
      svg.append('rect').attr('x', 0).attr('y', y).attr('width', W).attr('height', bh).style('fill', 'transparent')
        .on('mousemove', (ev) => tp.show(ev, p.company, ['Вложено: $' + fmt.usd(p.cost), 'Текущая стоимость: $' + fmt.usd(p.fair_value), 'Возвраты: $' + fmt.usd(p.proceeds), 'MOIC: ' + show(p.moic, 'x'), 'Статус: ' + p.status]))
        .on('mouseleave', () => tp.hide());
    });
  });

  // cash flow table
  const CF = ['n', 'doc', 'notice_date', 'payment_date', 'kind', 'project', 'investments', 'mgmt_fee', 'org_costs', 'other_costs', 'total_call', 'distribution', 'comment'];
  const NUM = ['investments', 'mgmt_fee', 'org_costs', 'other_costs', 'total_call', 'distribution'];
  const cfCols = (f) => CF.filter((c) => !(c === 'project' && f !== 'seo2' && f !== 'avf'));
  dash.draw('cf', (tb) => {
    const d = dash.data('cashflows'); const f = tb.dataset.fund; tb.replaceChildren();
    if (d.status !== 'ok') return;
    d.data.filter((c) => c.fund_id === f).sort((a, b) => a.n - b.n).forEach((c) => {
      const tr = document.createElement('tr'); tr.dataset.key = encodeURIComponent(c.fund_id) + ',' + c.n;
      cfCols(f).forEach((k) => {
        const td = document.createElement('td'); const v = c[k];
        if (NUM.includes(k)) { td.className = 'num'; td.textContent = v ? fmt.usd(v) : '–'; }
        else if (k === 'n') { td.className = 'num'; td.textContent = v; }
        else if (k.endsWith('_date')) { td.textContent = v ? fmt.date(v) : 'не указана'; td.style.whiteSpace = 'nowrap'; }
        else if (k === 'comment') { td.className = 'note'; td.textContent = v || ''; }
        else td.textContent = v || '';
        tr.append(td);
      });
      tb.append(tr);
    });
  });
  dash.draw('cftot', (tr) => {
    const d = dash.data('cf_totals'); const f = tr.dataset.fund; tr.replaceChildren();
    if (d.status !== 'ok' || !d.data) return;
    const r = d.data.find((x) => x.fund_id === f); if (!r) return;
    cfCols(f).forEach((k) => {
      const td = document.createElement('td');
      if (k === 'doc') td.textContent = 'Итого';
      if (NUM.includes(k)) { td.className = 'num'; td.textContent = fmt.usd(r[k]); td.dataset.source = 'cf_totals'; td.dataset.field = k; td.dataset.where = 'fund_id=' + f; }
      tr.append(td);
    });
  });

  // cumulative cash flow chart
  dash.draw('cfchart', (el) => {
    const d = dash.data('cf_cum'); el.replaceChildren(); const f = el.dataset.fund;
    if (d.status !== 'ok' || !d.data) return;
    const rows = d.data.filter((r) => r.fund_id === f);
    if (!rows.length) return;
    const W = el.clientWidth || 600, H = 230, m = { t: 10, r: 20, b: 26, l: 44 };
    const t0 = parse(rows[0].date), t1 = parse('2026-12-31');
    const x = d3.scaleUtc().domain([d3.utcMonth.offset(t0, -2), t1]).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([0, d3.max(rows, (r) => Math.max(r.cum_paid, r.cum_dist))]).nice().range([H - m.b, m.t]);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Накопленные взносы и возвраты QIC по датам');
    svg.append('g').attr('class', 'grid').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat('')).call((g) => g.select('.domain').remove());
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(W < 500 ? 4 : 7).tickFormat(d3.utcFormat('%Y')));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat((v) => fmt.m1(v))).call((g) => g.select('.domain').remove());
    const pts = (k) => { const a = [[x.domain()[0], 0]]; rows.forEach((r) => a.push([parse(r.date), r[k]])); a.push([t1, rows[rows.length - 1][k]]); return a; };
    const line = d3.line().x((p) => x(p[0])).y((p) => y(p[1])).curve(d3.curveStepAfter);
    svg.append('path').attr('d', line(pts('cum_paid'))).style('fill', 'none').style('stroke', 'var(--q-c0)').style('stroke-width', 2);
    if (rows.some((r) => r.cum_dist)) svg.append('path').attr('d', line(pts('cum_dist'))).style('fill', 'none').style('stroke', 'var(--q-c2)').style('stroke-width', 2);
    const tp = tip(el);
    svg.selectAll('circle.p').data(rows).join('circle').attr('cx', (r) => x(parse(r.date))).attr('cy', (r) => y(r.cum_paid)).attr('r', 4).style('fill', 'var(--q-c0)')
      .on('mousemove', (ev, r) => tp.show(ev, r.doc, ['Дата: ' + fmt.date(r.date), 'Взносы накопленно: $' + fmt.usd(r.cum_paid), 'Возвраты накопленно: $' + fmt.usd(r.cum_dist)])).on('mouseleave', () => tp.hide());
  });

  // Sturgeon history
  dash.draw('hist', (el) => {
    const d = dash.data('history'); el.replaceChildren();
    if (d.status !== 'ok') return;
    const rows = d.data; const irr = el.dataset.metric === 'irr';
    const ser = irr ? [['gross_irr', 'Gross IRR', 'var(--q-c0)'], ['net_irr', 'Net IRR фонда', 'var(--q-c2)']] : [['moic', 'MOIC', 'var(--q-c0)'], ['tvpi', 'TVPI', 'var(--q-c2)']];
    const W = el.clientWidth || 400, H = 220, m = { t: 34, r: 12, b: 26, l: 44 };
    const x = d3.scalePoint().domain(rows.map((r) => r.quarter)).range([m.l, W - m.r]).padding(0.3);
    const ext = d3.extent(rows.flatMap((r) => ser.map(([k]) => r[k])));
    const y = d3.scaleLinear().domain(irr ? [Math.min(0, ext[0]), ext[1]] : [Math.min(0.8, ext[0]), ext[1]]).nice().range([H - m.b, m.t]);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', irr ? 'Gross и Net IRR Sturgeon EO II по кварталам' : 'MOIC и TVPI Sturgeon EO II по кварталам');
    svg.append('g').attr('class', 'grid').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat('')).call((g) => g.select('.domain').remove());
    const step = Math.ceil(rows.length / Math.max(2, Math.floor((W - m.l) / 64)));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(rows.map((r) => r.quarter).filter((q, i) => i % step === 0)));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat((v) => irr ? fmt.pct0(v) : fmt.x(v))).call((g) => g.select('.domain').remove());
    if (irr) svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(0)).attr('y2', y(0)).style('stroke', 'var(--cds-chart-reference)');
    ser.forEach(([k, , c]) => {
      svg.append('path').attr('d', d3.line().x((r) => x(r.quarter)).y((r) => y(r[k]))(rows)).style('fill', 'none').style('stroke', c).style('stroke-width', 2);
      svg.selectAll(null).data(rows).join('circle').attr('cx', (r) => x(r.quarter)).attr('cy', (r) => y(r[k])).attr('r', 3).style('fill', c);
    });
    const last = rows[rows.length - 1];
    ser.forEach(([k, l, c], j) => svg.append('text').attr('x', m.l + j * Math.max(120, (W - m.l) / 2)).attr('y', 14).style('fill', c).text(l + ' (Q3 2026): ' + (irr ? fmt.pct1(last[k]) : fmt.x(last[k]))));
    const tp = tip(el);
    svg.selectAll('rect.h').data(rows).join('rect').attr('x', (r) => x(r.quarter) - x.step() / 2).attr('y', m.t).attr('width', x.step()).attr('height', H - m.t - m.b).style('fill', 'transparent')
      .on('mousemove', (ev, r) => tp.show(ev, r.quarter, ser.map(([k, l]) => l + ': ' + (irr ? fmt.pct1(r[k]) : fmt.x(r[k]))))).on('mouseleave', () => tp.hide());
  });
})();
