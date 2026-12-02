/* HARMONIA STUDIO · interacción */
(() => {
  'use strict';
  const HS = window.HS || { whatsapp: '', booksy: '#', items: {} };
  const root = document.documentElement;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const store = {
    get(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* sin almacenamiento */ } },
    del(k) { try { sessionStorage.removeItem(k); } catch { /* idem */ } },
  };
  const wa = (text) => (HS.whatsapp ? `https://wa.me/${HS.whatsapp}?text=${encodeURIComponent(text)}` : 'https://ig.me/m/harmonia.studiobilbo');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const easeIO = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const fmtMin = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`);
  const haptic = (ms = 8) => { try { navigator.vibrate && navigator.vibrate(ms); } catch { /* no disponible */ } };
  const veil = $('[data-veil]');

  // ── Scroll suave (Lenis) ──
  let lenis = null;
  if (false) {
    lenis = new window.Lenis({ lerp: 0.095, wheelMultiplier: 0.95, smoothWheel: true });
    const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }
  const lock = (on) => { if (lenis) on ? lenis.stop() : lenis.start(); };
  const scrollToEl = (el, offset = -110) => {
    if (lenis) lenis.scrollTo(el, { offset, duration: 1.2 });
    else el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };

  // ── Intro (solo inicio, una vez por visita) y entrada de página ──
  const ready = () => root.classList.add('ready');
  function endVeil(cls) {
    if (!veil) return;
    veil.classList.add('is-open');
    setTimeout(() => { root.classList.remove(cls); veil.classList.remove('is-open'); const i = veil.querySelector('.intro'); if (i) i.remove(); }, 950);
  }
  if (root.classList.contains('intro-on') && veil) {
    store.set('hs-intro', '1');
    lock(true);
    veil.insertAdjacentHTML('beforeend', `<div class="intro">
      <svg class="intro__word" viewBox="0 0 600 220" aria-hidden="true">
        <path class="intro__line" d="M52 176C170 150 420 196 552 158"/>
        <text class="intro__text" x="300" y="140" text-anchor="middle">Harmonia</text>
      </svg>
      <button type="button" class="intro__skip">Saltar</button>
    </div>`);
    let done = false;
    const finish = () => { if (done) return; done = true; ready(); lock(false); endVeil('intro-on'); };
    $('.intro__skip', veil).addEventListener('click', finish);
    setTimeout(finish, 1500);
  } else if (root.classList.contains('pt-in') && veil) {
    store.del('hs-pt');
    requestAnimationFrame(() => { ready(); endVeil('pt-in'); });
  } else {
    ready();
  }
  addEventListener('pageshow', (e) => { if (e.persisted && veil) { veil.className = 'veil'; root.classList.remove('pt-in', 'intro-on'); ready(); } });

  // ── Transición entre páginas: la gota de esmalte que se expande ──
  if (false) {
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href]');
      if (!a || e.defaultPrevented || a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      const href = a.getAttribute('href');
      if (!href || href.startsWith('#') || /^(https?:|mailto:|tel:)/.test(href)) return;
      const url = new URL(href, location.href);
      if (url.pathname === location.pathname) return;
      e.preventDefault();
      haptic();
      veil.style.setProperty('--px', `${e.clientX || innerWidth / 2}px`);
      veil.style.setProperty('--py', `${e.clientY || innerHeight / 2}px`);
      veil.classList.add('is-out');
      requestAnimationFrame(() => requestAnimationFrame(() => veil.classList.add('go')));
      store.set('hs-pt', '1');
      setTimeout(() => { location.href = url.href; }, 640);
    });
  }

  // ── Títulos: palabra a palabra / línea a línea ──
  function split(el) {
    const words = [];
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(' '); return; }
            const w = document.createElement('span'); w.className = 'w';
            const i = document.createElement('span'); i.className = 'wi'; i.textContent = part;
            w.append(i); frag.append(w); words.push(i);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    el.setAttribute('aria-label', el.textContent.trim().replace(/\s+/g, ' '));
    walk(el);
    let line = -1, top = null;
    words.forEach((w, k) => {
      const t = w.parentNode.offsetTop;
      if (top === null || Math.abs(t - top) > 6) { line += 1; top = t; }
      w.style.setProperty('--l', line);
      w.style.setProperty('--k', k);
    });
  }
  $$('[data-split]').forEach(split);

  // ── Revelados al entrar en pantalla ──
  const revealables = $$('[data-reveal], [data-split], [data-wipe], .tile, .ph');
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    revealables.forEach((el) => io.observe(el));
    // Red de seguridad: nada se queda oculto si el observador no dispara.
    setTimeout(() => revealables.forEach((el) => { const r = el.getBoundingClientRect(); if (r.top < innerHeight) el.classList.add('in'); }), 2600);
  } else {
    revealables.forEach((el) => el.classList.add('in'));
  }

  // Red de seguridad: lo que ya está en pantalla se muestra aunque el observador no dispare.
  {
    let rr = 0;
    const sweep = () => { rr = 0; const H = innerHeight; revealables.forEach((el) => { if (!el.classList.contains('in')) { const r = el.getBoundingClientRect(); if (r.top < H * 0.96 && r.bottom > -50) el.classList.add('in'); } }); };
    addEventListener('scroll', () => { if (!rr) rr = requestAnimationFrame(sweep); }, { passive: true });
    addEventListener('load', sweep);
  }

  // ── Cifras animadas ──
  const fmtNum = (v, dec, sep) => {
    const s = v.toFixed(dec).replace('.', ',');
    return sep ? s.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : s;
  };
  function countTo(el, to, { from = 0, dec = 0, sep = false, dur = 1500, suffix = '', prefix = '' } = {}) {
    if (reduce) { el.textContent = prefix + fmtNum(to, dec, sep) + suffix; return; }
    const t0 = performance.now();
    cancelAnimationFrame(el._raf);
    const tick = (t) => {
      const p = clamp((t - t0) / dur);
      el.textContent = prefix + fmtNum(lerp(from, to, ease(p)), dec, sep) + suffix;
      if (p < 1) el._raf = requestAnimationFrame(tick);
    };
    el._raf = requestAnimationFrame(tick);
  }
  if ('IntersectionObserver' in window) {
    const cio = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target;
        countTo(el, parseFloat(el.dataset.count), { dec: +(el.dataset.dec || 0), sep: !!el.dataset.sep });
        cio.unobserve(el);
      });
    }, { threshold: 0.6 });
    $$('[data-count]').forEach((el) => cio.observe(el));
  }

  // ── Navegación: se encoge al bajar, se expande al subir ──
  const nav = $('[data-nav]');
  const rail = $('[data-rail]');
  const railLabel = $('[data-rail-label]');
  const sections = $$('[data-section]');
  const hero = $('[data-hero]');
  const heroSticky = hero && $('.hero__sticky', hero);
  let lastY = scrollY, ticking = false;

  function heroLayout() {
    if (!heroSticky) return;
    const W = innerWidth, H = innerHeight, mobile = W <= 820;
    const s0 = mobile ? Math.min(W * 0.50, H * 0.34) : Math.min(W * 0.30, H * 0.44);
    const cx0 = mobile ? W * 0.68 : W * 0.74, cy0 = mobile ? H * 0.71 : H * 0.52;
    const total = hero.offsetHeight - H;
    const p = reduce || total <= 0 ? 0 : clamp(-hero.getBoundingClientRect().top / total);
    const g = easeIO(clamp(p / 0.82));
    const s1 = Math.max(W, H) * 2.4;
    const s = s0 * Math.pow(s1 / s0, g);
    heroSticky.style.setProperty('--ms', `${s.toFixed(1)}px`);
    heroSticky.style.setProperty('--cx', `${lerp(cx0, W / 2, clamp(g * 1.6)).toFixed(1)}px`);
    heroSticky.style.setProperty('--cy', `${lerp(cy0, H * 0.45, clamp(g * 1.6)).toFixed(1)}px`);
    heroSticky.style.setProperty('--co', (1 - clamp(p / 0.22)).toFixed(3));
    heroSticky.style.setProperty('--lo', (1 - clamp(p / 0.12)).toFixed(3));
    heroSticky.style.setProperty('--qo', clamp((p - 0.62) / 0.2).toFixed(3));
    heroSticky.style.setProperty('--wy', `${(p * -90).toFixed(1)}px`);
    $('.hero__copy', heroSticky).style.pointerEvents = p > 0.2 ? 'none' : '';
  }

  function onScroll() {
    ticking = false;
    const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
    if (nav) {
      if (y > 140 && y > lastY + 4) nav.classList.add('is-compact');
      else if (y < lastY - 4 || y < 140) nav.classList.remove('is-compact');
    }
    lastY = y;
    if (rail) {
      rail.style.setProperty('--p', max > 0 ? clamp(y / max).toFixed(4) : 0);
      const mid = innerHeight * 0.5;
      let cur = null;
      for (const s of sections) { const r = s.getBoundingClientRect(); if (r.top <= mid && r.bottom > mid) cur = s; }
      if (cur && railLabel.textContent !== cur.dataset.section) railLabel.textContent = cur.dataset.section;
      rail.classList.toggle('on-dark', !!(cur && cur.closest('.dark')));
    }
    heroLayout();
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  // ── Menú móvil ──
  const menu = $('[data-menu]');
  const burger = $('[data-menu-open]');
  if (menu && burger && menu.showModal) {
    $$('.menu__links a', menu).forEach((a, i) => a.style.setProperty('--i', i));
    const close = () => { menu.close(); };
    burger.addEventListener('click', () => { menu.showModal(); burger.setAttribute('aria-expanded', 'true'); lock(true); haptic(); });
    $('[data-menu-close]', menu).addEventListener('click', close);
    menu.addEventListener('close', () => { burger.setAttribute('aria-expanded', 'false'); lock(false); });
  }

  // ── Barra: la cápsula sigue al ratón; el logo saluda ──
  const pill = $('[data-pill]');
  const gota = $('[data-gota]');
  if (pill && gota) {
    const items = $$('.bar__a', pill);
    const rest = items.find((a) => a.hasAttribute('aria-current'));
    const to = (el) => {
      if (!el) { gota.style.opacity = 0; return; }
      gota.style.opacity = 1; gota.style.width = `${el.offsetWidth}px`; gota.style.transform = `translateX(${el.offsetLeft}px)`;
    };
    items.forEach((a) => { a.addEventListener('pointerenter', () => to(a)); a.addEventListener('focus', () => to(a)); });
    pill.addEventListener('pointerleave', () => to(rest));
    addEventListener('load', () => to(rest)); addEventListener('resize', () => to(rest));
    to(rest);
  }
  const logoEl = $('[data-logo]');
  if (logoEl && !reduce) {
    const wave = () => { logoEl.classList.add('is-wave'); setTimeout(() => logoEl.classList.remove('is-wave'), 900); };
    setTimeout(wave, 2600);
    logoEl.addEventListener('pointerdown', wave);
  }

  // ── Portada: la foto flota y, al bajar, crece hasta llenar la pantalla ──
  const cover = $('[data-cover]');
  const card = cover && $('[data-cover-card]', cover);
  let mx = 0, my = 0, covRaf = 0;
  function stage() {
    covRaf = 0;
    if (!cover) return;
    const H = innerHeight, W = innerWidth;
    const dist = cover.offsetHeight - H;
    const p = reduce || dist <= 0 ? 0 : clamp(-cover.getBoundingClientRect().top / dist);
    const e = easeIO(p);
    cover.style.setProperty('--cp', p.toFixed(3));
    if (card) {
      if (!base) { card.style.width = ''; card.style.height = ''; base = [card.offsetWidth, card.offsetHeight]; }
      const k = 1 - e;
      card.style.width = `${lerp(base[0], W * 1.02, e).toFixed(1)}px`;
      card.style.height = `${lerp(base[1], H * 1.04, e).toFixed(1)}px`;
      card.style.aspectRatio = 'auto'; card.style.maxHeight = 'none';
      card.style.left = `${lerp(baseLeft(), 50, e).toFixed(2)}%`;
      card.style.top = `${lerp(W <= 760 ? 55 : 50, 50, e).toFixed(2)}%`;
      card.style.transform = `translate(-50%, -50%) translate3d(${(mx * 14 * k).toFixed(1)}px, ${(my * 10 * k).toFixed(1)}px, 0) rotate(${((-3.5 + mx * 1.2) * k).toFixed(2)}deg)`;
      card.style.borderRadius = `${(20 * k).toFixed(1)}px`;
    }
  }
  let base = null;
  const baseLeft = () => (innerWidth <= 760 ? 50 : 67);
  const askStage = () => { if (!covRaf) covRaf = requestAnimationFrame(stage); };
  if (cover) {
    addEventListener('scroll', askStage, { passive: true });
    addEventListener('resize', () => { base = null; card && card.removeAttribute('style'); askStage(); });
    addEventListener('load', askStage);
    if (fine && !reduce) cover.addEventListener('pointermove', (ev) => { mx = ev.clientX / innerWidth - .5; my = ev.clientY / innerHeight - .5; askStage(); }, { passive: true });
    stage();
  }

  // ── Vídeos: se reproducen solos al entrar en pantalla y paran al salir ──
  const vids = $$('video[data-auto]');
  if (vids.length && 'IntersectionObserver' in window) {
    const vio = new IntersectionObserver((entries) => entries.forEach((en) => {
      const v = en.target;
      if (en.isIntersecting && !reduce) { v.muted = true; const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); }
      else v.pause();
    }), { threshold: 0.55 });
    vids.forEach((v) => vio.observe(v));
  }

  // ── Cookies: aviso discreto, nunca bloquea la página ──
  const ck = $('[data-ck]');
  if (ck) {
    const mem = {
      get() { try { return localStorage.getItem('hs-consent'); } catch { return null; } },
      set(v) { try { localStorage.setItem('hs-consent', v); } catch { /* sin almacenamiento */ } },
    };
    const extra = $('[data-ck-ext]', ck);
    const show = () => { ck.hidden = false; requestAnimationFrame(() => ck.classList.add('is-on')); };
    const hide = (v) => { mem.set(v); root.dataset.consent = v; ck.classList.remove('is-on'); setTimeout(() => { ck.hidden = true; }, 500); };
    const saved = mem.get();
    if (saved) root.dataset.consent = saved; else { let shown = false; const once = () => { if (shown || scrollY < innerHeight * 0.9) return; shown = true; show(); }; addEventListener('scroll', once, { passive: true }); setTimeout(() => { if (!shown && !document.querySelector('[data-cover]')) { shown = true; show(); } }, 1500); }
    $('[data-ck-all]', ck).addEventListener('click', () => hide('all'));
    $('[data-ck-min]', ck).addEventListener('click', () => hide('min'));
    $('[data-ck-save]', ck).addEventListener('click', () => hide(extra.checked ? 'all' : 'min'));
    $('[data-ck-more]', ck).addEventListener('click', (e) => { const o = ck.classList.toggle('is-open'); e.currentTarget.setAttribute('aria-expanded', o); });
    $$('[data-ck-open]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); extra.checked = mem.get() === 'all'; ck.classList.add('is-open'); show(); }));
  }

  // ── Ventajas del estudio: reaccionan al acercarse el ratón ──
  const perkBox = $('[data-perks]');
  if (perkBox && fine && !reduce) {
    const perks = $$('[data-perk]', perkBox);
    const zone = perkBox.closest('section') || perkBox;
    zone.addEventListener('pointermove', (e) => {
      perks.forEach((el) => {
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const d = Math.hypot(e.clientX - cx, e.clientY - cy);
        const near = clamp(1 - d / 260);
        el.style.setProperty('--near', near.toFixed(3));
        el.style.setProperty('--px', `${e.clientX - r.left}px`);
        el.style.setProperty('--py', `${e.clientY - r.top}px`);
        el.style.setProperty('--ry', `${(clamp((e.clientX - cx) / r.width, -1, 1) * near * 10).toFixed(2)}deg`);
        el.style.setProperty('--rx', `${(clamp((e.clientY - cy) / r.height, -1, 1) * near * -10).toFixed(2)}deg`);
      });
    }, { passive: true });
    zone.addEventListener('pointerleave', () => perks.forEach((el) => { el.style.setProperty('--near', 0); el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); }));
  }

  // ── Botones: efecto magnético y respuesta háptica ──
  if (fine && !reduce) {
    $$('.btn').forEach((b) => {
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect();
        b.style.setProperty('--mx', `${((e.clientX - r.left) / r.width - 0.5) * 12}px`);
        b.style.setProperty('--my', `${((e.clientY - r.top) / r.height - 0.5) * 10}px`);
      });
      b.addEventListener('pointerleave', () => { b.style.setProperty('--mx', '0px'); b.style.setProperty('--my', '0px'); });
    });
  }
  document.addEventListener('pointerdown', (e) => { if (e.target.closest('.btn, .chip, .tab, .plus, .swatch, .pill, .opt')) haptic(); }, { passive: true });

  // ── Liquid glass: el brillo sigue al cursor o a la inclinación del móvil ──
  const glasses = $$('.glass');
  if (fine) {
    let gRaf = 0, gE = null;
    addEventListener('pointermove', (ev) => { gE = ev; if (gRaf) return; gRaf = requestAnimationFrame(() => { gRaf = 0; const e = gE;
      glasses.forEach((g) => {
        const r = g.getBoundingClientRect();
        if (e.clientY < r.top - 200 || e.clientY > r.bottom + 200) return;
        g.style.setProperty('--gx', `${e.clientX - r.left}px`);
        g.style.setProperty('--gy', `${e.clientY - r.top}px`);
      });
    }); }, { passive: true });
  } else if ('DeviceOrientationEvent' in window && !reduce) {
    addEventListener('deviceorientation', (e) => {
      if (e.gamma == null) return;
      const gx = clamp((e.gamma + 30) / 60) * 100, gy = clamp((e.beta - 10) / 60) * 100;
      glasses.forEach((g) => { g.style.setProperty('--gx', `${gx}%`); g.style.setProperty('--gy', `${gy}%`); });
    }, { passive: true });
  }

  // ── Abierto ahora (hora de Bilbao) ──
  const SCHEDULE = { 1: [570, 1110], 2: [570, 1110], 3: [570, 1110], 4: [570, 1110], 5: [570, 1110], 6: [540, 780] };
  const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  function openStatus(date = new Date()) {
    let wd, mins;
    try {
      const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(date);
      const get = (t) => parts.find((p) => p.type === t).value;
      wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
      mins = (+get('hour') % 24) * 60 + +get('minute');
    } catch { return null; }
    const today = SCHEDULE[wd];
    if (today && mins >= today[0] && mins < today[1]) return { open: true, text: `Abierto ahora · cierra a las ${hhmm(today[1])}` };
    if (today && mins < today[0]) return { open: false, text: `Cerrado · abre hoy a las ${hhmm(today[0])}` };
    for (let i = 1; i <= 7; i++) {
      const d = (wd + i) % 7;
      if (SCHEDULE[d]) return { open: false, text: `Cerrado · abre ${i === 1 ? 'mañana' : `el ${DAYS[d]}`} a las ${hhmm(SCHEDULE[d][0])}` };
    }
    return null;
  }
  window.HS_openStatus = openStatus;
  const paintOpen = () => {
    const st = openStatus();
    $$('[data-open-now]').forEach((el) => { if (!st) return; el.textContent = st.text; el.classList.toggle('is-open', st.open); });
  };
  paintOpen(); setInterval(paintOpen, 60000);
  $$('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });

  // ── Desplegables ("+" de servicios, acordeones) ──
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-fold]');
    if (!b) return;
    const open = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', open);
    const panel = document.getElementById(b.getAttribute('aria-controls'));
    if (panel) panel.classList.toggle('is-open', open);
    if (lenis) setTimeout(() => lenis.resize(), 650);
  });

  // ── Pestañas de la carta ──
  const tablist = $('[data-tabs]');
  if (tablist) {
    const tabs = $$('.tab', tablist);
    const select = (tab, { focus = false, scroll = false } = {}) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
        const p = document.getElementById(t.getAttribute('aria-controls'));
        p.hidden = !on;
        if (on) { p.classList.remove('is-in'); void p.offsetWidth; p.classList.add('is-in'); }
      });
      tab.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
      if (focus) tab.focus({ preventScroll: true });
      if (scroll) scrollToEl($('.carta'), -150);
      if (lenis) lenis.resize();
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', (e) => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (d) { e.preventDefault(); select(tabs[(i + d + tabs.length) % tabs.length], { focus: true }); }
      });
    });
    const fromHash = () => {
      const id = location.hash.slice(1);
      const t = id && tabs.find((x) => x.getAttribute('aria-controls') === id);
      if (t) select(t, { scroll: true });
    };
    addEventListener('hashchange', fromHash);
    if (location.hash) setTimeout(fromHash, 300);
  }

  // ── Configurador de cita ──
  const cfg = $('[data-cfg]');
  if (cfg) {
    const panes = $$('[data-pane]', cfg), steps = $$('[data-step]', cfg);
    const prev = $('[data-prev]', cfg), next = $('[data-next]', cfg);
    const totalEl = $('[data-total]', cfg), durEl = $('[data-dur]', cfg), recap = $('[data-recap]', cfg), waBtn = $('[data-cfg-wa]', cfg);
    const chips = $$('[data-cfg-cat]', cfg);
    let step = 0, shown = 0;
    const setCat = (id) => {
      chips.forEach((c) => c.setAttribute('aria-pressed', c.dataset.cfgCat === id));
      $$('[data-pane="0"] .opt', cfg).forEach((o) => { o.hidden = o.dataset.cat !== id; });
    };
    chips.forEach((c) => c.addEventListener('click', () => setCat(c.dataset.cfgCat)));
    setCat('refuerzo');
    const go = (n) => {
      n = clamp(n, 0, 2);
      if (n === step) return;
      cfg.style.setProperty('--dir', n > step ? 1 : -1);
      step = n;
      panes.forEach((p, i) => { p.hidden = i !== n; if (i === n) { p.classList.remove('is-in'); void p.offsetWidth; p.classList.add('is-in'); } });
      steps.forEach((s, i) => (i === n ? s.setAttribute('aria-current', 'step') : s.removeAttribute('aria-current')));
      prev.hidden = n === 0; next.hidden = n === 2;
      if (lenis) lenis.resize();
    };
    steps.forEach((s) => s.addEventListener('click', () => go(+s.dataset.step)));
    prev.addEventListener('click', () => go(step - 1));
    next.addEventListener('click', () => go(step + 1));
    const update = () => {
      const base = cfg.querySelector('input[name="base"]:checked');
      const picked = [base, ...$$('input[name="extra"]:checked', cfg)].filter(Boolean).map((i) => HS.items[i.value]).filter(Boolean);
      const total = picked.reduce((a, s) => a + s.eur, 0);
      const mins = picked.reduce((a, s) => a + (s.min || 0), 0);
      const desde = picked.some((s) => s.desde), untimed = picked.some((s) => !s.min);
      countTo(totalEl, total, { from: shown, dur: 650, suffix: ' €', prefix: desde ? 'desde ' : '' });
      shown = total;
      const durText = mins ? fmtMin(mins) + (untimed ? ' + decoración' : '') : '—';
      durEl.textContent = durText;
      recap.innerHTML = picked.length
        ? picked.map((s) => `<li><span>${s.n}${s.min ? ` · ${fmtMin(s.min)}` : ''}</span><span>${s.desde ? 'desde ' : ''}${s.eur} €</span></li>`).join('')
        : '<li class="recap__empty">Todavía no has elegido ningún servicio.</li>';
      const msg = picked.length
        ? `Hola Edith, me gustaría reservar en Harmonia Studio:\n${picked.map((s) => `• ${s.n} (${s.desde ? 'desde ' : ''}${s.eur} €)`).join('\n')}\nTotal orientativo: ${desde ? 'desde ' : ''}${total} €${mins ? ` · ${durText}` : ''}.\n¿Qué disponibilidad tienes?`
        : 'Hola Edith, me gustaría pedir cita en Harmonia Studio.';
      waBtn.href = wa(msg);
    };
    cfg.addEventListener('change', update);
    cfg.addEventListener('submit', (e) => e.preventDefault());
    update();
  }

  // ── Test: ¿qué manicura es para mí? ──
  const quiz = $('[data-quiz]');
  if (quiz) {
    const out = $('[data-result]', quiz);
    const pick = (q1, q2, q3) => {
      if (q2 === 'si') return ['ext-s', 'Si quieres largo, lo construimos desde cero en acrílico, acrygel o gel. La talla S es el punto de partida; también hay tallas M y L.'];
      if (q3 === 'max') return ['niv-premium', 'La experiencia más completa: manicura rusa, limpieza profunda de cutícula, nivelación y refuerzo, semipermanente, hidratación y cuidado de manos.'];
      if (q1 === 'si') return ['ref-clasica', q3 === 'trad'
        ? 'Si tus uñas se rompen, lo primero es darles resistencia y protección. El refuerzo se termina con semipermanente.'
        : 'Refuerzo de uña natural para aportar resistencia y protección, con esmaltado semipermanente.'];
      if (q1 === 'aveces' && q3 === 'semi') return ['niv-clasica', 'Corrige pequeñas irregularidades para una superficie uniforme, con refuerzo y arquitectura, y semipermanente unicolor.'];
      if (q3 === 'semi') return ['man-rusa-semi', 'Tus uñas están fuertes: manicura rusa con esmaltado semipermanente.'];
      return ['man-rusa-trad', 'Corte, limpieza de cutícula y esmaltado tradicional.'];
    };
    quiz.addEventListener('change', () => {
      const v = (n) => (quiz.querySelector(`input[name="${n}"]:checked`) || {}).value;
      const [a, b, c] = [v('q1'), v('q2'), v('q3')];
      if (!a || !b || !c) return;
      const [id, why] = pick(a, b, c), s = HS.items[id];
      out.innerHTML = `<p class="label">Tu recomendación</p><h3 class="h2" style="font-size:clamp(1.7rem,3vw,2.5rem)">${s.n}</h3><p>${why}</p>
        <p class="meta"><span class="price num">${s.desde ? 'desde ' : ''}${s.eur} €</span><span>${fmtMin(s.min)}</span></p>
        <div class="btn-row"><a class="btn" href="${HS.booksy}" target="_blank" rel="noopener"><span class="btn__label">Reservar</span></a><a class="arrow-link" href="#svc-${id}" data-goto="${id}">Ver en la carta</a></div>`;
      out.hidden = false; out.classList.remove('pop'); void out.offsetWidth; out.classList.add('pop');
      if (lenis) lenis.resize();
    });
    quiz.addEventListener('click', (e) => {
      const a = e.target.closest('[data-goto]');
      if (!a) return;
      e.preventDefault();
      const card = document.getElementById(`svc-${a.dataset.goto}`), panel = card && card.closest('.panel');
      if (!panel) return;
      $(`#tab-${panel.id}`).click();
      setTimeout(() => scrollToEl(card, -170), 80);
    });
  }

  // ── Carrusel de reseñas: lento, arrastrable ──
  const revs = $('[data-revs]');
  if (revs) {
    let paused = false, drag = null, acc = 0;
    const stepBy = (d) => { paused = true; revs.scrollBy({ left: d * Math.min(450, revs.clientWidth * 0.86), behavior: reduce ? 'auto' : 'smooth' }); };
    $$('[data-revs-prev]').forEach((b) => b.addEventListener('click', () => stepBy(-1)));
    $$('[data-revs-next]').forEach((b) => b.addEventListener('click', () => stepBy(1)));
    revs.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') stepBy(1); if (e.key === 'ArrowLeft') stepBy(-1); });
    ['pointerenter', 'focusin', 'touchstart'].forEach((ev) => revs.addEventListener(ev, () => { paused = true; }, { passive: true }));
    revs.addEventListener('pointerleave', () => { if (!drag) paused = false; });
    revs.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; drag = { x: e.clientX, left: revs.scrollLeft }; revs.classList.add('is-drag'); revs.setPointerCapture(e.pointerId); });
    revs.addEventListener('pointermove', (e) => { if (drag) revs.scrollLeft = drag.left - (e.clientX - drag.x); });
    ['pointerup', 'pointercancel'].forEach((ev) => revs.addEventListener(ev, () => { drag = null; revs.classList.remove('is-drag'); }));
    if (false) {
      let dir = 1, visible = false;
      new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(revs);
      const drift = () => {
        if (visible && !paused) {
          const max = revs.scrollWidth - revs.clientWidth;
          if (max > 4) {
            acc += 0.35 * dir;
            if (Math.abs(acc) >= 1) { revs.scrollLeft += Math.trunc(acc); acc -= Math.trunc(acc); }
            if (revs.scrollLeft >= max - 1) dir = -1; else if (revs.scrollLeft <= 0) dir = 1;
          }
        }
        requestAnimationFrame(drift);
      };
      requestAnimationFrame(drift);
    }
  }

  // ── Fotos: si una no carga, queda el respaldo ──
  const miss = (img) => { const sh = img.closest('[data-shot]'); if (sh) sh.classList.add('is-missing'); };
  document.addEventListener('error', (e) => { if (e.target.tagName === 'IMG') miss(e.target); }, true);
  $$('[data-shot] img').forEach((img) => { if (img.complete && img.naturalWidth === 0) miss(img); });
  // Si las fotos originales de Booksy cargan, sobran las miniaturas locales.
  const hit = () => { root.classList.add('remote-ok');  };
  $$('[data-remote] img').forEach((img) => { if (img.complete && img.naturalWidth > 0) hit(); else img.addEventListener('load', hit, { once: true });  });

  // ── Parallax y carrete de trabajos ligados al scroll ──
  const pars = $$('[data-par]'), reels = $$('[data-reel]');
  function motion() {
    if (reduce) return;
    const H = innerHeight;
    pars.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > H + 200) return;
      const d = (r.top + r.height / 2 - H / 2) * parseFloat(el.dataset.par);
      el.style.transform = `translate3d(0, ${d.toFixed(1)}px, 0)`;
    });
    reels.forEach((row) => {
      const r = row.getBoundingClientRect();
      if (r.bottom < -100 || r.top > H + 100) return;
      const p = (H - r.top) / (H + r.height);
      row.style.setProperty('--x', `${(+row.dataset.reel * p * innerWidth * 0.32).toFixed(1)}px`);
    });
  }
  addEventListener('scroll', () => requestAnimationFrame(motion), { passive: true });
  addEventListener('resize', motion); motion();

  // ── Inclinación 3D y vista previa que sigue al cursor ──
  if (fine && !reduce) {
    $$('[data-tilt], [data-tilt-stage]').forEach((el) => {
      const k = el.hasAttribute('data-tilt-stage') ? 7 : 4;
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--ry', `${(((e.clientX - r.left) / r.width) - 0.5) * k}deg`);
        el.style.setProperty('--rx', `${(0.5 - ((e.clientY - r.top) / r.height)) * k}deg`);
      });
      el.addEventListener('pointerleave', () => { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); });
    });
    const does = $('[data-does]');
    if (does) {
      const fl = $('[data-does-float]', does), im = $('img', fl);
      let fx = 0, fy = 0, tx = 0, ty = 0, on = false;
      im.addEventListener('error', () => { im.style.visibility = 'hidden'; });
      im.addEventListener('load', () => { im.style.visibility = ''; });
      $$('.does__item', does).forEach((it) => it.addEventListener('pointerenter', () => { im.src = it.dataset.doesImg; does.classList.add('is-hover'); on = true; }));
      does.addEventListener('pointerleave', () => { does.classList.remove('is-hover'); on = false; });
      does.addEventListener('pointermove', (e) => { const r = does.getBoundingClientRect(); tx = e.clientX - r.left + 30; ty = e.clientY - r.top - 170; });
      const follow = () => {
        if (on) { const vx = tx - fx; fx = lerp(fx, tx, 0.14); fy = lerp(fy, ty, 0.14);
          fl.style.setProperty('--fx', `${fx.toFixed(1)}px`); fl.style.setProperty('--fy', `${fy.toFixed(1)}px`); fl.style.setProperty('--fr', `${clamp(vx * 0.05, -8, 8).toFixed(2)}deg`); }
        requestAnimationFrame(follow);
      };
      follow();
    }
  }

  // ── Galería: filtros y visor ──
  const grid = $('[data-grid]');
  if (grid) {
    const tiles = $$('.tile', grid), filters = $$('[data-filter]');
    const apply = (f) => {
      filters.forEach((b) => b.setAttribute('aria-pressed', b.dataset.filter === f));
      tiles.forEach((t) => { t.hidden = f !== 'all' && t.dataset.cat !== f; t.classList.add('in'); });
      if (lenis) lenis.resize();
    };
    filters.forEach((b) => b.addEventListener('click', () => {
      if (document.startViewTransition && !reduce) document.startViewTransition(() => apply(b.dataset.filter));
      else apply(b.dataset.filter);
    }));

    const lb = $('[data-lb]');
    if (lb && lb.showModal) {
      const frame = $('[data-lb-frame]', lb), cap = $('[data-lb-cap]', lb), waBtn = $('[data-lb-wa]', lb), stage = $('[data-lb-stage]', lb);
      let idx = 0, list = [];
      const show = (i) => {
        idx = (i + list.length) % list.length;
        const t = list[idx], img0 = $('img', t), img = img0 && img0.naturalWidth ? img0 : null;
        frame.innerHTML = img
          ? `<img src="${(img.currentSrc || img.src).replace(/-s\.webp$/, "-l.webp")}" alt="${img.alt}" style="width:100%;height:100%;object-fit:contain">`
          : `<div class="ph ph--${t.dataset.tone} in"><span class="ph__gloss"></span></div>`;
        frame.classList.remove('swap'); void frame.offsetWidth; frame.classList.add('swap');
        cap.textContent = `${t.dataset.ref} · ${t.dataset.name} · ${idx + 1} de ${list.length}`;
        waBtn.href = wa(`Hola Edith, me gustaría un diseño como el de la foto ${t.dataset.ref} (${t.dataset.name}) de tu galería.`);
      };
      tiles.forEach((t) => t.addEventListener('click', () => { list = tiles.filter((x) => !x.hidden); lb.showModal(); lock(true); show(list.indexOf(t)); }));
      $('[data-lb-close]', lb).addEventListener('click', () => lb.close());
      lb.addEventListener('close', () => lock(false));
      $('[data-lb-prev]', lb).addEventListener('click', () => show(idx - 1));
      $('[data-lb-next]', lb).addEventListener('click', () => show(idx + 1));
      lb.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') show(idx + 1); if (e.key === 'ArrowLeft') show(idx - 1); });
      let sx = null;
      stage.addEventListener('pointerdown', (e) => { sx = e.clientX; });
      stage.addEventListener('pointermove', (e) => { if (sx !== null) frame.style.setProperty('--dx', `${(e.clientX - sx) * 0.6}px`); });
      const end = (e) => {
        if (sx === null) return;
        const dx = e.clientX - sx; sx = null; frame.style.setProperty('--dx', '0px');
        if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1));
      };
      stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end); stage.addEventListener('pointerleave', end);
    }
  }

  // ── Antes / después ──
  $$('[data-ba]').forEach((ba) => {
    const r = $('input', ba);
    const set = () => ba.style.setProperty('--pos', `${r.value}%`);
    r.addEventListener('input', set); set();
  });

  // ── Formularios que se envían por WhatsApp ──
  $$('[data-wa-form]').forEach((form) => {
    const send = $('[data-wa-send]', form), fields = $$('input, select, textarea', form);
    const build = () => {
      const lines = fields.filter((f) => f.value.trim()).map((f) => `${f.name}: ${f.value.trim()}`);
      send.href = wa(`${form.dataset.waForm}\n${lines.join('\n')}`);
    };
    form.addEventListener('input', build); build();
    form.addEventListener('submit', (e) => e.preventDefault());
    send.addEventListener('click', (e) => {
      let bad = null;
      fields.forEach((f) => {
        const err = f.parentNode.querySelector('.err');
        const invalid = f.required && !f.value.trim();
        f.setAttribute('aria-invalid', invalid);
        if (err) err.textContent = invalid ? `Escribe tu ${f.name.toLowerCase()} para que Edith pueda responderte.` : '';
        if (invalid && !bad) bad = f;
      });
      if (bad) { e.preventDefault(); e.stopPropagation(); bad.focus(); }
    }, true);
  });

  // ── Mapa: solo se carga si la persona lo pide ──
  const map = $('[data-map]');
  if (map) {
    const isLive = /(^|\.)creova\.es$|^localhost$|^127\./.test(location.hostname);
    $('[data-map-load]', map).addEventListener('click', (e) => {
      if (!isLive) { $('[data-map-note]', map).textContent = 'El mapa interactivo se activa en harmonia.creova.es. En esta vista previa usa «Cómo llegar».'; return; }
      const f = document.createElement('iframe');
      f.title = 'Mapa de Harmonia Studio en Google Maps'; f.loading = 'lazy'; f.referrerPolicy = 'no-referrer-when-downgrade';
      f.src = `https://www.google.com/maps?q=${map.dataset.q}&z=16&output=embed`;
      map.prepend(f); $('.map__art', map).remove(); e.currentTarget.remove(); $('[data-map-note]', map).remove();
    });
  }
})();
