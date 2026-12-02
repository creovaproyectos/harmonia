/* Harmonia Studio · portada. Scroll nativo + un solo bucle rAF que solo corre cuando hay movimiento. */
(() => {
  const d = document, root = d.documentElement, W = window;
  const $$ = (s, c = d) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  /* Fotos: aparecen con fundido al cargar; nunca se quedan invisibles */
  const show = (img) => img.classList.add('ok');
  $$('.ph img').forEach((img) => {
    if (img.complete && img.naturalWidth) show(img);
    else { img.addEventListener('load', () => show(img), { once: true }); img.addEventListener('error', () => show(img), { once: true }); }
  });
  setTimeout(() => $$('.ph img').forEach(show), 6000);

  /* Revelado al bajar, con seguro: si el observador no responde, todo visible */
  const rv = $$('[data-r]');
  if ('IntersectionObserver' in W) {
    let alive = false;
    const io = new IntersectionObserver((es) => {
      alive = true;
      es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    root.classList.add('rv');
    rv.forEach((el) => io.observe(el));
    setTimeout(() => { if (!alive) { root.classList.remove('rv'); } }, 1500);
  }

  /* Color de fondo por sección */
  const secs = $$('[data-sec]');
  const setTheme = (s) => {
    root.style.setProperty('--bg', s.dataset.bg); root.style.setProperty('--fg', s.dataset.fg);
    const m = d.querySelector('meta[name=theme-color]'); if (m) m.content = s.dataset.bg;
  };
  if (secs[0]) setTheme(secs[0]);

  /* Vídeos: se reproducen solos cuando se ven */
  const vids = $$('video[data-auto]');
  if ('IntersectionObserver' in W) {
    const vio = new IntersectionObserver((es) => es.forEach((e) => {
      const v = e.target;
      if (e.isIntersecting) { if (v.preload === 'none') v.preload = 'auto'; const p = v.play(); if (p && p.catch) p.catch(() => {}); }
      else v.pause();
    }), { rootMargin: '200px 0px' });
    vids.forEach((v) => vio.observe(v));
  }

  /* Medidas (se recalculan al cambiar tamaño) */
  let vh = innerHeight, vw = innerWidth, M = [];
  const top = (el) => { let y = 0; while (el) { y += el.offsetTop; el = el.offsetParent; } return y; };
  const measure = () => {
    vh = innerHeight; vw = innerWidth;
    M = secs.map((s) => ({ s, t: top(s), h: s.offsetHeight }));
    rows.forEach((r) => { r.t = top(r.el); r.w = r.track.scrollWidth; });
    pars.forEach((p) => { p.t = top(p.el); p.h = p.el.offsetHeight; });
    words.forEach((w) => { w.t = top(w.el); w.h = w.el.offsetHeight; });
    endT = endSec ? top(endSec) : 1e9;
  };

  const rows = $$('[data-row]').map((el) => ({ el, track: el.firstElementChild, dir: +el.dataset.row, sp: +el.dataset.speed }));
  const pars = $$('[data-par]').map((el) => ({ el, k: +el.dataset.par }));
  const words = $$('[data-words]').map((el) => ({ el, list: $$('.w>span', el), t: 0, h: 0 }));
  const heroFig = d.querySelector('[data-hero-fig]');
  const hw = $$('[data-hname]').map((el) => ({ el, ch: $$('.ch', el) }));
  const glow = d.querySelector('.hero__glow');
  const hScript = d.querySelector('[data-hero-script]');
  const endSec = d.querySelector('.end');
  let endT = 1e9;

  /* Frase que te acompaña: cambia en cada sección */
  const wh = d.querySelector('[data-whisper]'), whT = d.querySelector('[data-whisper-t]');
  const PHR = [
    '¿Cuándo fue la última vez que te miraste las manos y te encantaron?',
    'Te mereces una hora solo para ti.',
    'Tus manos hablan de ti antes que tú.',
    'No es solo una manicura: es tu momento.',
    'Unas uñas bonitas duran semanas. La sensación, mucho más.',
    '¿Y si hoy fuera el día de cuidarte?',
    'Imagina salir de aquí mirándote las manos cada cinco minutos.',
    'La agenda de Edith se llena rápido. Reserva con tiempo.',
    'Tú cuidas de todo. ¿Quién cuida de ti?',
  ];
  // Una frase cada 30 s, visible 7 s; se puede cerrar y no vuelve
  let phI = 0, zone = false, started = false, stopW = false, hideT = 0;
  const pop = () => {
    if (!wh || stopW || !zone || d.hidden) return;
    whT.textContent = PHR[phI]; phI = (phI + 1) % PHR.length;
    wh.classList.add('on'); clearTimeout(hideT);
    hideT = setTimeout(() => wh.classList.remove('on'), 7000);
  };
  const wx = d.querySelector('[data-whisper-x]');
  if (wx) wx.addEventListener('click', () => { stopW = true; wh.classList.remove('on'); });
  const bar = d.querySelector('[data-progress]');
  const nav = d.querySelector('[data-nav]');

  let sy = scrollY, last = sy, vel = 0, mx = 0, my = 0, tmx = 0, tmy = 0, running = false, curSec = null, lastY = sy;

  const frame = () => {
    sy = scrollY;
    const dv = sy - last; last = sy;
    vel = lerp(vel, dv, 0.12);
    mx = lerp(mx, tmx, 0.08); my = lerp(my, tmy, 0.08);
    const max = Math.max(1, d.documentElement.scrollHeight - vh);
    if (bar) bar.style.transform = `scaleX(${sy / max})`;

    // sección activa → color
    const mid = sy + vh * 0.5;
    for (const m of M) if (mid >= m.t && mid < m.t + m.h) { if (curSec !== m.s) { curSec = m.s; setTheme(m.s); } break; }
    // frase: aparece tras la portada y se retira al llegar al cierre
    if (wh) {
      zone = sy > vh * 0.55 && sy + vh * 0.6 < endT && root.style.overflow !== 'hidden';
      if (!zone) wh.classList.remove('on');
      else if (!started) { started = true; setTimeout(pop, 2500); setInterval(pop, 30000); }
    }

    if (!reduce) {
      // portada: Edith sube y reacciona al ratón; las fotos flotan a distintas profundidades
      const hp = clamp(sy / vh, 0, 1.2);
      if (sy < vh * 1.3) {
        // Edith: reacciona al ratón y se acerca un poco al bajar
        if (heroFig) {
          // Edith se convierte en una foto: se encoge, se recorta con esquinas redondas y aparece el fondo de la tarjeta
          const q = clamp(hp * 1.25);
          heroFig.style.translate = `${mx * -16}px ${q * vh * 0.06 + my * -10}px`;
          heroFig.style.scale = `${1 - q * 0.32}`;
          heroFig.style.clipPath = q > 0.01 ? `inset(${q * 4}% ${-q * 22}% ${q * 3}% ${-q * 22}% round ${q * 36}px)` : '';
          heroFig.style.setProperty('--card', q.toFixed(3));
        }
        // EDITH: las letras se abren como un abanico y suben detrás de ella
        if (hw[0]) {
          const n = hw[0].ch.length;
          hw[0].ch.forEach((c, i) => { const k = i - (n - 1) / 2; c.style.translate = `${k * hp * 7 + mx * k * 0.6}vw ${-hp * 14 - Math.abs(k) * hp * 5}vh`; c.style.rotate = `${k * hp * 4}deg`; });
          hw[0].el.style.opacity = (1 - hp * 0.55).toFixed(3);
        }
        // SILVA: el contorno se rellena y las letras se abren dejando ver a Edith
        if (hw[1]) {
          const n = hw[1].ch.length;
          hw[1].el.style.color = `rgba(122,15,43,${clamp(hp * 3 - 0.15).toFixed(3)})`;
          hw[1].ch.forEach((c, i) => { const k = i - (n - 1) / 2; c.style.translate = `${k * hp * 7 - mx * k * 0.4}vw ${-hp * 6 + Math.abs(k) * hp * 3}vh`; c.style.rotate = `${-k * hp * 3}deg`; });
        }
        if (glow) { glow.style.scale = `${1 + hp * 0.6}`; glow.style.opacity = (1 - hp * 0.7).toFixed(3); }
        if (hScript) hScript.style.translate = `${mx * 40}px ${my * 20 - hp * 160}px`;
      }
      // filas del portafolio se deslizan al bajar
      rows.forEach((r) => {
        if (sy + vh < r.t - 200 || sy > r.t + 600) return;
        const p = (sy + vh - r.t) / (vh + 400);
        const span = Math.max(0, r.w - vw);
        const x = r.dir < 0 ? -p * span * r.sp * 1.6 : -span * 0.55 + p * span * r.sp * 1.6;
        r.track.style.transform = `translate3d(${x}px,0,0)`;
      });
      // parallax suave
      pars.forEach((p) => {
        if (sy + vh < p.t - 100 || sy > p.t + p.h + 100) return;
        const c = (p.t + p.h / 2 - (sy + vh / 2));
        p.el.style.translate = `0 ${c * p.k}px`;
      });
      // cintas: avanzan solas y aceleran con la velocidad del scroll
      // manifiesto: las palabras se encienden al bajar
      words.forEach((W) => {
        if (!W.list.length || sy + vh < W.t || sy > W.t + W.h) return;
        const p = clamp((sy + vh * 0.78 - W.t) / (W.h + vh * 0.25));
        const n = W.list.length;
        W.list.forEach((w, i) => { w.style.setProperty('--o', (0.15 + 0.85 * clamp(p * n * 1.15 - i)).toFixed(3)); });
      });
    } else words.forEach((W) => W.list.forEach((w) => w.style.setProperty('--o', 1)));

    // barra se esconde al bajar y vuelve al subir
    if (nav) { if (sy > vh * 0.6 && sy > lastY + 4) nav.classList.add('is-hidden'); else if (sy < lastY - 4 || sy < vh * 0.6) nav.classList.remove('is-hidden'); }
    lastY = sy;

    const moving = Math.abs(vel) > 0.05 || Math.abs(mx - tmx) > 0.001 || Math.abs(my - tmy) > 0.001;
    if (moving) requestAnimationFrame(frame); else running = false;
  };
  const kick = () => { if (!running) { running = true; requestAnimationFrame(frame); } };

  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', () => { measure(); kick(); });
  if (fine) addEventListener('pointermove', (e) => { tmx = e.clientX / vw - 0.5; tmy = e.clientY / vh - 0.5; kick(); }, { passive: true });
  measure();
  addEventListener('load', () => { measure(); kick(); });
  kick();

  /* Contadores */
  if ('IntersectionObserver' in W) {
    const cio = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return; cio.unobserve(e.target);
      const el = e.target, to = +el.dataset.count, dec = +(el.dataset.dec || 0), t0 = performance.now();
      const step = (t) => { const p = clamp((t - t0) / 1600), v = to * (1 - Math.pow(1 - p, 3)); el.textContent = v.toLocaleString('es-ES', { minimumFractionDigits: dec, maximumFractionDigits: dec }); if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }), { threshold: 0.6 });
    $$('[data-count]').forEach((el) => cio.observe(el));
  }

  /* Botones magnéticos */
  if (fine && !reduce) $$('[data-mag]').forEach((b) => {
    b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.22}px, ${(e.clientY - r.top - r.height / 2) * 0.3}px)`; });
    b.addEventListener('pointerleave', () => { b.style.transform = ''; });
  });

  /* Vídeos: inclinación 3D con el ratón */
  if (fine && !reduce) $$('[data-tilt]').forEach((c) => {
    const inn = c.firstElementChild;
    c.addEventListener('pointermove', (e) => { const r = c.getBoundingClientRect(); inn.style.setProperty('--ry', ((e.clientX - r.left) / r.width - 0.5) * 16 + 'deg'); inn.style.setProperty('--rx', -((e.clientY - r.top) / r.height - 0.5) * 12 + 'deg'); });
    c.addEventListener('pointerleave', () => { inn.style.setProperty('--ry', '0deg'); inn.style.setProperty('--rx', '0deg'); });
  });

  /* Servicios: la foto sigue al ratón */
  const fol = d.querySelector('[data-follow-img]');
  if (fol && fine) {
    const img = fol.querySelector('img'); let fx = 0, fy = 0, tx = 0, ty = 0, on = false, raf = 0, rot = 0;
    const loop = () => { const ox = fx; fx = lerp(fx, tx, 0.16); fy = lerp(fy, ty, 0.16); rot = lerp(rot, (fx - ox) * 0.6, 0.2); fol.style.transform = `translate3d(${fx}px,${fy}px,0) translate(-50%,-50%) rotate(${clamp(rot, -14, 14)}deg) scale(${on ? 1 : 0.6})`; raf = on || Math.abs(fx - tx) > 0.5 ? requestAnimationFrame(loop) : 0; };
    $$('[data-follow]').forEach((row) => {
      row.addEventListener('pointerenter', (e) => { if (!on) { fx = tx = e.clientX; fy = ty = e.clientY; } img.src = row.dataset.follow; on = true; fol.classList.add('on'); if (!raf) raf = requestAnimationFrame(loop); });
      row.addEventListener('pointermove', (e) => { tx = e.clientX; ty = e.clientY; });
    });
    $$('[data-follow-list]').forEach((l) => l.addEventListener('pointerleave', () => { on = false; fol.classList.remove('on'); }));
    addEventListener('scroll', () => { if (on) { on = false; fol.classList.remove('on'); } }, { passive: true });
  }

  /* Arrastrar filas horizontales con el ratón */
  $$('[data-drag]').forEach((el) => {
    let down = false, x0 = 0, s0 = 0, moved = 0;
    el.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; down = true; moved = 0; x0 = e.clientX; s0 = el.scrollLeft; });
    addEventListener('pointermove', (e) => { if (!down) return; const dx = e.clientX - x0; moved = Math.max(moved, Math.abs(dx)); if (moved > 5) el.classList.add('is-drag'); el.scrollLeft = s0 - dx; });
    addEventListener('pointerup', () => { down = false; setTimeout(() => el.classList.remove('is-drag'), 0); });
    el.addEventListener('click', (e) => { if (moved > 5) { e.preventDefault(); e.stopPropagation(); } }, true);
  });

  /* Menú */
  const menu = d.querySelector('[data-menu]'), mOpen = d.querySelector('[data-menu-open]');
  if (menu) {
    const mImg = menu.querySelector('[data-menu-img]');
    $$('.menu__links a', menu).forEach((a, i) => { a.style.setProperty('--i', i); a.addEventListener('pointerenter', () => { if (mImg) { mImg.style.opacity = 0; setTimeout(() => { mImg.src = a.dataset.img; mImg.style.opacity = 1; }, 150); } }); });
    const close = () => { menu.classList.remove('is-open'); menu.hidden = true; mOpen.setAttribute('aria-expanded', 'false'); root.style.overflow = ''; mOpen.focus(); };
    mOpen.addEventListener('click', () => { menu.hidden = false; requestAnimationFrame(() => menu.classList.add('is-open')); mOpen.setAttribute('aria-expanded', 'true'); root.style.overflow = 'hidden'; menu.querySelector('[data-menu-close]').focus(); });
    menu.querySelector('[data-menu-close]').addEventListener('click', close);
    d.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) close(); });
  }

  /* Visor de fotos y vídeos */
  const lb = d.querySelector('[data-lbox]');
  if (lb) {
    const stage = lb.querySelector('[data-lb-stage]'), num = lb.querySelector('[data-lb-n]');
    let list = [], idx = 0, opener = null;
    const render = () => {
      const it = list[idx];
      stage.innerHTML = it.video ? `<video src="${it.video}" autoplay loop muted playsinline controls></video>` : `<img src="${it.src}" alt="${it.alt || ''}">`;
      num.textContent = list.length > 1 ? `${idx + 1} / ${list.length}` : '';
      const n = list[(idx + 1) % list.length]; if (n && n.src) { const p = new Image(); p.src = n.src; }
    };
    const open = (l, i, el) => { list = l; idx = i; opener = el; lb.hidden = false; root.style.overflow = 'hidden'; render(); lb.querySelector('[data-lb-close]').focus(); };
    const close = () => { lb.hidden = true; stage.innerHTML = ''; root.style.overflow = ''; if (opener) opener.focus(); };
    const go = (k) => { idx = (idx + k + list.length) % list.length; render(); };
    $$('[data-lb]').forEach((t) => t.addEventListener('click', () => {
      const group = $$(`[data-lb="${t.dataset.lb}"]`);
      const l = group.map((g) => { const f = g.querySelector('.ph'); return { src: f.dataset.full, alt: f.dataset.alt }; });
      open(l, group.indexOf(t), t);
    }));
    const vlist = $$('[data-video]');
    vlist.forEach((v, i) => v.addEventListener('click', () => open(vlist.map((x) => ({ video: x.dataset.video })), i, v)));
    lb.querySelector('[data-lb-close]').addEventListener('click', close);
    lb.querySelector('[data-lb-prev]').addEventListener('click', () => go(-1));
    lb.querySelector('[data-lb-next]').addEventListener('click', () => go(1));
    lb.addEventListener('click', (e) => { if (e.target === lb || e.target === stage) close(); });
    d.addEventListener('keydown', (e) => { if (lb.hidden) return; if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); });
    let sx = 0; lb.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', (e) => { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); });
  }
})();

/* Filtros del portafolio */
(() => {
  const chips = [...document.querySelectorAll('[data-f]')];
  if (!chips.length) return;
  const tiles = [...document.querySelectorAll('.tile--m')];
  chips.forEach((c) => c.addEventListener('click', () => {
    const f = c.dataset.f;
    chips.forEach((x) => x.setAttribute('aria-pressed', String(x === c)));
    tiles.forEach((t) => { const on = f === 'all' || t.dataset.cat === f; t.hidden = !on; if (on) { t.dataset.lb = 'all'; t.classList.add('in'); } else t.dataset.lb = 'off'; });
    window.dispatchEvent(new Event('resize'));
  }));
})();

/* Fotos líquidas: al pasar el ratón la foto ondula como agua (WebGL). Solo escritorio; si falla, no pasa nada. */
(() => {
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!fine || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = document.createElement('canvas'); cv.className = 'liquid'; cv.setAttribute('aria-hidden', 'true');
  let gl; try { gl = cv.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: false }); } catch (e) { gl = null; }
  if (!gl) return;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}'));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `precision mediump float;varying vec2 v;uniform sampler2D t;uniform vec2 m;uniform float s,k,ea,ia;
vec2 cov(vec2 u){if(ea>ia)u.y=(u.y-.5)*(ia/ea)+.5;else u.x=(u.x-.5)*(ea/ia)+.5;return u;}
void main(){vec2 u=v;vec2 d=u-m;d.x*=ea;float r=length(d);
float w=sin(r*26.-k*4.)*.014*s*smoothstep(.6,0.,r);
vec2 n=normalize(d+1e-5);n.x/=ea;u+=n*w+vec2(sin(u.y*9.+k*1.6),cos(u.x*9.+k*1.4))*.005*s;
float a=.004*s;gl_FragColor=vec4(texture2D(t,cov(u+n*a)).r,texture2D(t,cov(u)).g,texture2D(t,cov(u-n*a)).b,1.);}`));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const pl = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(pl); gl.vertexAttribPointer(pl, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(pr, n); const uM = U('m'), uS = U('s'), uK = U('k'), uEa = U('ea'), uIa = U('ia');
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((p) => gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  let host = null, img = null, s = 0, ts = 0, mx = .5, my = .5, tmx = .5, tmy = .5, raf = 0, t0 = performance.now();
  const draw = () => {
    s += (ts - s) * 0.08; mx += (tmx - mx) * 0.15; my += (tmy - my) * 0.15;
    gl.uniform2f(uM, mx, my); gl.uniform1f(uS, s); gl.uniform1f(uK, (performance.now() - t0) / 1000);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (ts === 0 && s < 0.02) { cv.classList.remove('on'); raf = 0; setTimeout(() => { if (!cv.classList.contains('on') && cv.parentNode) cv.remove(); }, 350); return; }
    raf = requestAnimationFrame(draw);
  };
  const enter = (ph, e) => {
    const im = ph.querySelector('img'); if (!im || !im.complete || !im.naturalWidth) return;
    const r = ph.getBoundingClientRect(); if (!r.width) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); gl.viewport(0, 0, cv.width, cv.height);
    if (img !== im) { try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); } catch (err) { return; } img = im; }
    gl.uniform1f(uEa, r.width / r.height); gl.uniform1f(uIa, im.naturalWidth / im.naturalHeight);
    host = ph; mx = tmx = (e.clientX - r.left) / r.width; my = tmy = 1 - (e.clientY - r.top) / r.height;
    if (cv.parentNode !== ph) { s = 0; ph.appendChild(cv); }
    ts = 1; if (!raf) raf = requestAnimationFrame(draw);
    requestAnimationFrame(() => cv.classList.add('on'));
  };
  document.querySelectorAll('.tile .ph').forEach((ph) => {
    ph.addEventListener('pointerenter', (e) => enter(ph, e));
    ph.addEventListener('pointermove', (e) => { if (host !== ph) return; const r = ph.getBoundingClientRect(); tmx = (e.clientX - r.left) / r.width; tmy = 1 - (e.clientY - r.top) / r.height; });
    ph.addEventListener('pointerleave', () => { if (host === ph) ts = 0; });
  });
})();
