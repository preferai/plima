/*
 * Plima prototype: application logic.
 * Everything runs in the browser. Requests are kept in localStorage; nothing is
 * sent, charged or published. Depends on i18n.js and data.js (loaded first).
 */
'use strict';

(() => {
  /* ---------- helpers ---------- */
  const LOCALES = { en: 'en-GB', hr: 'hr-HR', de: 'de-DE' };
  const LANGS = ['en', 'hr', 'de'];
  const $app = document.getElementById('app');

  const mem = {};
  const store = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem('plima.' + key);
        if (raw !== null) return JSON.parse(raw);
      } catch { /* storage unavailable: fall through to memory */ }
      return key in mem ? mem[key] : fallback;
    },
    set(key, value) {
      mem[key] = value;
      try { localStorage.setItem('plima.' + key, JSON.stringify(value)); } catch { /* keep memory copy */ }
    },
    remove(key) {
      delete mem[key];
      try { localStorage.removeItem('plima.' + key); } catch { /* ignore */ }
    },
  };

  const detectLang = () => {
    const code = (navigator.language || 'en').slice(0, 2);
    return LANGS.includes(code) ? code : 'en';
  };

  const state = {
    lang: store.get('lang', null) || detectLang(),
    search: { point: '', from: '', to: '', guests: 2, filterGuests: false, ...store.get('search', {}) },
    showSample: store.get('showSample', true),
    sort: 'rec',
    draft: {}, // request-form values per item, kept across language switches
  };

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tx = (lang, key, vars = {}) => (I18N[lang]?.[key] ?? I18N.en[key] ?? key).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  const t = (key, vars) => tx(state.lang, key, vars);
  const L = (obj, lang = state.lang) => obj[lang] ?? obj.en;

  const money = (n, lang = state.lang) =>
    new Intl.NumberFormat(LOCALES[lang], { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 }).format(n);
  const num = (n, lang = state.lang) => new Intl.NumberFormat(LOCALES[lang]).format(n);

  const pad = (n) => String(n).padStart(2, '0');
  const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const todayISO = () => toISO(new Date());
  const addDays = (iso, n) => { const d = parseISO(iso); d.setDate(d.getDate() + n); return toISO(d); };
  const daysInclusive = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000) + 1;
  const fmtDate = (iso, lang = state.lang) => (iso ? new Intl.DateTimeFormat(LOCALES[lang], { day: 'numeric', month: 'short', year: 'numeric' }).format(parseISO(iso)) : '');
  const fmtStamp = (ts, lang = state.lang) => new Intl.DateTimeFormat(LOCALES[lang], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(ts));

  const itemById = (id) => ITEMS.find((i) => i.id === id);
  const catById = (id) => CATEGORIES.find((c) => c.id === id);
  const pointName = (id, lang = state.lang) => { const p = DELIVERY_POINTS.find((x) => x.id === id); return p ? L(p.name, lang) : ''; };
  const providerName = (item, lang = state.lang) => (item.provider ? PROVIDERS[item.provider].name : tx(lang, 'item.noProvider'));
  const visibleItems = () => ITEMS.filter((i) => state.showSample || i.provider);
  const isSample = (item) => !item.provider;

  const getRequests = () => store.get('requests', []);
  const saveRequests = (list) => store.set('requests', list);
  const findRequest = (ref) => getRequests().find((r) => r.ref === ref);
  const updateRequest = (ref, patch) => saveRequests(getRequests().map((r) => (r.ref === ref ? { ...r, ...patch } : r)));

  const toast = (text) => {
    const el = document.createElement('div');
    el.className = 'toast'; el.setAttribute('role', 'status'); el.textContent = text;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1800);
  };

  /* ---------- pricing and form rules ---------- */
  const unitsFor = (item, f) => {
    if (item.unit === 'day') return Math.max(1, f.dateFrom && f.dateTo ? daysInclusive(f.dateFrom, f.dateTo) : 1);
    if (item.unit === 'hour') return Math.max(1, Number(f.hours) || 1);
    if (item.unit === 'person') return Math.max(1, Number(f.guests) || 1);
    return 1;
  };
  const qtyFor = (item, f) => (item.maxQty > 1 ? Math.max(1, Number(f.qty) || 1) : 1);
  const totalFor = (item, f) => item.price * unitsFor(item, f) * qtyFor(item, f);
  const calcLabel = (item, f) => tx(state.lang, 'calc.' + item.unit, { n: unitsFor(item, f) }) + (qtyFor(item, f) > 1 ? ` × ${qtyFor(item, f)}` : '');

  const fieldsFor = (item) => ({
    range: item.unit === 'day',
    time: item.unit !== 'person',
    departure: item.unit === 'person',
    hours: item.unit === 'hour',
    guests: item.unit === 'person' || item.capacity > 0,
    qty: item.maxQty > 1,
    boat: item.delivery,
  });
  const pointLabelKey = (item) => (item.delivery ? 'f.point.delivery' : item.cat === 'tours' ? 'f.point.meeting' : 'f.point.pickup');

  const defaultsFor = (item) => {
    const s = state.search;
    const from = s.from && s.from >= todayISO() ? s.from : addDays(todayISO(), 1);
    const to = s.to && s.to >= from ? s.to : from;
    const guests = item.capacity ? Math.min(Number(s.guests) || 2, item.capacity) : Number(s.guests) || 2;
    return {
      point: item.points.includes(s.point) ? s.point : '', dateFrom: from, dateTo: to, time: '09:00', hours: 2, guests, qty: 1,
      boat: '', name: '', email: '', phone: '', note: '', pay: 'delivery',
    };
  };

  /* ---------- message builders (guest language for guests, Croatian for providers) ---------- */
  function summaryLines(req, lang) {
    const item = itemById(req.itemId); const f = req.f; const fl = fieldsFor(item);
    const when = fl.range && f.dateTo !== f.dateFrom ? `${fmtDate(f.dateFrom, lang)} – ${fmtDate(f.dateTo, lang)}` : fmtDate(f.dateFrom, lang);
    const lines = [`${tx(lang, 'sum.item')}: ${L(item.name, lang)}`, `${tx(lang, 'sum.when')}: ${when}${f.time ? ', ' + f.time : ''}`];
    lines.push(`${tx(lang, 'sum.where')}: ${pointName(f.point, lang)}${f.boat ? ' (' + f.boat + ')' : ''}`);
    if (fl.guests) lines.push(`${tx(lang, 'sum.guests')}: ${f.guests}`);
    if (fl.qty) lines.push(`${tx(lang, 'sum.qty')}: ${f.qty}`);
    lines.push(`${tx(lang, 'sum.total')}: ${money(req.total, lang)}`);
    return lines.join('\n');
  }
  const payLabel = (req, lang) => tx(lang, req.f.pay === 'online' ? 'pay.online' : 'pay.delivery');
  const messageVars = (req, lang) => {
    const item = itemById(req.itemId);
    return { ref: req.ref, item: L(item.name, lang), name: req.f.name, phone: req.f.phone, summary: summaryLines(req, lang), pay: payLabel(req, lang), provider: providerName(item, lang), point: pointName(req.f.point, lang) };
  };
  const msgGuestReceived = (req) => ({ subject: tx(req.lang, 'm.guest.subject', messageVars(req, req.lang)), body: tx(req.lang, 'm.guest.body', messageVars(req, req.lang)) });
  const msgProviderNew = (req) => ({ body: tx('hr', 'm.provider.body', messageVars(req, 'hr')) });
  const msgGuestAnswer = (req) => {
    const vars = { ...messageVars(req, req.lang), reason: req.reason ? tx(req.lang, 'pv.r.' + req.reason) : '' };
    return { subject: tx(req.lang, 'm.guest.subject', vars), body: tx(req.lang, req.status === 'confirmed' ? 'm.confirmed.body' : 'm.declined.body', vars) };
  };
  const msgBlock = (m, withSubject = true) =>
    `${withSubject && m.subject ? `<div class="msg-subject">${esc(m.subject)}</div>` : ''}<div class="msg">${esc(m.body)}</div>`;

  /* ---------- shared view pieces ---------- */
  const priceLabel = (item) => `${item.from ? t('card.from') + ' ' : ''}${money(item.price)} / ${t('unit.' + item.unit)}`;
  const providerLine = (item) => (isSample(item)
    ? `<span class="provider needed">${esc(t('item.noProvider'))}</span>`
    : `<span class="provider">${esc(t('item.by', { name: providerName(item) }))}</span>`);
  const sampleBadge = (item) => (isSample(item) ? `<span class="badge badge-sample">${esc(t('badge.sample'))}</span>` : item.pricePlaceholder ? `<span class="badge">${esc(t('badge.price'))}</span>` : '');
  const illu = (name) => `assets/illustrations/${name}.svg`;

  function card(item) {
    return `<a class="card" href="#/i/${item.id}">
      <div class="card-img"><img src="${illu(item.img)}" alt="" loading="lazy">${sampleBadge(item)}</div>
      <div class="card-body">
        <h3>${esc(L(item.name))}</h3>
        <p class="muted small">${esc(L(item.desc))}</p>
        <div class="card-meta"><span class="price">${esc(priceLabel(item))}</span>${item.capacity ? `<span class="chip">${esc(t('cap.upTo', { n: item.capacity }))}</span>` : ''}</div>
        ${providerLine(item)}
      </div></a>`;
  }
  const faqHtml = () => `<div class="faq">${Array.from({ length: 8 }, (_, i) => `<details><summary>${esc(t(`faq.${i + 1}.q`))}</summary><p>${esc(t(`faq.${i + 1}.a`))}</p></details>`).join('')}</div>`;
  const statusPill = (status) => `<span class="pill pill-${status}">${esc(t('st.' + status))}</span>`;
  const notFound = () => { $app.innerHTML = `<div class="wrap section"><div class="empty"><h2>404</h2><a class="btn btn-dark" href="#/">${esc(t('done.home'))}</a></div></div>`; };

  /* ---------- chrome ---------- */
  function renderChrome() {
    document.documentElement.lang = state.lang;
    document.getElementById('banner').textContent = t('banner.demo');
    document.getElementById('header').innerHTML = `<div class="wrap bar">
      <a class="brand" href="#/" aria-label="Plima"><img src="assets/logo.svg" alt="Plima"></a>
      <nav class="nav" aria-label="Main"><a href="#/c/all">${esc(t('nav.explore'))}</a><a href="#/how">${esc(t('nav.how'))}</a><a href="#/faq">${esc(t('nav.faq'))}</a><a href="#/status">${esc(t('nav.status'))}</a></nav>
      <div class="tools"><label class="visually-hidden" for="langSel">${esc(t('lang.label'))}</label>
        <select class="lang-select" id="langSel">${LANGS.map((l) => `<option value="${l}"${l === state.lang ? ' selected' : ''}>${esc(tx(l, 'lang.' + l))}</option>`).join('')}</select>
        <a class="btn btn-ghost btn-sm" href="#/provider">${esc(t('nav.provider'))}</a></div></div>`;
    document.getElementById('footer').innerHTML = `<div class="wrap">
      <img src="assets/logo-light.svg" alt="Plima"><p>${esc(t('brand.tagline'))}</p>
      <div class="foot-links"><a href="#/c/all">${esc(t('nav.explore'))}</a><a href="#/faq">${esc(t('nav.faq'))}</a><a href="#/status">${esc(t('nav.status'))}</a><a href="#/provider">${esc(t('nav.provider'))}</a></div>
      <p class="small">${esc(t('ft.note'))} · ${esc(t('ft.rights'))}</p></div>`;
    document.getElementById('langSel').addEventListener('change', (e) => {
      state.lang = e.target.value; store.set('lang', state.lang); renderChrome(); render();
    });
    markNav();
  }
  function markNav() {
    const path = location.hash.replace(/^#/, '') || '/';
    document.querySelectorAll('.nav a').forEach((a) => {
      const target = a.getAttribute('href').replace(/^#/, '');
      const on = target === '/c/all' ? /^\/(c|i|request)\b/.test(path) : target === path;
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  /* ---------- views ---------- */
  function home(scrollTo) {
    const featured = visibleItems().filter((i) => i.featured).slice(0, 8);
    const s = state.search;
    $app.innerHTML = `
      <section class="hero"><div class="wrap hero-grid">
        <div>
          <span class="eyebrow">${esc(t('hero.badge'))}</span>
          <h1>${esc(t('hero.title')).replace(/(\S+)$/, '<em>$1</em>')}</h1>
          <p class="lead">${esc(t('hero.sub'))}</p>
        </div>
        <img class="hero-art" src="${illu('catamaran')}" alt="">
      </div></section>
      <div class="wrap search-wrap"><form class="search" id="searchForm">
        <div class="field"><label for="s-point">${esc(t('search.point'))}</label>
          <select class="input" id="s-point" name="point"><option value="">${esc(t('search.point.ph'))}</option>${DELIVERY_POINTS.map((p) => `<option value="${p.id}"${p.id === s.point ? ' selected' : ''}>${esc(L(p.name))}</option>`).join('')}</select></div>
        <div class="field"><label for="s-from">${esc(t('search.from'))}</label><input class="input" type="date" id="s-from" name="from" min="${todayISO()}" value="${esc(s.from)}"></div>
        <div class="field"><label for="s-to">${esc(t('search.to'))}</label><input class="input" type="date" id="s-to" name="to" min="${todayISO()}" value="${esc(s.to)}"></div>
        <div class="field"><label for="s-guests">${esc(t('search.guests'))}</label><input class="input" type="number" id="s-guests" name="guests" min="1" max="50" value="${esc(s.guests)}"></div>
        <button class="btn btn-primary btn-lg" type="submit">${esc(t('search.go'))}</button>
      </form></div>
      <section class="section"><div class="wrap">
        <div class="section-head"><h2>${esc(t('sec.categories'))}</h2></div>
        <div class="cats">${CATEGORIES.map((c) => `<a class="cat-tile" href="#/c/${c.id}"><img src="${illu(c.img)}" alt="" loading="lazy"><div><h3>${esc(L(c.name))}</h3><span>${esc(L(c.blurb))}</span></div></a>`).join('')}</div>
      </div></section>
      <section class="section"><div class="wrap">
        <div class="section-head"><h2>${esc(t('sec.featured'))}</h2><a class="btn btn-ghost btn-sm" href="#/c/all">${esc(t('cta.btn'))}</a></div>
        <div class="grid">${featured.map(card).join('')}</div>
      </div></section>
      <section class="section" id="how"><div class="wrap">
        <div class="section-head"><h2>${esc(t('sec.how'))}</h2></div>
        <div class="steps">${[1, 2, 3].map((n) => `<div class="step"><h3>${esc(t(`how.${n}.t`))}</h3><p class="muted">${esc(t(`how.${n}.d`))}</p></div>`).join('')}</div>
      </div></section>
      <section class="section"><div class="wrap">
        <div class="section-head"><div><h2>${esc(t('sec.faq'))}</h2><p class="muted">${esc(t('sec.faq.sub'))}</p></div><a class="btn btn-ghost btn-sm" href="#/faq">${esc(t('faq.link'))}</a></div>
        ${faqHtml()}
      </div></section>
      <section class="section"><div class="wrap"><div class="cta"><h2>${esc(t('sec.cta'))}</h2><a class="btn btn-primary btn-lg" href="#/c/all">${esc(t('cta.btn'))}</a></div></div></section>`;

    document.getElementById('searchForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const d = new FormData(e.target);
      const from = d.get('from') || '';
      const to = d.get('to') && d.get('to') >= from ? d.get('to') : from;
      state.search = { point: d.get('point') || '', from, to, guests: Math.max(1, Number(d.get('guests')) || 1), filterGuests: true };
      store.set('search', state.search);
      if (location.hash === '#/c/all') render(); else location.hash = '#/c/all';
    });
    if (scrollTo) document.getElementById(scrollTo)?.scrollIntoView();
  }

  function faqPage() {
    $app.innerHTML = `<div class="wrap section"><div class="section-head"><div><h1>${esc(t('sec.faq'))}</h1><p class="muted">${esc(t('sec.faq.sub'))}</p></div></div>${faqHtml()}</div>`;
  }

  function listPage(catId) {
    const cat = catId === 'all' ? null : catById(catId);
    if (catId !== 'all' && !cat) return notFound();
    const s = state.search;
    const pool = visibleItems().filter((i) => !cat || i.cat === cat.id);
    const fits = (i) => !(s.filterGuests && i.capacity && i.capacity < s.guests);
    let items = pool.filter(fits);
    const hidden = pool.length - items.length;
    if (state.sort === 'asc') items = [...items].sort((a, b) => a.price - b.price);
    if (state.sort === 'desc') items = [...items].sort((a, b) => b.price - a.price);
    const chips = [`<a class="chip${!cat ? ' is-active' : ''}" href="#/c/all">${esc(t('list.all'))}</a>`, ...CATEGORIES.map((c) => `<a class="chip${cat && cat.id === c.id ? ' is-active' : ''}" href="#/c/${c.id}" style="text-decoration:none">${esc(L(c.name))}</a>`)].join('');
    $app.innerHTML = `<div class="wrap">
      <div class="page-head"><h1>${esc(cat ? L(cat.name) : t('list.all'))}</h1><p class="muted">${esc(cat ? L(cat.blurb) : t('brand.tagline'))}</p></div>
      <div class="toolbar">${chips}<span class="spacer"></span>
        ${s.filterGuests ? `<button class="chip is-active" type="button" data-act="clear-guests">${esc(t('list.guestsChip', { n: s.guests }))} ✕</button>` : ''}
        <label class="visually-hidden" for="sortSel">${esc(t('list.sort'))}</label>
        <select id="sortSel"><option value="rec">${esc(t('sort.rec'))}</option><option value="asc"${state.sort === 'asc' ? ' selected' : ''}>${esc(t('sort.asc'))}</option><option value="desc"${state.sort === 'desc' ? ' selected' : ''}>${esc(t('sort.desc'))}</option></select></div>
      ${hidden ? `<p class="note">${esc(t('list.hiddenSmall', { n: hidden }))} <button class="chip" type="button" data-act="clear-guests">${esc(t('list.showAll'))}</button></p>` : ''}
      ${!state.showSample ? `<p class="note">${esc(t('list.sampleHidden'))}</p>` : ''}
      ${items.length ? `<div class="grid">${items.map(card).join('')}</div>` : `<p class="empty">${esc(t('list.empty'))}</p>`}
    </div>`;
    document.getElementById('sortSel').addEventListener('change', (e) => { state.sort = e.target.value; listPage(catId); });
  }

  function specValue(spec) {
    if ('m' in spec) return `${num(spec.m)} m`;
    if ('hp' in spec) return t('unit.hp', { n: spec.hp });
    if ('kt' in spec) return t('unit.kt', { n: spec.kt });
    if ('h' in spec) return t('unit.h', { n: num(spec.h) });
    if ('l' in spec) return t('unit.l', { n: spec.l });
    if ('n' in spec) return String(spec.n);
    return L(spec.text);
  }

  function itemPage(id) {
    const item = itemById(id);
    if (!item) return notFound();
    const cat = catById(item.cat);
    $app.innerHTML = `<div class="wrap"><a class="back" href="#/c/${cat.id}">← ${esc(t('item.back'))}: ${esc(L(cat.name))}</a>
      <div class="item-layout">
        <div class="item-media"><img src="${illu(item.img)}" alt="${esc(L(item.name))}">${sampleBadge(item)}</div>
        <div>
          <div class="eyebrow-s">${esc(L(cat.name))}</div>
          <h1>${esc(L(item.name))}</h1>
          <p>${providerLine(item)}</p>
          <p>${esc(L(item.desc))}</p>
          <div class="price-box"><span class="price-big">${esc(priceLabel(item))}</span>${item.capacity ? `<span class="chip">${esc(t('cap.upTo', { n: item.capacity }))}</span>` : ''}</div>
          <a class="btn btn-primary btn-lg" href="#/request/${item.id}">${esc(t('item.request'))}</a>
          <p class="muted small" style="margin-top:.7rem">${esc(t('item.noPay'))}</p>
          ${isSample(item) ? `<p class="alert alert-warn">${esc(t('item.sampleNote'))}</p>` : ''}
          ${item.pricePlaceholder ? `<p class="alert alert-warn">${esc(t('item.priceNote'))}</p>` : ''}
          ${item.specs.length ? `<h3 style="margin-top:1.4rem">${esc(t('item.specs'))}</h3><dl class="specs">${item.specs.map((sp) => `<dt>${esc(t('spec.' + sp.k))}</dt><dd>${esc(specValue(sp))}</dd>`).join('')}</dl>` : ''}
          <h3 style="margin-top:1.2rem">${esc(t('item.includes'))}</h3>
          <ul class="list-check">${item.includes.map((k) => `<li>${esc(t(k))}</li>`).join('')}</ul>
          <h3>${esc(t('item.where'))}</h3>
          <div class="chips">${item.points.map((p) => `<span class="chip">${esc(pointName(p))}${item.departures ? ' · ' + item.departures[p] : ''}</span>`).join('')}</div>
        </div></div></div>`;
  }

  /* ---------- request form ---------- */
  function requestPage(id) {
    const item = itemById(id);
    if (!item) return notFound();
    const fl = fieldsFor(item);
    const v = { ...defaultsFor(item), ...(state.draft[item.id] || {}) };
    const today = todayISO();
    const wrap = (name, label, control, cls = '') => `<div class="field ${cls}" data-field="${name}"><label for="f-${name}">${esc(label)}</label>${control}<span class="err" data-err="${name}"></span></div>`;
    const input = (name, type, extra = '') => `<input class="input" id="f-${name}" name="${name}" type="${type}" value="${esc(v[name])}" ${extra}>`;

    const rows = [];
    rows.push(wrap('point', t(pointLabelKey(item)), `<select class="input" id="f-point" name="point"><option value="">${esc(t('f.choose'))}</option>${item.points.map((p) => `<option value="${p}"${p === v.point ? ' selected' : ''}>${esc(pointName(p))}${item.departures ? ' · ' + item.departures[p] : ''}</option>`).join('')}</select>`, 'full'));
    if (fl.range) {
      rows.push(wrap('dateFrom', t('f.dateFrom'), input('dateFrom', 'date', `min="${today}"`)));
      rows.push(wrap('dateTo', t('f.dateTo'), input('dateTo', 'date', `min="${today}"`)));
    } else {
      rows.push(wrap('dateFrom', t('f.date'), input('dateFrom', 'date', `min="${today}"`)));
    }
    if (fl.time) rows.push(wrap('time', t('f.time'), input('time', 'time')));
    if (fl.departure) rows.push(wrap('departure', t('f.departure'), `<div class="input" id="f-departure" style="background:var(--sand-2)">–</div>`));
    if (fl.hours) rows.push(wrap('hours', t('f.hours'), input('hours', 'number', 'min="1" max="8"')));
    if (fl.guests) rows.push(wrap('guests', t('f.guests'), input('guests', 'number', `min="1" max="${item.capacity || 50}"`)));
    if (fl.qty) rows.push(wrap('qty', t('f.qty'), input('qty', 'number', `min="1" max="${item.maxQty}"`)));
    if (fl.boat) rows.push(wrap('boat', t('f.boat'), `<input class="input" id="f-boat" name="boat" type="text" placeholder="${esc(t('f.boat.ph'))}" value="${esc(v.boat)}">`, 'full'));
    rows.push(wrap('name', t('f.name'), input('name', 'text', 'autocomplete="name"')));
    rows.push(wrap('phone', t('f.phone'), input('phone', 'tel', 'autocomplete="tel"')));
    rows.push(wrap('email', t('f.email'), input('email', 'email', 'autocomplete="email"'), 'full'));
    rows.push(wrap('note', t('f.note'), `<textarea class="input" id="f-note" name="note">${esc(v.note)}</textarea>`, 'full'));

    $app.innerHTML = `<div class="wrap"><a class="back" href="#/i/${item.id}">← ${esc(t('item.back'))}: ${esc(L(item.name))}</a>
      <div class="req-layout">
        <section class="panel"><h1>${esc(t('req.title'))}</h1><p class="muted">${esc(t('req.sub'))}</p>
          <form id="reqForm" novalidate>
            <div class="form-grid">${rows.join('')}</div>
            <div id="seasonNote"></div>
            <div class="field full" style="margin-top:1rem"><span class="lbl">${esc(t('f.payment'))}</span>
              <div class="radio-row">
                <label class="radio"><input type="radio" name="pay" value="delivery"${v.pay === 'delivery' ? ' checked' : ''}><span>${esc(t('pay.delivery'))}</span></label>
                <label class="radio"><input type="radio" name="pay" value="online"${v.pay === 'online' ? ' checked' : ''}><span>${esc(t('pay.online'))}</span></label>
              </div><div id="payNote"></div></div>
            <div id="formAlert"></div>
            <p class="muted small" style="margin-top:1rem">${esc(t('req.hint'))}</p>
            <button class="btn btn-primary btn-lg" type="submit">${esc(t('req.submit'))}</button>
          </form></section>
        <aside class="panel summary" id="summary"></aside>
      </div></div>`;

    const form = document.getElementById('reqForm');
    const read = () => {
      const d = new FormData(form); const f = {};
      d.forEach((val, key) => { f[key] = typeof val === 'string' ? val.trim() : val; });
      if (!fl.range) f.dateTo = f.dateFrom;
      if (fl.departure) f.time = item.departures[f.point] || '';
      return f;
    };
    const refresh = () => {
      const f = read();
      state.draft[item.id] = f;
      const dep = document.getElementById('f-departure');
      if (dep) dep.textContent = item.departures[f.point] || '–';
      const dateTo = document.getElementById('f-dateTo');
      if (dateTo && f.dateFrom) dateTo.min = f.dateFrom;
      document.getElementById('payNote').innerHTML = f.pay === 'online' ? `<p class="alert alert-demo">${esc(t('pay.online.note'))}</p>` : '';
      const month = f.dateFrom ? parseISO(f.dateFrom).getMonth() + 1 : 0;
      document.getElementById('seasonNote').innerHTML = item.season && month && (month < item.season.from || month > item.season.to) ? `<p class="alert alert-warn">${esc(t('req.season'))}</p>` : '';
      renderSummary(item, f);
    };
    form.addEventListener('input', refresh);
    form.addEventListener('change', refresh);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = read();
      const errors = validate(item, f);
      form.querySelectorAll('.field').forEach((el) => {
        const msg = errors[el.dataset.field];
        el.classList.toggle('has-error', Boolean(msg));
        const slot = el.querySelector('.err'); if (slot) slot.textContent = msg || '';
      });
      document.getElementById('formAlert').innerHTML = Object.keys(errors).length ? `<p class="alert alert-bad">${esc(t('req.fix'))}</p>` : '';
      if (Object.keys(errors).length) { form.querySelector('.has-error .input')?.focus(); return; }
      const req = { ref: newRef(), itemId: item.id, status: 'pending', createdAt: Date.now(), lang: state.lang, f, total: totalFor(item, f) };
      saveRequests([...getRequests(), req]);
      delete state.draft[item.id];
      location.hash = `#/done/${req.ref}`;
    });
    refresh();
  }

  function validate(item, f) {
    const e = {}; const fl = fieldsFor(item); const req = (k) => { if (!f[k]) e[k] = t('err.required'); };
    ['point', 'dateFrom', 'name', 'phone', 'email'].forEach(req);
    if (fl.range) req('dateTo');
    if (fl.time && !fl.departure) req('time');
    if (item.delivery) req('boat');
    if (f.dateFrom && f.dateFrom < todayISO()) e.dateFrom = t('err.past');
    if (fl.range && f.dateFrom && f.dateTo && f.dateTo < f.dateFrom) e.dateTo = t('err.dates');
    if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) e.email = t('err.email');
    if (fl.guests && (Number(f.guests) < 1 || !f.guests)) e.guests = t('err.required');
    else if (item.capacity && Number(f.guests) > item.capacity) e.guests = t('err.capacity', { n: item.capacity });
    return e;
  }

  function newRef() {
    const used = new Set(getRequests().map((r) => r.ref));
    let ref;
    do { ref = 'PL-' + Math.random().toString(36).slice(2, 7).toUpperCase(); } while (used.has(ref));
    return ref;
  }

  function renderSummary(item, f) {
    const fl = fieldsFor(item); const rowsHtml = [];
    const row = (k, val) => val && rowsHtml.push(`<dt>${esc(k)}</dt><dd>${esc(val)}</dd>`);
    const when = fl.range && f.dateTo && f.dateTo !== f.dateFrom ? `${fmtDate(f.dateFrom)} – ${fmtDate(f.dateTo)}` : fmtDate(f.dateFrom);
    row(t('sum.when'), when);
    row(t('sum.where'), pointName(f.point));
    if (fl.guests) row(t('sum.guests'), f.guests);
    if (fl.qty) row(t('sum.qty'), f.qty);
    document.getElementById('summary').innerHTML = `<img src="${illu(item.img)}" alt="">
      <h3>${esc(L(item.name))}</h3><p class="muted small">${providerLine(item)}</p>
      <dl>${rowsHtml.join('')}<dt>${esc(priceLabel(item))}</dt><dd>${esc(calcLabel(item, f))}</dd></dl>
      <div class="total"><span>${esc(t('req.estimate'))}</span><strong>${esc(money(totalFor(item, f)))}</strong></div>
      <p class="muted small">${esc(t('req.estimate.note'))}</p>`;
  }

  /* ---------- confirmation + status ---------- */
  function donePage(ref) {
    const req = findRequest(ref);
    if (!req) return notFound();
    const item = itemById(req.itemId);
    $app.innerHTML = `<div class="wrap">
      <div class="done-hero"><div class="tick" aria-hidden="true">✓</div><h1>${esc(t('done.title'))}</h1>
        <p class="muted">${esc(t('done.sub', { ref: req.ref }))}</p>
        <div class="ref"><span id="refText">${esc(req.ref)}</span><button class="btn btn-ghost btn-sm" type="button" data-act="copy" data-ref="${esc(req.ref)}">${esc(t('done.copy'))}</button></div></div>
      <div class="two-col">
        <section class="panel"><h3>${esc(L(item.name))}</h3><div class="msg">${esc(summaryLines(req, state.lang))}</div>
          <p style="margin-top:.9rem">${statusPill(req.status)}</p>
          <h3 style="margin-top:1.2rem">${esc(t('done.next'))}</h3>
          <ul class="list-check">${[1, 2, 3].map((n) => `<li>${esc(t('done.next.' + n))}</li>`).join('')}</ul>
          <div class="actions"><a class="btn btn-primary" href="#/status/${esc(req.ref)}">${esc(t('done.track'))}</a><a class="btn btn-ghost" href="#/">${esc(t('done.home'))}</a></div></section>
        <section class="panel"><h3>${esc(t('done.preview'))}</h3><p class="alert alert-demo">${esc(t('done.preview.note'))}</p>
          <p class="muted small" style="margin-bottom:0">${esc(t('done.toGuest'))} · ${esc(t('done.lang', { lang: tx(req.lang, 'lang.' + req.lang) }))}</p>${msgBlock(msgGuestReceived(req))}
          <p class="muted small" style="margin:1rem 0 0">${esc(t('done.toProvider'))} · ${esc(t('done.lang', { lang: tx('hr', 'lang.hr') }))}</p>${msgBlock(msgProviderNew(req), false)}</section>
      </div></div>`;
  }

  function statusPage(ref) {
    const req = ref ? findRequest(ref.toUpperCase()) : null;
    let result = '';
    if (ref && !req) result = `<p class="alert alert-warn">${esc(t('st.notfound'))}</p>`;
    if (req) {
      const item = itemById(req.itemId); const answered = req.status !== 'pending';
      result = `<div class="panel"><div class="req-top"><h3>${esc(L(item.name))}</h3>${statusPill(req.status)}</div>
        <div class="timeline"><div class="tl done">${esc(t('st.step.sent'))}</div><div class="tl done">${esc(t('st.step.review'))}</div><div class="tl ${answered ? (req.status === 'confirmed' ? 'done' : 'done bad') : ''}">${esc(t('st.step.result'))}</div></div>
        <div class="msg">${esc(summaryLines(req, state.lang))}</div>
        ${answered ? `<h3 style="margin-top:1.2rem">${esc(t('st.msg'))}</h3>${msgBlock(msgGuestAnswer(req))}${req.status === 'declined' ? `<p class="muted small" style="margin-top:.7rem">${esc(t('st.alt'))}</p>` : ''}` : ''}
      </div>`;
    }
    $app.innerHTML = `<div class="wrap section" style="max-width:780px"><h1>${esc(t('st.title'))}</h1>
      <form class="inline-form" id="lookup" style="margin:1rem 0 1.5rem"><div class="field" style="flex:1;min-width:220px"><label for="refIn">${esc(t('st.lookup'))}</label><input class="input" id="refIn" value="${esc(ref || '')}" placeholder="PL-XXXXX" autocomplete="off"></div><button class="btn btn-dark" type="submit">${esc(t('st.go'))}</button></form>${result}</div>`;
    document.getElementById('lookup').addEventListener('submit', (e) => {
      e.preventDefault();
      const val = document.getElementById('refIn').value.trim().toUpperCase();
      location.hash = val ? `#/status/${encodeURIComponent(val)}` : '#/status';
    });
  }

  /* ---------- provider view ---------- */
  const providerFilter = { status: 'all', declining: null };

  function providerPage(tab) {
    const isCatalog = tab === 'catalog';
    $app.innerHTML = `<div class="pv-head"><div class="wrap"><div class="page-head" style="padding-bottom:0"><h1>${esc(t('pv.title'))}</h1><p class="muted">${esc(t('pv.sub'))}</p></div>
      <div class="tabs"><a class="tab" href="#/provider"${!isCatalog ? ' aria-current="page"' : ''}>${esc(t('pv.tab.requests'))}</a><a class="tab" href="#/provider/catalog"${isCatalog ? ' aria-current="page"' : ''}>${esc(t('pv.tab.catalog'))}</a></div></div></div>
      <div class="wrap section" style="padding-top:1.5rem">${isCatalog ? catalogTab() : requestsTab()}</div>`;
  }

  function requestsTab() {
    const all = [...getRequests()].sort((a, b) => b.createdAt - a.createdAt);
    const counts = { all: all.length, pending: 0, confirmed: 0, declined: 0 };
    all.forEach((r) => { counts[r.status] += 1; });
    const shown = all.filter((r) => providerFilter.status === 'all' || r.status === providerFilter.status);
    const filters = ['all', 'pending', 'confirmed', 'declined'].map((k) => `<button type="button" class="chip${providerFilter.status === k ? ' is-active' : ''}" data-act="filter" data-status="${k}">${esc(k === 'all' ? t('pv.f.all') : t('st.' + k))} (${counts[k]})</button>`).join('');
    return `<div class="toolbar">${filters}<span class="spacer"></span>
        <button type="button" class="btn btn-ghost btn-sm" data-act="seed">${esc(t('pv.seed'))}</button>
        <button type="button" class="btn btn-ghost btn-sm" data-act="reset">${esc(t('pv.reset'))}</button>
        <a class="btn btn-dark btn-sm" href="#/c/all">${esc(t('pv.openGuest'))}</a></div>
      ${shown.length ? `<div class="stack">${shown.map(requestCard).join('')}</div>` : `<p class="empty">${esc(t('pv.empty'))}</p>`}`;
  }

  function requestCard(req) {
    const item = itemById(req.itemId); const f = req.f; const fl = fieldsFor(item);
    const when = fl.range && f.dateTo !== f.dateFrom ? `${fmtDate(f.dateFrom)} – ${fmtDate(f.dateTo)}` : fmtDate(f.dateFrom);
    const dd = (k, v) => (v ? `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>` : '');
    let actions = '';
    if (req.status === 'pending') {
      actions = providerFilter.declining === req.ref
        ? `<div class="actions"><div class="field"><label for="why-${esc(req.ref)}">${esc(t('pv.reason'))}</label><select class="input" id="why-${esc(req.ref)}">${['unavailable', 'weather', 'area'].map((r) => `<option value="${r}">${esc(t('pv.r.' + r))}</option>`).join('')}</select></div>
            <button type="button" class="btn btn-primary btn-sm" data-act="send-decline" data-ref="${esc(req.ref)}">${esc(t('pv.send'))}</button>
            <button type="button" class="btn btn-ghost btn-sm" data-act="cancel-decline">${esc(t('pv.cancel'))}</button></div>`
        : `<div class="actions"><button type="button" class="btn btn-dark btn-sm" data-act="confirm" data-ref="${esc(req.ref)}">${esc(t('pv.confirm'))}</button>
            <button type="button" class="btn btn-ghost btn-sm" data-act="decline" data-ref="${esc(req.ref)}">${esc(t('pv.decline'))}</button></div>`;
    } else {
      actions = `<details><summary class="small" style="cursor:pointer;font-weight:700">${esc(t('pv.msgSent'))}</summary>${msgBlock(msgGuestAnswer(req))}</details>`;
    }
    return `<article class="req-card"><div class="req-top"><div><strong>${esc(req.ref)}</strong> ${statusPill(req.status)}${req.demo ? ` <span class="chip">${esc(t('pv.demoNames'))}</span>` : ''}
        <div class="muted small">${esc(t('pv.received', { when: fmtStamp(req.createdAt) }))}</div></div>
        <div class="price">${esc(money(req.total))}</div></div>
      <dl class="req-grid">${dd(t('sum.item'), L(item.name))}${dd(t('pv.provider'), isSample(item) ? t('item.noProvider') : providerName(item))}${dd(t('sum.when'), `${when}${f.time ? ', ' + f.time : ''}`)}${dd(t('sum.where'), pointName(f.point) + (f.boat ? ` (${f.boat})` : ''))}${dd(t('pv.guest'), `${f.name}, ${f.phone}`)}${dd(t('f.email'), f.email)}${fl.guests ? dd(t('sum.guests'), f.guests) : ''}${fl.qty ? dd(t('sum.qty'), f.qty) : ''}${dd(t('f.payment'), payLabel(req, state.lang))}${dd(t('f.note'), f.note)}</dl>${actions}</article>`;
  }

  function catalogTab() {
    const sample = ITEMS.filter(isSample).length;
    const placeholders = ITEMS.filter((i) => i.pricePlaceholder).length;
    const rows = ITEMS.map((i) => `<tr><td><a href="#/i/${i.id}">${esc(L(i.name))}</a></td><td>${esc(L(catById(i.cat).name))}</td><td>${esc(i.provider ? providerName(i) : '—')}</td>
      <td>${isSample(i) ? `<span class="pill pill-declined">${esc(t('cat.status.need'))}</span>` : `<span class="pill pill-confirmed">${esc(t('cat.status.ok'))}</span>`}${i.pricePlaceholder ? ` <span class="pill pill-pending">${esc(t('cat.note.price'))}</span>` : ''}</td></tr>`).join('');
    return `<p class="muted">${esc(t('cat.help'))}</p>
      <div class="stats"><div class="stat"><strong>${ITEMS.length - sample}</strong>${esc(t('cat.real'))}</div><div class="stat sample"><strong>${sample}</strong>${esc(t('cat.sample'))}</div><div class="stat"><strong>${placeholders}</strong>${esc(t('cat.placeholder'))}</div></div>
      <p><label class="switch"><input type="checkbox" data-act="toggle-sample"${state.showSample ? ' checked' : ''}> ${esc(t('cat.toggle'))}</label></p>
      <table class="tbl"><thead><tr><th>${esc(t('cat.col.item'))}</th><th>${esc(t('cat.col.category'))}</th><th>${esc(t('cat.col.provider'))}</th><th>${esc(t('cat.col.status'))}</th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  function seedDemo() {
    const day = (n) => addDays(todayISO(), n);
    const mk = (itemId, f, status = 'pending', extra = {}) => {
      const item = itemById(itemId); const req = { ref: newRef(), itemId, status, createdAt: Date.now() - Math.random() * 3600000, lang: 'en', demo: true, f: { time: '09:00', hours: 2, guests: 2, qty: 1, boat: '', note: '', pay: 'delivery', ...f }, ...extra };
      req.total = totalFor(item, req.f); return req;
    };
    const demo = [
      mk('boat-retro', { point: 'zaton', dateFrom: day(3), dateTo: day(4), guests: 6, name: 'Anna Becker', phone: '+49 151 0000 0001', email: 'anna@example.com' }),
      mk('toy-sup', { point: 'lapad', dateFrom: day(2), dateTo: day(3), qty: 2, boat: 'White yacht "Maris"', name: 'Luka Marić', phone: '+385 91 000 0002', email: 'luka@example.com', pay: 'online' }),
      mk('tour-picnic', { point: 'gruz', dateFrom: day(5), dateTo: day(5), time: '09:40', guests: 4, name: 'Emma Wilson', phone: '+44 7700 000003', email: 'emma@example.com' }),
    ];
    saveRequests([...getRequests(), ...demo]);
  }

  /* ---------- delegated clicks ---------- */
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act; const ref = el.dataset.ref;
    if (act === 'clear-guests') { state.search.filterGuests = false; store.set('search', state.search); render(); }
    else if (act === 'copy') { navigator.clipboard?.writeText(ref).then(() => toast(t('done.copied'))).catch(() => toast(ref)); }
    else if (act === 'filter') { providerFilter.status = el.dataset.status; render(); }
    else if (act === 'seed') { seedDemo(); render(); }
    else if (act === 'reset') { if (confirm(t('pv.reset.confirm'))) { store.remove('requests'); store.remove('search'); state.search = { point: '', from: '', to: '', guests: 2, filterGuests: false }; providerFilter.declining = null; render(); } }
    else if (act === 'confirm') { updateRequest(ref, { status: 'confirmed', respondedAt: Date.now() }); render(); }
    else if (act === 'decline') { providerFilter.declining = ref; render(); }
    else if (act === 'cancel-decline') { providerFilter.declining = null; render(); }
    else if (act === 'send-decline') { const reason = document.getElementById('why-' + ref).value; providerFilter.declining = null; updateRequest(ref, { status: 'declined', reason, respondedAt: Date.now() }); render(); }
  });
  document.addEventListener('change', (e) => {
    if (e.target.matches('[data-act="toggle-sample"]')) { state.showSample = e.target.checked; store.set('showSample', state.showSample); render(); }
  });
  window.addEventListener('storage', () => { if (/^#\/(provider|status|done)/.test(location.hash)) render(); });

  /* ---------- router ---------- */
  const routes = [
    [/^\/?$/, () => home()],
    [/^\/how$/, () => home('how')],
    [/^\/faq$/, faqPage],
    [/^\/c\/([\w-]+)$/, listPage],
    [/^\/i\/([\w-]+)$/, itemPage],
    [/^\/request\/([\w-]+)$/, requestPage],
    [/^\/done\/([\w-]+)$/, donePage],
    [/^\/status(?:\/([^/]+))?$/, (ref) => statusPage(ref && decodeURIComponent(ref))],
    [/^\/provider(?:\/(catalog))?$/, providerPage],
  ];
  function render() {
    const path = location.hash.replace(/^#/, '') || '/';
    markNav();
    for (const [re, view] of routes) {
      const m = path.match(re);
      if (m) { view(...m.slice(1)); return; }
    }
    notFound();
  }
  let lastPath = null;
  window.addEventListener('hashchange', () => {
    const path = location.hash.replace(/^#/, '') || '/';
    if (path !== lastPath && path !== '/how') window.scrollTo(0, 0);
    lastPath = path;
    render();
  });

  renderChrome();
  lastPath = location.hash.replace(/^#/, '') || '/';
  render();
})();
