/* Minimal runtime for the static version of the dashboard.
   Loads the JSON files from ./data, computes derived values and redraws
   every [data-draw] element that is currently visible. */
(function () {
  const SOURCES = {
    funds: 'data/funds.json',
    portfolio: 'data/portfolio.json',
    cashflows: 'data/cashflows.json',
    history: 'data/history.json',
  };
  const store = {};      // id -> {status, data}
  const calcs = {};      // id -> {inputs, fn}
  const draws = {};      // name -> fn
  const listeners = [];
  let started = false;

  function visible(el) {
    for (let n = el; n && n !== document.body; n = n.parentElement) if (n.hidden) return false;
    return true;
  }
  function runDraw(name) {
    const fn = draws[name]; if (!fn) return;
    document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => {
      if (!visible(el)) return;
      try { fn(el); } catch (e) { console.error('draw ' + name, e); }
    });
  }
  function redrawAll() {
    if (!started) return;
    listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
    Object.keys(draws).forEach(runDraw);
  }

  window.dash = {
    colors: ['#0a8a45', '#be9f55', '#5fb98a', '#00602c'],
    data(id) {
      if (calcs[id]) {
        const c = calcs[id];
        const ins = c.inputs.map((i) => this.data(i));
        if (ins.some((d) => d.status === 'error')) return { status: 'error', data: null };
        if (ins.some((d) => d.status !== 'ok')) return { status: 'loading', data: null };
        if (!c.cache) c.cache = c.fn(...ins.map((d) => d.data));
        return { status: 'ok', data: c.cache };
      }
      return store[id] || { status: 'loading', data: [] };
    },
    calc(id, def) { calcs[id] = { inputs: def.inputs, fn: def.fn, cache: null }; },
    loader() {},
    draw(name, fn) {
      if (typeof fn === 'function') draws[name] = fn;
      else if (fn && typeof fn.update === 'function') draws[name] = (el) => fn.update(el, fn.mount ? fn.mount(el) : undefined);
      else if (started) runDraw(name);
    },
    onData(fn) { listeners.push(fn); },
    setLink(id) { try { history.replaceState(null, '', '#' + id); } catch (e) {} },
    params() { return {}; },
    setParams() {}, resetParams() {}, refresh() {},
    start() {
      started = true;
      Object.entries(SOURCES).forEach(([id, url]) => {
        store[id] = { status: 'loading', data: [] };
        fetch(url, { cache: 'no-cache' })
          .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
          .then((rows) => { store[id] = { status: 'ok', data: rows }; Object.values(calcs).forEach((c) => { c.cache = null; }); redrawAll(); })
          .catch((e) => { console.error('load ' + id, e); store[id] = { status: 'error', data: [] }; redrawAll(); });
      });
      redrawAll();
      // redraw when a hidden section is shown, and when the window is resized
      const mo = new MutationObserver(() => setTimeout(redrawAll, 0));
      document.querySelectorAll('.q-page').forEach((p) => mo.observe(p, { attributes: true, attributeFilter: ['hidden'] }));
      let t; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(redrawAll, 150); });
    },
  };
})();
