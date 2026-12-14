// Da Lino — общий скрипт: Lenis + motion-kit, фирменный эффект «Lievitare» (буквы поднимаются как тесто + облачко муки),
// шапка «Rail» (боны-ссылки на рейке, мазок соуса = прогресс), меню-бон, шторка «Comanda» между страницами, курсор «Pallina»,
// прелоадер «Scatola chiusa» (честный счёт), главная (фильм, 3D «La Scatola», deeg, конструктор, цифры-табло, рейка отзывов, портал afhalen, карта+часы),
// kaart (Flip-фильтр, корзина-бон → bel / kopieer, 3D idle), over (карта Taranto→Den Bosch, табло FC), bezoek (двери, колода), ?demo=1.
import { MK } from '/assets/vendor/motion-kit.js';
const D = window.LINO || {}; window.LINO = D;
const g = window.gsap, ST = window.ScrollTrigger;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOB = matchMedia('(max-width: 900px)').matches;
const FINE = matchMedia('(pointer: fine)').matches;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const page = document.body.dataset.page;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ss = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const QP = new URLSearchParams(location.search), DEMO = QP.get('demo') === '1';
[window.ScrambleTextPlugin, window.DrawSVGPlugin, window.MotionPathPlugin, window.Flip, window.SplitText].forEach(p => p && g.registerPlugin(p));
setTimeout(() => document.documentElement.classList.add('lv-safe'), 5000);

// ---------- «Lievitare»: буквы поднимаются как тесто ----------
function splitLv(el) {
  if (!el || el._sp) return el && el._sp;
  if (!window.SplitText) return null;
  const sp = el._sp = new SplitText(el, { type: 'words,chars', wordsClass: 'lw', charsClass: 'lc' });
  sp.chars.forEach(c => { if (c.closest('em')) c.classList.add('lc-em'); });
  return sp;
}
function puff(el) {
  if (RM || !el) return;
  const r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
  const cv = document.createElement('canvas'), W = Math.min(innerWidth, r.width + 120), H = 160, dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = W * dpr; cv.height = H * dpr; Object.assign(cv.style, { position: 'fixed', left: (r.left - 60) + 'px', top: (r.top - H * .55) + 'px', width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: 50 });
  document.body.append(cv); const x = cv.getContext('2d'); x.scale(dpr, dpr);
  const col = getComputedStyle(el).color.includes('22, 21, 15') ? '255,253,247' : '255,253,247';
  const P = Array.from({ length: 46 }, () => ({ x: 60 + Math.random() * (W - 120), y: H * .7 + Math.random() * 20, vx: (Math.random() - .5) * 30, vy: -20 - Math.random() * 60, r: 1 + Math.random() * 2.6, a: .5 + Math.random() * .4 }));
  const t0 = performance.now();
  (function tick(now) { const t = (now - t0) / 1000; x.clearRect(0, 0, W, H);
    P.forEach(p => { const k = Math.min(t, 1.8); const px = p.x + p.vx * k, py = p.y + p.vy * k + 34 * k * k; x.fillStyle = `rgba(${col},${(p.a * (1 - t / 1.8)).toFixed(3)})`; x.beginPath(); x.arc(px, py, p.r, 0, 7); x.fill(); });
    if (t < 1.8) requestAnimationFrame(tick); else cv.remove(); })(t0);
}
function lift(el, d = 0) {
  if (!el) return;
  el.classList.add('lv-on');
  if (RM) return;
  const sp = splitLv(el); if (!sp) return;
  const plain = sp.chars.filter(c => !c.classList.contains('lc-em')), ems = sp.chars.filter(c => c.classList.contains('lc-em'));
  g.killTweensOf(sp.chars);
  const tl = g.timeline({ delay: d });
  tl.fromTo(plain, { scaleY: .55, '--s': 100, '--w': 300, opacity: 0, yPercent: 8 }, { scaleY: 1, '--s': 40, '--w': 800, opacity: 1, yPercent: 0, duration: .9, ease: 'back.out(1.4)', stagger: .035 }, 0);
  if (ems.length) tl.fromTo(ems, { scaleY: .55, '--s': 100, '--w': 300, opacity: 0, rotation: 7, y: -14 }, { scaleY: 1, '--s': 100, '--w': 500, opacity: 1, rotation: 0, y: 0, duration: 1, ease: 'back.out(1.6)', stagger: .03 }, Math.min(.6, plain.length * .035) + .05);
  tl.add(() => puff(el), .15);
}
D.lift = lift;
function flipText(el, str) {
  if (!el) return;
  if (RM || !window.ScrambleTextPlugin) { el.textContent = str; return; }
  g.to(el, { duration: .7, scrambleText: { text: str, chars: '0123456789', speed: .9, revealDelay: .15 }, overwrite: true });
}
D.flipText = flipText;

// ---------- шапка «Rail» + меню ----------
function header() {
  const hd = $('[data-hd]'), btn = $('.hd-menu'), mm = $('#mm'); if (!hd) return;
  const darkSel = '.ch,.ph,.sc,.qs,.af,.ofc,.ore,.zr,.zd,.cf,.ft,.nf,.ks';
  let lastY = 0;
  const upd = () => {
    const y = scrollY, h = document.documentElement.scrollHeight - innerHeight;
    hd.classList.toggle('is-solid', y > 30 && !document.body.classList.contains('in-film'));
    const el = document.elementsFromPoint(innerWidth / 2, 70).find(e => !e.closest('.hd,.mm,.cm,.pallina')); const sec = el && el.closest('section,footer,.pre');
    let dark = page === 'home' || !!(sec && sec.matches(darkSel));
    hd.classList.toggle('is-dark', dark);
    hd.style.setProperty('--sp', h > 0 ? (y / h).toFixed(4) : 0);
    lastY = y;
  };
  addEventListener('scroll', upd, { passive: true }); upd(); setTimeout(upd, 600);
  const toggle = open => { mm.classList.toggle('is-open', open); btn.setAttribute('aria-expanded', open); mm.setAttribute('aria-hidden', !open); btn.querySelector('span').textContent = open ? D.close : D.menu;
    if (open && MK.lenis) MK.lenis.stop(); else if (MK.lenis) MK.lenis.start(); };
  if (btn) btn.addEventListener('click', () => toggle(!mm.classList.contains('is-open')));
  if (mm) mm.addEventListener('click', e => { if (e.target === mm) toggle(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && mm && mm.classList.contains('is-open')) toggle(false); });
}

// ---------- шторка «Comanda» ----------
function amsTime() { try { return new Intl.DateTimeFormat('nl-NL', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Amsterdam' }).format(new Date()); } catch (e) { return '16:00'; } }
function pageKey(href) { const u = new URL(href, location.href).pathname; for (const [k, arr] of Object.entries(D.paths || {})) if (arr.includes(u)) return k; return 'home'; }
function comanda() {
  // три варианта шторки: «bon» (бон по рейке, по умолчанию), «lint» (/over/: длинная лента-бон 1969 → 1996 едет вбок), «deur» (/bezoek/: створки двери траттории)
  const cm = $('.cm'), bon = $('.cm-bon'), typ = $('[data-cm-type]'), stamp = $('.cm-stamp'), plate = $('[data-cm-plate]'), dl = $('.cm-dl'), dr = $('.cm-dr'); if (!cm) return;
  const html = document.documentElement;
  const clean = () => { cm.classList.remove('is-on'); html.classList.remove('cm-in', 'cmv-bon', 'cmv-lint', 'cmv-deur'); g.set([bon, dl, dr, plate], { clearProps: 'all' }); stamp.classList.remove('is-on'); };
  if (html.classList.contains('cm-in')) {
    let txt = '', v = 'bon'; try { txt = sessionStorage.getItem('lino-cm') || ''; v = sessionStorage.getItem('lino-cmv') || 'bon'; sessionStorage.removeItem('lino-cm'); sessionStorage.removeItem('lino-cmv'); } catch (e) {}
    if (v === 'deur') plate.textContent = txt; else { typ.textContent = txt; stamp.classList.add('is-on'); }
    cm.classList.add('is-on');
    const go = () => {
      if (RM) { g.to(cm, { opacity: 0, duration: .2, onComplete: () => { clean(); g.set(cm, { clearProps: 'opacity' }); } }); return; }
      const tl = g.timeline({ onComplete: clean });
      if (v === 'deur') tl.set([dl, dr], { x: 0, y: 0 }).to(plate, { opacity: 0, duration: .2 }).to(dl, { xPercent: -101, duration: .75, ease: 'power3.inOut' }, .1).to(dr, { xPercent: 101, duration: .75, ease: 'power3.inOut' }, .1);
      else if (v === 'lint') tl.set(bon, { x: 0, y: 0 }).to(bon, { xPercent: -104, rotation: -1, duration: .65, ease: 'power3.in' });
      else tl.set(bon, { x: 0, y: 0 }).to(bon, { rotation: -1.5, duration: .12, ease: 'power1.out' }).to(bon, { yPercent: -104, rotation: 2, duration: .6, ease: 'power3.in' });
    };
    setTimeout(go, 220);
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]'); if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    const h = a.getAttribute('href'); if (!h || h.startsWith('#') || /^(tel|mailto|https?):/.test(h) || a.target || a.hasAttribute('download')) return;
    const u = new URL(h, location.href); if (u.origin !== location.origin) return;
    if (u.pathname === location.pathname && u.hash) return;
    e.preventDefault();
    const pk = pageKey(u.href), v = pk === 'bezoek' ? 'deur' : pk === 'over' ? 'lint' : 'bon', t = amsTime();
    const txt = v === 'deur' ? `VENITE · ${D.cm.ore} ${t}\n${D.cm.pages[pk]}` : v === 'lint' ? `1969 → 1996\n${D.cm.table} — ${D.cm.ore} ${t} · ${D.cm.pages[pk]}` : `${D.cm.table} — ${D.cm.ore} ${t}\n1× ${D.cm.pages[pk] || 'DA LINO'}`;
    try { sessionStorage.setItem('lino-cm', txt); sessionStorage.setItem('lino-cmv', v); } catch (er) {}
    const nav = () => { location.href = u.href; };
    if (RM) { nav(); return; }
    cm.classList.add('is-on'); html.classList.add('cmv-' + v); typ.textContent = ''; plate.textContent = ''; stamp.classList.remove('is-on');
    const tl = g.timeline({ onComplete: nav }), o = { n: 0 }, out = v === 'deur' ? plate : typ;
    if (v === 'deur') tl.fromTo(dl, { x: 0, y: 0, xPercent: -101 }, { xPercent: 0, duration: .5, ease: 'power3.out' }).fromTo(dr, { x: 0, y: 0, xPercent: 101 }, { xPercent: 0, duration: .5, ease: 'power3.out' }, 0).fromTo(plate, { opacity: 0, scale: .9 }, { opacity: 1, scale: 1, duration: .2 });
    else if (v === 'lint') tl.fromTo(bon, { x: 0, y: 0, xPercent: 104, yPercent: 0 }, { xPercent: 0, duration: .5, ease: 'power3.out' });
    else tl.fromTo(bon, { x: 0, y: 0, yPercent: -104 }, { yPercent: 0, duration: .45, ease: 'power3.out' });
    tl.to(o, { n: txt.length, duration: .32, ease: 'none', onUpdate: () => { out.textContent = txt.slice(0, Math.round(o.n)); } });
    if (v !== 'deur') tl.add(() => stamp.classList.add('is-on'));
    tl.to({}, { duration: .22 });
    setTimeout(nav, 2500);
  });
  addEventListener('pageshow', e => { if (e.persisted) clean(); });
}

// ---------- курсор «Pallina» ----------
function cursor() {
  const c = $('.pallina'); if (!c || !FINE) return;
  const lbl = $('.pl-lbl', c), x = g.quickTo(c, 'x', { duration: .22, ease: 'power3' }), y = g.quickTo(c, 'y', { duration: .22, ease: 'power3' });
  addEventListener('pointermove', e => { x(e.clientX); y(e.clientY); }, { passive: true });
  addEventListener('pointerdown', () => c.classList.add('is-down')); addEventListener('pointerup', () => c.classList.remove('is-down'));
  D.cursorLabel = t => { lbl.textContent = t || ''; c.classList.toggle('has-lbl', !!t); };
  document.addEventListener('pointerover', e => {
    const t = e.target.closest('a,button,[data-c],.chip,.kk'), k = t && t.closest('[data-c]');
    c.classList.toggle('is-link', !!t);
    const kind = k ? k.dataset.c : null;
    c.classList.toggle('is-pizza', kind === 'bestel');
    D.cursorLabel(kind ? (D.cur[kind] || null) : null);
  });
}

// ---------- корзина (localStorage, без цен, ничего не отправляется) ----------
const store = {
  get() { try { const s = JSON.parse(localStorage.getItem('lino-cart')); return s && s.items ? s : { items: {} }; } catch (e) { return { items: {} }; } },
  set(s) { try { localStorage.setItem('lino-cart', JSON.stringify(s)); } catch (e) {} dispatchEvent(new Event('lino:cart')); },
};
const cartCount = () => Object.values(store.get().items).reduce((a, v) => a + (v || 0), 0);
function cartAdd(id, q = 1) { const s = store.get(); s.items[id] = Math.max(0, Math.min(30, (s.items[id] || 0) + q)); if (!s.items[id]) delete s.items[id]; store.set(s); }
function cartBadge(bump) {
  const c = cartCount();
  $$('[data-cart-n],[data-cart-n2]').forEach(n => n.textContent = c);
  const kb = $('#bon'); if (kb) kb.classList.toggle('has', c > 0 || location.hash === '#bon');
  const b = $('[data-cart-btn]'); if (!b) return; b.classList.toggle('has', c > 0);
  if (bump) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
}
function fly(from) {
  let b = MOB ? $('.kb-toggle') : $('[data-cart-btn]'); if (!b || b.offsetParent === null) b = $('[data-cart-btn]');
  if (!b || RM || !window.MotionPathPlugin) return cartBadge(true);
  const r0 = from.getBoundingClientRect(), r1 = b.getBoundingClientRect(), el = document.createElement('i'); el.className = 'fly'; document.body.append(el);
  const p0 = { x: r0.left + r0.width / 2, y: r0.top }, p2 = { x: r1.left + r1.width / 2, y: r1.top + r1.height / 2 };
  g.set(el, { x: p0.x, y: p0.y });
  g.to(el, { duration: .8, ease: 'power2.inOut', motionPath: { path: [p0, { x: (p0.x + p2.x) / 2, y: Math.min(p0.y, p2.y) - 160 }, p2], curviness: 1.3 }, rotation: 380, scale: .6,
    onComplete: () => { el.remove(); cartBadge(true); } });
}

// ---------- прелоадер «Scatola chiusa» ----------
function preloader(tasks) {
  const pre = $('[data-pre]'); if (!pre) return {};
  let seen = false; try { seen = sessionStorage.getItem('lino-pre') && !DEMO; } catch (e) {}
  if (seen || RM || QP.has('p') || QP.has('ch') || QP.has('skip') || location.hash) { pre.remove(); return {}; }
  try { sessionStorage.setItem('lino-pre', '1'); } catch (e) {}
  document.documentElement.style.overflow = 'hidden';
  const pn = $('[data-pn]', pre), bar = $('[data-pbar]', pre);
  let shown = 0, target = 0, done = false, skip = false; const t0 = performance.now();
  const prog = {}; const setP = (k, v) => { prog[k] = Math.max(prog[k] || 0, v); target = Object.entries(tasks).reduce((a, [kk, w]) => a + w * (prog[kk] || 0), 0); };
  const sk = () => { if (performance.now() - t0 > 1000) skip = true; };
  const evs = ['wheel', 'touchstart', 'keydown']; evs.forEach(ev => addEventListener(ev, sk, { passive: true }));
  return { setP, run: () => new Promise(res => {
    let last = performance.now();
    (function tick(now) {
      const dt = Math.min(1 / 30, (now - last) / 1000); last = now;
      shown = Math.min(target * 100, shown + dt * 110);
      pn.textContent = String(Math.round(shown)).padStart(3, '0'); bar.style.transform = `scaleX(${(shown / 100).toFixed(3)})`;
      if ((shown >= 99.5 || skip || now - t0 > 9000) && !done) {
        done = true; pn.textContent = '100'; bar.style.transform = 'scaleX(1)'; evs.forEach(ev => removeEventListener(ev, sk)); document.documentElement.style.overflow = '';
        pre.classList.add('is-done');
        setTimeout(() => pre.classList.add('is-open'), 380);
        setTimeout(() => pre.classList.add('is-tear'), 700);
        g.to(pre, { opacity: 0, duration: .4, delay: .95, ease: 'power2.out', onComplete: () => { pre.remove(); res(); } });
        return;
      }
      requestAnimationFrame(tick);
    })(last);
  }) };
}

// ---------- главная ----------
async function home() {
  const P = preloader({ fonts: .1, film: .6, three: .3 });   // ждём только шрифты, F01 + h01 и прогрев 3D
  document.fonts.ready.then(() => P.setP && P.setP('fonts', 1));
  // непрерывный Higgsfield-фильм: фиксированный холст, главы = секции [data-cine], у каждой свой переход
  const { initCine } = await import('/assets/js/cine.js');
  const stageEl = $('.sc-stage'), clock = $('[data-clock]'), chn = $('[data-chn]'), rl = $$('[data-rl]');
  const hudEl = $('.cine-hud .hud'), hudObs = $$('main h1, main h2, main .btn, main .sp-h, main .ps-h, main .fo-big'); let hudHit = false;
  const fim = new Image(); fim.onload = fim.onerror = () => P.setP && P.setP('film', .5); fim.src = innerWidth <= 760 ? D.cine.f.F01.m : D.cine.f.F01.d;
  const cine = initCine({ stage: $('.cine'), canvas: $('.cine-cv'), sections: $$('main [data-cine], footer[data-cine]'), D,
    onChapter: (c, ch) => {
      if (chn) chn.textContent = String(c + 1).padStart(2, '0');
      rl.forEach((e, k) => { e.classList.toggle('done', k < c); e.classList.toggle('now', k === c); });
      document.body.dataset.chap = ch.el.dataset.chap || '';
    },
    // часы ORE: монотонно по прогрессу (интерполяция между часами глав, шаг 1 мин); HUD гаснет, если под ним заголовок/кнопка
    onTick: (c, p) => {
      if (clock && D.clock[c]) { const m = s => { const [h, mm] = s.split(':'); return +h * 60 + +mm; }, a = m(D.clock[c]), b = D.clock[c + 1] ? m(D.clock[c + 1]) : a;
        const v = Math.round(a + (b - a) * p), txt = String(Math.floor(v / 60)).padStart(2, '0') + ':' + String(v % 60).padStart(2, '0');
        if (clock.textContent !== txt) clock.textContent = txt; }
      if (hudEl) { const hr = hudEl.getBoundingClientRect(); let hit = false;
        for (const e of hudObs) { const r = e.getBoundingClientRect(); if (r.width && r.bottom > hr.top - 8 && r.top < hr.bottom + 8 && r.left < hr.right + 12 && r.right > hr.left - 12 && getComputedStyle(e).opacity > .2) { hit = true; break; } }
        if (hit !== hudHit) { hudHit = hit; hudEl.classList.toggle('is-hid', hit); } }
    },
    onThree: (a, mask) => { if (!stageEl) return; stageEl.style.opacity = a.toFixed(3); stageEl.style.visibility = a > .002 ? 'visible' : 'hidden'; stageEl.style.pointerEvents = a > .9 ? 'auto' : 'none';
      const scv = $('.sc-cv', stageEl); if (scv) scv.style.clipPath = (mask > .001 && innerWidth > 760) ? `inset(${(63 * mask).toFixed(2)}% ${(35 * mask).toFixed(2)}% ${(19 * mask).toFixed(2)}% ${(34 * mask).toFixed(2)}% round ${(12 * mask).toFixed(1)}px)` : 'none';
      if (D.scatola) D.scatola.pause(a <= .002); } });
  cine.ready.then(() => P.setP && P.setP('film', 1));
  // 3D «La Scatola»
  const sec = $('#scatola'), cv = $('.sc-cv', sec), sb = $('[data-sb]', sec), sps = $$('[data-sp]', sec), labels = $$('.slabel', sec), pc = $('[data-pc]', sec), pl = $$('.sc-plist li', sec);
  let cur = 'intro', SCc = { T0: .36, TD: .085 };
  ST.create({ trigger: sec, start: 'top 70%', once: true, onEnter: () => lift($('[data-sp="intro"] .sp-h', sec), .1) });
  const onFrame = p => {
    if (sb) sb.style.transform = `scaleY(${p.toFixed(4)})`;
    const { T0, TD } = SCc;
    let n = 0;
    if (p > .27 && p < T0) n = Math.max(1, Math.min(7, Math.floor((p - .27) / .006) + 1));
    else if (p >= T0 && p < T0 + TD * 3) n = [2, 4, 5][Math.min(2, Math.floor((p - T0) / TD))];
    else if (p >= T0 + TD * 3) n = 7;
    if (pc && pc._v !== n) { pc._v = n; pc.textContent = String(n).padStart(2, '0'); pl.forEach((l, k) => l.classList.toggle('on', p >= T0 && p < T0 + TD * 3 ? k === n - 1 : k < n)); }
    const id = p < .05 ? 'intro' : p < .22 ? 'open' : p < T0 ? 'parts' : p < T0 + TD * 3 ? 't' + Math.min(2, Math.floor((p - T0) / TD)) : p < .85 ? 'cut' : 'end';
    if (id !== cur) { sps.forEach(e => e.classList.toggle('is-on', e.dataset.sp === id)); const on = sps.find(e => e.dataset.sp === id); if (on) lift($('.sp-h', on), .1); cur = id; }
  };
  import('/assets/js/scatola3d.js').then(m => { SCc = m.SC; return m.initScatola({ startPaused: true, matchSrc: D.cine && D.cine.f.F09 ? (innerWidth <= 760 ? D.cine.f.F09.m : D.cine.f.F09.d) : null, canvas: cv, mode: 'full', section: sec, labels, onFrame,
    onHover: on => D.cursorLabel && D.cursorLabel(on ? D.hover3d : null), onProgress: f => P.setP && P.setP('three', f) }); })
    .catch(err => { console.info('3D niet beschikbaar:', err.message); sec.classList.add('no3d'); P.setP && P.setP('three', 1);
      ST.create({ trigger: sec, start: 'top top', end: 'bottom bottom', onUpdate: st => onFrame(st.progress) }); })
    .then(api => { if (!api) return; D.scatola = api; const st = () => api.setStamp(['AFHALEN · ORE ' + amsTime(), '073 614 5578']); st(); setInterval(st, 30000); });
  if (P.run) await P.run();
  lift($('.hero-h'), .05);
  deeg(); builder(); cijfers(); gasten(); afhalen();
  chapters();
  const jump = (el, f) => { const y = el.getBoundingClientRect().top + scrollY + Math.max(0, el.offsetHeight - innerHeight) * clamp(+f); setTimeout(() => MK.lenis ? MK.lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y), 400); };
  if (QP.has('p')) jump(sec.parentElement.classList.contains('pin-spacer') ? sec.parentElement : sec, QP.get('p'));
  else if (QP.has('ch')) { const el = $('#' + QP.get('ch')); if (el) jump(el.parentElement.classList.contains('pin-spacer') ? el.parentElement : el, QP.get('f') || 0); }
  if (DEMO) demo();
}
// главы фильма: своя кинетика типографики поверх клипа
function chapters() {
  if (RM) return;
  const ring = $('.tm-ring'); if (ring) g.fromTo(ring, { '--rot': '-40deg', scale: .86, opacity: 0 }, { '--rot': '50deg', scale: 1, opacity: 1, ease: 'none', scrollTrigger: { trigger: '#tomaat', start: 'top 60%', end: 'bottom bottom', scrub: true } });
  const fo = $('.fo-big'); if (fo) g.fromTo(fo, { scale: 1.25, letterSpacing: '.08em', opacity: 0 }, { scale: 1, letterSpacing: '-.04em', opacity: 1, ease: 'power2.out', scrollTrigger: { trigger: '#forno', start: 'top 55%', end: 'top -40%', scrub: true } });
  const bv = $('.bd-v'); if (bv) g.fromTo(bv, { yPercent: 60, opacity: 0 }, { yPercent: -20, opacity: 1, ease: 'none', scrollTrigger: { trigger: '#bodem', start: 'top 50%', end: 'bottom bottom', scrub: true } });
  $$('.bd-notes li').forEach((li, i) => g.from(li, { x: 60, opacity: 0, duration: .7, delay: i * .12, ease: 'power3.out', scrollTrigger: { trigger: '#bodem', start: 'top 30%' } }));
  const ps = $('.ps-panel'); if (ps) g.from(ps, { xPercent: -100, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: '#pas', start: 'top 35%' } });
  const zc = $$('#zaal .cf-col'); if (zc.length) g.from(zc, { y: 80, opacity: 0, stagger: .12, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: '#zaal', start: 'top 25%' } });
}
// DEEG: буквы поднимаются скраб-скроллом + мука оседает от скорости
function deeg() {
  const s = $('#deeg'); if (!s) return;
  const words = $$('.dg-w', s);
  if (!RM && window.SplitText) {
    const chars = []; words.forEach(w => { const sp = new SplitText(w, { type: 'chars', charsClass: 'lc' }); chars.push(...sp.chars); });
    const it = chars.filter(c => c.closest('.dg-l:nth-child(3)')), pl = chars.filter(c => !it.includes(c));
    const tl = g.timeline({ scrollTrigger: { trigger: '.dg-txt', start: 'top 85%', end: 'bottom 40%', scrub: .6 } });
    tl.fromTo(pl, { scaleY: .5, '--s': 100, '--w': 300, opacity: .2 }, { scaleY: 1, '--s': 40, '--w': 800, opacity: 1, stagger: .05, ease: 'back.out(1.6)', duration: .6 }, 0)
      .fromTo(it, { scaleY: .5, '--s': 100, '--w': 300, opacity: .2, rotation: 6 }, { scaleY: 1, '--s': 100, '--w': 500, opacity: 1, rotation: 0, stagger: .05, ease: 'back.out(1.6)', duration: .6 }, '>-0.2');
  }
  const cv = $('.dg-flour', s); if (!cv || RM) return;
  const x = cv.getContext('2d'); let W = 0, H = 0, vis = false, vel = 0;
  const N = MOB ? 70 : 160, P = Array.from({ length: N }, () => ({ x: Math.random(), y: Math.random(), r: .6 + Math.random() * 2.2, s: .2 + Math.random(), a: .25 + Math.random() * .45 }));
  const size = () => { W = cv.width = s.clientWidth; H = cv.height = s.clientHeight; }; size(); addEventListener('resize', size);
  new IntersectionObserver(([e]) => vis = e.isIntersecting).observe(s);
  ST.create({ trigger: s, start: 'top bottom', end: 'bottom top', onUpdate: st => { vel = clamp(Math.abs(st.getVelocity()) / 2500, 0, 2); } });
  let last = performance.now();
  (function tick(now) { requestAnimationFrame(tick); const dt = Math.min(.05, (now - last) / 1000); last = now; if (!vis) return; vel *= .94;
    x.clearRect(0, 0, W, H); x.fillStyle = '#b9a98a';
    P.forEach(p => { p.y += dt * (.012 + p.s * .02) * (1 + vel * 6); p.x += Math.sin(now / 1500 + p.s * 9) * .0003 * (1 + vel * 4); if (p.y > 1) { p.y = 0; p.x = Math.random(); }
      x.globalAlpha = p.a; x.beginPath(); x.arc(p.x * W, p.y * H, p.r, 0, 7); x.fill(); }); x.globalAlpha = 1; })(last);
}
// BUILDER: чипы → строки печатаются на боне
function builder() {
  const s = $('#samenstellen'); if (!s) return;
  const lines = $('[data-bb-lines]', s), nEl = $('[data-bb-n]', s), stamp = $('.bb-stamp', s), bon = $('[data-bon]', s);
  const pick = {}; let order = [];
  const render = (newId) => {
    const ids = order.filter(i => pick[i]);
    lines.innerHTML = ids.length ? ids.map(i => `<li data-li="${i}"><b>${pick[i]}×</b><span data-t>${esc(D.items[i][0])}</span><button type="button" data-rm="${i}" aria-label="−">−</button></li>`).join('') : `<li class="bb-empty">${esc(D.k.bempty)}</li>`;
    nEl.textContent = Object.values(pick).reduce((a, b) => a + b, 0);
    $$('.chip', s).forEach(c => c.classList.toggle('is-hot', !!pick[c.dataset.pick]));
    if (newId && !RM) { const t = $(`[data-li="${newId}"] [data-t]`, lines); if (t && window.ScrambleTextPlugin) g.from(t, { duration: .5, scrambleText: { text: '', chars: 'ABCDEFGHIJKLMNOPRSTUVZ', speed: 1 } }); if (bon) g.fromTo(bon, { rotation: -2.2 }, { rotation: -1, duration: .7, ease: 'elastic.out(1,.4)' }); }
  };
  s.addEventListener('click', e => {
    const c = e.target.closest('[data-pick]'), rm = e.target.closest('[data-rm]');
    if (c) { const id = c.dataset.pick; pick[id] = (pick[id] || 0) + 1; if (!order.includes(id)) order.push(id); render(id); }
    if (rm) { const id = rm.dataset.rm; pick[id] = Math.max(0, (pick[id] || 0) - 1); render(); }
  });
  $('[data-bb-clear]', s).addEventListener('click', () => { Object.keys(pick).forEach(k => delete pick[k]); order = []; render(); });
  $('[data-bb-put]', s).addEventListener('click', () => {
    const st = store.get(); Object.entries(pick).forEach(([id, q]) => { if (q) st.items[id] = Math.min(30, (st.items[id] || 0) + q); }); store.set(st);
    if (stamp) stamp.classList.add('is-on');
  });
  render();
}
// CIJFERS: split-flap табло перебирает цифры при входе
function cijfers() {
  const s = $('#zaal'); if (!s) return;
  const cells = $$('.fl:not(.fl-sep)', s);
  if (RM) return;
  ST.create({ trigger: s, start: 'top 25%', once: true, onEnter: () => cells.forEach((c, i) => {
    const b = $('b', c), fin = c.dataset.ch; let k = 0; const n = 8 + i * 2;
    const tick = () => { if (k++ < n) { b.textContent = String((+fin + k * 3) % 10); g.fromTo(b, { rotationX: -80 }, { rotationX: 0, duration: .09, ease: 'none' }); setTimeout(tick, 70); } else { b.textContent = fin; g.fromTo(b, { rotationX: -90 }, { rotationX: 0, duration: .3, ease: 'back.out(2)' }); } };
    setTimeout(tick, 120 * Math.floor(i / 2));
  }) });
}
// GASTEN: боны качаются от скорости скролла
function gasten() {
  const s = $('#gasten'); if (!s) return;
  const tks = $$('.tk', s), base = tks.map(t => parseFloat(getComputedStyle(t).getPropertyValue('--r')) || 0);
  tks.forEach((t, i) => g.set(t, { rotation: base[i] }));
  if (RM) return;
  const sw = tks.map(t => g.quickTo(t, 'rotation', { duration: .9, ease: 'elastic.out(1,.35)' }));
  ST.create({ trigger: s, start: 'top bottom', end: 'bottom top', onUpdate: st => { const v = clamp(st.getVelocity() / 260, -9, 9); tks.forEach((t, i) => sw[i](base[i] - v * (1 + i * .15))); } });
}
// AFHALEN: круговой портал из помидора + табло номера
function afhalen() {   // номер-табло печатается, когда глава afhalen на экране (переход — жалюзи в cine)
  const s = $('#afhalen'); if (!s) return;
  const nums = $$('[data-scr]', s);
  ST.create({ trigger: s, start: 'top 45%', once: true, onEnter: () => { lift($('.af-h', s)); if (RM || !window.ScrambleTextPlugin) return;
    nums.forEach((n, i) => g.to(n, { duration: 1, delay: i * .2, scrambleText: { text: n.dataset.t, chars: '0123456789', speed: .8 }, onComplete: () => { n.textContent = n.dataset.t; } })); } });
}
// ?demo=1 — детерминированный прогон главной (для видео): фильм → 3D → низ
function demo() {
  const L = MK.lenis; const DM = window.__demo = { t: 0, done: false };
  const sc = $('#scatola'), abs = el => el.getBoundingClientRect().top + scrollY;
  const yF = abs(sc) - innerHeight * .1, yS = abs(sc) + sc.offsetHeight - innerHeight, yEnd = document.documentElement.scrollHeight - innerHeight;
  const k = QP.get('len') ? +QP.get('len') / 86 : 1;
  const steps = [[yF, 34 * k], [yS, 34 * k], [yEnd, 18 * k]]; let i = 0; const t0 = performance.now();
  (function next() { if (i >= steps.length) { if (QP.has('stay')) { DM.done = true; return; } try { sessionStorage.setItem('lino-demo', 'over'); } catch (e) {} const l = $(`.hd-a[href="${D.paths.over[D.lang === 'en' ? 1 : 0]}"]`); if (l) l.click(); return; } const [y, d] = steps[i++];
    if (L) L.scrollTo(y, { duration: d, easing: x => x, onComplete: next, lock: true, force: true }); else { window.scrollTo(0, y); setTimeout(next, d * 1000); } })();
  (function tk() { DM.t = (performance.now() - t0) / 1000; if (!DM.done) requestAnimationFrame(tk); })();
}

// ---------- общие ----------
function common() {
  const first = $('main > section');
  $$('[data-lv]').forEach(el => { if (el.closest('.cap, .sp, .af')) return; if (RM) { el.classList.add('lv-on'); return; }
    if (first && first.contains(el)) { if (page !== 'home') lift(el, document.documentElement.classList.contains('cm-in') ? .7 : .45); return; }
    ST.create({ trigger: el, start: 'top 88%', once: true, onEnter: () => lift(el) }); });
  if (RM) $$('.cap-h,.sp-h,.af-h').forEach(e => e.classList.add('lv-on'));
  // часы: сегодня (Europe/Amsterdam) + полосы растут из 16:00
  try { const wd = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'Europe/Amsterdam' }).format(new Date()); const i = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(wd); $$(`.hr[data-day="${i}"]`).forEach(e => e.classList.add('is-today')); } catch (e) {}
  $$('[data-hours]').forEach(h => { if (RM) return; g.from($$('.hr-bar i', h), { scaleX: 0, duration: .9, ease: 'power3.out', stagger: .07, scrollTrigger: { trigger: h, start: 'top 80%' } });
    g.from($$('.hr-bar b', h), { scaleX: 0, duration: .5, ease: 'none', stagger: .07, delay: .7, scrollTrigger: { trigger: h, start: 'top 80%' } }); });
  // DrawSVG-маршруты
  $$('[data-draw]').forEach(line => { if (window.DrawSVGPlugin && !RM) g.from(line, { drawSVG: '0%', ease: 'none', scrollTrigger: { trigger: line.closest('figure,section'), start: 'top 75%', end: 'center 45%', scrub: true } }); });
  // табло-номера
  $$('[data-scr]').forEach(n => { if (n.closest('.af') || RM || !window.ScrambleTextPlugin) return; ST.create({ trigger: n, start: 'top 85%', once: true, onEnter: () => g.to(n, { duration: 1.1, scrambleText: { text: n.dataset.t, chars: '0123456789', speed: .7 }, onComplete: () => { n.textContent = n.dataset.t; } }) }); });
  // футер: вордмарк поднимается как тесто, помидор падает на i, штамп VIA!
  const wm = $$('.wm-c'), tom = $('.wm-i .tom'), stamp = $('.ft-stamp');
  if (wm.length) {
    if (RM) { if (stamp) stamp.style.setProperty('--st', 1); }
    else ST.create({ trigger: '.ft-word', start: 'top bottom', end: 'bottom bottom', scrub: true, onUpdate: st => { const f = st.progress;
      wm.forEach((c, i) => { const d = ss(clamp(f * 1.5 - i * .07)); c.style.transform = `scaleY(${(.5 + .5 * d).toFixed(3)})`; c.style.setProperty('--s', (100 - 60 * d).toFixed(1)); c.style.setProperty('--w', (300 + 500 * d).toFixed(0)); });
      if (tom) { const t = clamp((f - .55) / .3); const y = t < 1 ? -260 * (1 - t * t) : 0; tom.style.transform = `translateY(${y.toFixed(1)}%) rotate(${((1 - t) * -90).toFixed(1)}deg)`; tom.style.opacity = f > .5 ? 1 : 0; }
      if (stamp) stamp.style.setProperty('--st', ss((f - .8) / .2).toFixed(3)); } });
  }
  cartBadge(false); addEventListener('lino:cart', () => cartBadge(false)); addEventListener('storage', () => cartBadge(false));
}

// ---------- kaart: Flip-фильтр, корзина-бон ----------
function kaart() {
  const grid = $('[data-kg]'), tabs = $$('.kt'), cards = $$('.kk', grid);
  tabs.forEach(t => t.addEventListener('click', () => {
    const f = t.dataset.f; tabs.forEach(x => { x.classList.toggle('is-on', x === t); x.setAttribute('aria-pressed', x === t); });
    const state = window.Flip && !RM ? Flip.getState(cards) : null;
    cards.forEach(c => c.classList.toggle('is-hidden', f !== 'all' && c.dataset.cat !== f));
    if (state) Flip.from(state, { duration: .6, ease: 'power3.inOut', absolute: true, scale: true,
      onEnter: els => g.fromTo(els, { opacity: 0, scale: .85, rotation: -3 }, { opacity: 1, scale: 1, rotation: 0, duration: .5 }), onLeave: els => g.to(els, { opacity: 0, scale: .85, duration: .3 }),
      onComplete: () => ST.refresh() }); else ST.refresh();
    const top = $('#kaart'); if (top && top.getBoundingClientRect().top < 0) (MK.lenis ? MK.lenis.scrollTo(top, { offset: -90 }) : top.scrollIntoView());
  }));
  let box = null;
  const cv = $('.ks-3d .sc-cv');
  if (cv) import('/assets/js/scatola3d.js').then(m => m.initScatola({ canvas: cv, mode: 'idle' })).then(a => { box = a; const upd = () => { const s = store.get(), ids = Object.keys(s.items).filter(i => s.items[i] > 0 && D.items[i]), n = ids.reduce((t, i) => t + s.items[i], 0);
    a.setStamp(n ? [n + '× · AFHALEN', ids.slice(0, 3).map(i => D.items[i][0]).join(' · ')] : ['AFHALEN · 073 614 5578']); a.setBon(ids.map(i => s.items[i] + '× ' + D.items[i][0].toUpperCase())); };
    upd(); addEventListener('lino:cart', upd); }).catch(e => { console.info('3D niet beschikbaar:', e.message); $('.ks-3d').classList.add('no3d'); });
  grid.addEventListener('click', e => {
    const b = e.target.closest('[data-add]'); if (!b) return;
    cartAdd(b.dataset.add, 1); fly(b); if (box) box.pulse();
    b.classList.add('is-added'); const sp = $('span', b); sp.textContent = D.k.added; setTimeout(() => { b.classList.remove('is-added'); sp.textContent = D.k.add; }, 1400);
    renderBon(b.dataset.add);
  });
  const kb = $('#bon'), lines = $('[data-kb-lines]'), form = $('[data-kb-form]'), err = $('[data-kb-err]'), ok = $('[data-kb-ok]'), stamp = $('.kb-stamp');
  const tg = $('.kb-toggle');
  if (tg) tg.addEventListener('click', () => { const o = !kb.classList.contains('is-open'); kb.classList.toggle('is-open', o); tg.setAttribute('aria-expanded', o); });
  if (location.hash === '#bon' && MOB && tg) { kb.classList.add('is-open'); tg.setAttribute('aria-expanded', true); }
  const F = { name: form.elements.namedItem('naam'), time: form.elements.namedItem('tijd'), note: form.elements.namedItem('opm') };
  const st0 = store.get(); ['name', 'time', 'note'].forEach(k => { if (st0[k]) F[k].value = st0[k]; });
  function renderBon(newId) {
    const s = store.get(), ids = Object.keys(s.items).filter(i => s.items[i] > 0 && D.items[i]);
    lines.innerHTML = ids.length ? ids.map(i => `<li data-li="${i}"><span><b>${s.items[i]}×</b> <span data-t>${esc(D.items[i][0])}</span></span><span class="kb-q"><button type="button" data-q="-1" data-id="${i}" aria-label="−">−</button><b>${s.items[i]}</b><button type="button" data-q="1" data-id="${i}" aria-label="+">+</button></span></li>`).join('')
      : `<li class="kb-e">${esc(D.k.empty)}</li>`;
    if (newId && !RM && window.ScrambleTextPlugin) { const t = $(`[data-li="${newId}"] [data-t]`, lines); if (t) g.from(t, { duration: .45, scrambleText: { text: '', chars: 'ABCDEFGHIJKLMNOPRSTUVZ', speed: 1 } }); }
    cartBadge(false);
  }
  lines.addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (!b) return; cartAdd(b.dataset.id, +b.dataset.q); renderBon(); });
  ['name', 'time', 'note'].forEach(k => F[k].addEventListener('input', () => { const s = store.get(); s[k] = F[k].value; store.set(s); F[k].removeAttribute('aria-invalid'); err.textContent = ''; }));
  const text = () => { const s = store.get(); const ids = Object.keys(s.items).filter(i => s.items[i] > 0 && D.items[i]);
    return [D.k.line, `${D.k.name}: ${F.name.value.trim()}`, `${D.k.time}: ${F.time.value || D.k.any}`, `${D.k.items}:`, ...ids.map(i => `— ${s.items[i]}× ${D.items[i][0]}`),
      F.note.value.trim() ? `${D.k.note}: ${F.note.value.trim()}` : '', `Da Lino · Graafseweg 145 · ${D.telH}`].filter(Boolean).join('\n'); };
  const valid = () => { const n = cartCount() > 0, nm = F.name.value.trim().length > 0; F.name.setAttribute('aria-invalid', !nm); if (!n || !nm) { err.textContent = D.k.need; if (!nm) F.name.focus(); return false; } err.textContent = ''; return true; };
  form.addEventListener('submit', async e => {
    e.preventDefault(); ok.textContent = ''; if (!valid()) return;
    const t = text();
    try { await navigator.clipboard.writeText(t); } catch (er) { const ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = 0; document.body.append(ta); ta.select(); try { document.execCommand('copy'); } catch (e2) {} ta.remove(); }
    ok.textContent = D.k.copied; stamp.classList.remove('is-on'); void stamp.offsetWidth; stamp.classList.add('is-on');
  });
  $('[data-kb-call]').addEventListener('click', e => { if (!valid()) { e.preventDefault(); return; } stamp.classList.remove('is-on'); void stamp.offsetWidth; stamp.classList.add('is-on'); });
  $('[data-kb-clear]').addEventListener('click', () => { const s = store.get(); s.items = {}; store.set(s); renderBon(); ok.textContent = ''; });
  addEventListener('lino:cart', () => {});
  renderBon();
  // шаги: подсветка по линии
  $$('.ks-s').forEach((s, i) => { if (!RM) g.from(s, { y: 40, opacity: 0, duration: .8, delay: i * .15, ease: 'power3.out', scrollTrigger: { trigger: '.ks-steps', start: 'top 80%' } }); });
}

// ---------- over ----------
function over() {
  const om = $('.om'), route = $('#om-route'), ride = $('.om-ride');
  if (om && route) {
    const L = route.getTotalLength();
    const set = p => { const e = ss(p); om.style.setProperty('--om', e.toFixed(4)); const pt = route.getPointAtLength(L * e); ride.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`); };
    if (RM || MOB) { set(1); if (MOB && !RM) ST.create({ trigger: om, start: 'top 70%', end: 'bottom 60%', scrub: true, onUpdate: st => set(st.progress) }); }
    else { set(0); ST.create({ trigger: om, start: 'top top', end: 'bottom bottom', scrub: .4, onUpdate: st => set(clamp((st.progress - .1) / .75)) }); }
  }
  const fc = $('.ofc');
  if (fc) {
    const d0 = $$('[data-fc="0"] .fl:not(.fl-sep) b', fc), d1 = $$('[data-fc="1"] .fl:not(.fl-sep) b', fc), r1 = $('.ofc-r1', fc), r2 = $('.ofc-r2', fc);
    const show = (els, str) => { const s = str.replace(':', ''); els.forEach((b, i) => { if (b.textContent !== s[i]) b.textContent = s[i]; }); };
    const set = p => { const m = Math.round(ss(clamp(p / .5)) * 90); show(d0, String(m).padStart(2, '0') + '00');
      const q = ss(clamp((p - .45) / .45)), mm = Math.round(q * 30); show(d1, '21' + String(mm).padStart(2, '0'));
      if (r1) r1.style.transform = `translateX(${(-30 + p * 30).toFixed(2)}%)`; if (r2) r2.style.transform = `translateX(${(10 - p * 40).toFixed(2)}%)`; };
    if (RM) set(1); else ST.create({ trigger: fc, start: MOB ? 'top 80%' : 'top top', end: MOB ? 'bottom 40%' : 'bottom bottom', scrub: .3, onUpdate: st => set(st.progress) });
    if (!RM) set(0);
  }
}

// ---------- bezoek ----------
function bezoek() {
  const dl = $('.zh-dl'), dr = $('.zh-dr'), zh = $('.zh');
  if (zh) { zh.style.perspective = '1600px';
    if (RM) { g.set([dl, dr], { opacity: 0 }); }
    else { g.timeline({ delay: document.documentElement.classList.contains('cm-in') ? .8 : .3 }).to(dl, { rotationY: -72, duration: 1.6, ease: 'power3.inOut' }, 0).to(dr, { rotationY: 72, duration: 1.6, ease: 'power3.inOut' }, 0)
      .add(() => ST.create({ trigger: zh, start: 'top top', end: 'bottom top', scrub: true, onUpdate: st => { const p = st.progress; g.set(dl, { rotationY: -72 - 40 * p, opacity: 1 - p }); g.set(dr, { rotationY: 72 + 40 * p, opacity: 1 - p }); } })); }
  }
  const deck = $('[data-deck]');
  if (deck) {
    let order = $$('.zd-c', deck); let busy = false;
    const next = () => { if (busy) return; busy = true; const top = order.shift();
      g.to(top, { xPercent: 115, rotation: 16, duration: RM ? 0 : .38, ease: 'power2.in', onComplete: () => { order.push(top); order.forEach((c, i) => c.style.setProperty('--d', i));
        g.fromTo(top, { xPercent: 115, rotation: 16 }, { xPercent: 0, rotation: 0, duration: RM ? 0 : .45, ease: 'power3.out', clearProps: 'transform', onComplete: () => { busy = false; } }); } }); };
    deck.addEventListener('click', next); deck.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); next(); } });
  }
}

// ?demo=1 продолжение: /over/ (шторка «lint») → /bezoek/ (шторка «deur»), чтобы видео показало разные переходы
function demoTour() {
  let st = null; try { st = sessionStorage.getItem('lino-demo'); } catch (e) {} if (!st || st !== page) return;
  const DM = window.__demo = { t: 0, done: false }, L = MK.lenis, y = (document.documentElement.scrollHeight - innerHeight) * (page === 'over' ? .45 : .5);
  setTimeout(() => { const go = () => setTimeout(() => {
      if (page === 'over') { try { sessionStorage.setItem('lino-demo', 'bezoek'); } catch (e) {} const l = $(`.hd-a[href="${D.paths.bezoek[D.lang === 'en' ? 1 : 0]}"]`); if (l) l.click(); }
      else { try { sessionStorage.removeItem('lino-demo'); } catch (e) {} DM.done = true; } }, 400);
    if (L) L.scrollTo(y, { duration: 5, easing: x => x, onComplete: go, lock: true, force: true }); else { scrollTo(0, y); setTimeout(go, 5000); } }, 1400);
}

// ---------- старт ----------
(async function start() {
  $$('[data-scr]').forEach(n => { n.dataset.t = n.textContent; });   // итог табло всегда исходный номер
  if (MOB) $$('[data-horizontal]').forEach(e => e.removeAttribute('data-horizontal'));
  if (RM) document.documentElement.classList.add('rm');
  comanda(); header(); cursor();
  try { await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]); } catch (e) {}
  MK.init({ three: false });
  common();
  if (page === 'home') await home();
  const ph = $('.ph');
  if (ph) import('/assets/js/cine.js').then(m => m.initCine({ stage: ph, canvas: $('.cine-cv', ph), sections: [ph], D, intro: true }));
  if (page === 'kaart') kaart();
  if (page === 'over') over();
  if (page === 'bezoek') bezoek();
  demoTour();
  if (location.hash && location.hash !== '#bon') { const t = $(location.hash); if (t) setTimeout(() => MK.lenis ? MK.lenis.scrollTo(t, { offset: -70, immediate: true }) : t.scrollIntoView(), 300); }
  if (location.hash === '#bon' && !MOB) { const t = $('#kaart'); if (t) setTimeout(() => MK.lenis ? MK.lenis.scrollTo(t, { offset: -80, immediate: true }) : t.scrollIntoView(), 300); }
  addEventListener('load', () => ST.refresh());
})();
