(function () {
  const FUND_ORDER = ['seo2', 'qva2', 's500', 'avf'];
  const EXIT = ['Выход', 'Списан'];
  const ru = (v, d) => v.toLocaleString('ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d });
  const fmt = {
    m: (v) => '$' + ru(v / 1e6, 2) + ' млн',
    m1: (v) => ru(v / 1e6, 1),
    usd: (v) => ru(Math.round(v), 0),
    int: (v) => ru(v, 0),
    x: (v) => ru(v, 2) + 'x',
    pct0: (v) => ru(v * 100, 0) + '%',
    pct1: (v) => ru(v * 100, 1) + '%',
    pct2: (v) => ru(v * 100, 2) + '%',
    date: (v) => { const [y, m, d] = String(v).split('-'); return d ? `${d}.${m}.${y}` : String(v); },
    text: (v) => String(v),
  };
  const show = (v, f) => (v === null || v === undefined || v === '') ? 'н/д' : (fmt[f] || fmt.text)(v);
  window.qFmt = fmt; window.qShow = show;


  // ---------- calcs
  dash.calc('totals', {
    inputs: ['funds'], title: 'Итоги по QIC',
    description: 'Суммы по всем фондам: обязательства, оплачено, возвраты, NAV долей QIC; TVPI = (возвраты + NAV) / оплачено',
    fn: (funds) => {
      const s = (k) => funds.reduce((a, f) => a + (+f[k] || 0), 0);
      const paid = s('qic_paid'), dist = s('qic_distributions'), nav = s('qic_nav'), com = s('qic_commitment');
      return [{ n_funds: funds.length, commitment: com, paid, paid_pct: paid / com, unfunded: s('qic_unfunded'), distributions: dist, nav, tvpi: (dist + nav) / paid }];
    },
  });
  dash.calc('pf_summary', {
    inputs: ['portfolio'], title: 'Итоги портфеля по фондам',
    description: 'Для каждого фонда: сумма вложений, текущая стоимость, поступления от выходов и вложения в казахстанские компании (все позиции, включая выходы)',
    fn: (portfolio) => ['seo2', 'qva2', 's500', 'avf'].map((fund_id) => {
      const r = portfolio.filter((p) => p.fund_id === fund_id);
      const kz = r.filter((p) => p.kz);
      return { fund_id, cost: r.reduce((a, p) => a + p.cost, 0), fair_value: r.reduce((a, p) => a + p.fair_value, 0),
        proceeds: r.reduce((a, p) => a + p.proceeds, 0), kz_cost: kz.reduce((a, p) => a + p.cost, 0), kz_n: kz.length };
    }),
  });
  dash.calc('cf_cum', {
    inputs: ['cashflows'], title: 'Накопленные потоки QIC',
    description: 'Нарастающие итоги взносов и возвратов QIC по дате оплаты (или дате уведомления, если оплата не указана)',
    fn: (cashflows) => {
      const out = [];
      ['seo2', 'qva2', 's500', 'avf'].forEach((fund_id) => {
        const r = cashflows.filter((c) => c.fund_id === fund_id)
          .map((c) => ({ ...c, d: c.payment_date && c.payment_date >= c.notice_date ? c.payment_date : c.notice_date }))
          .sort((a, b) => a.d.localeCompare(b.d) || a.n - b.n);
        let paid = 0, dist = 0;
        r.forEach((c) => { paid += c.total_call; dist += c.distribution; out.push({ fund_id, n: c.n, date: c.d, doc: c.doc, cum_paid: paid, cum_dist: dist }); });
      });
      return out;
    },
  });
  dash.calc('cf_totals', {
    inputs: ['cashflows'], title: 'Итоги кэш-коллов по фондам',
    description: 'Суммы по столбцам таблицы кэш-коллов для каждого фонда (доля QIC)',
    fn: (cashflows) => ['seo2', 'qva2', 's500', 'avf'].map((fund_id) => {
      const r = cashflows.filter((c) => c.fund_id === fund_id);
      const s = (k) => r.reduce((a, c) => a + c[k], 0);
      return { fund_id, investments: s('investments'), mgmt_fee: s('mgmt_fee'), org_costs: s('org_costs'), other_costs: s('other_costs'), total_call: s('total_call'), distribution: s('distribution') };
    }),
  });

  // ---------- navigation
  function go(id, push) {
    const pages = document.querySelectorAll('.q-page');
    let found = false;
    pages.forEach((p) => { if (p.id === id) found = true; });
    if (!found) id = 'overview';
    pages.forEach((p) => { p.hidden = p.id !== id; });
    document.querySelectorAll('.q-tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.goto === id)));
    if (push !== false) { try { dash.setLink(id); } catch (e) {} }
    const top = document.querySelectorAll('#top'); if (top[0] && push !== false) top[0].scrollIntoView({ block: 'start' });
  }
  window.qGo = go;
  document.querySelectorAll('[data-goto]').forEach((b) => b.addEventListener('click', () => go(b.dataset.goto)));
  const h = (location.hash || '').replace('#', '');
  if (h) go(h, false);
  let printPrev = null;
  window.addEventListener('beforeprint', () => { if (printPrev) return; printPrev = []; document.querySelectorAll('.q-page').forEach((p) => { printPrev.push([p, p.hidden]); p.hidden = false; }); });
  window.addEventListener('afterprint', () => { if (!printPrev) return; printPrev.forEach(([p, hd]) => { p.hidden = hd; }); printPrev = null; });

  // ---------- table filters (state only; drawings read it)
  window.qPf = window.qPf || {};
  const st = (f) => (window.qPf[f] = window.qPf[f] || { q: '', status: '', kz: false });
  document.querySelectorAll('.q-search').forEach((el) => el.addEventListener('input', () => { st(el.dataset.fund).q = el.value.trim().toLowerCase(); dash.draw('pf'); dash.draw('pfcount'); }));
  document.querySelectorAll('.q-kz').forEach((el) => el.addEventListener('change', () => { st(el.dataset.fund).kz = el.checked; dash.draw('pf'); dash.draw('pfcount'); }));
  window.qFilter = (fund, rows) => {
    const s = st(fund);
    return rows.filter((p) => p.fund_id === fund && (!s.q || p.company.toLowerCase().includes(s.q)) && (!s.status || p.status === s.status) && (!s.kz || p.kz));
  };
  window.qSt = st;
})();
