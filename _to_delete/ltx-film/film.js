// Фильм «Om vier uur gaat de oven aan»: 7 кадров k1–k7 + 6 переходов c1–c6 (скраб по скроллу, H.264 all-intra -g 1).
// Механика — detos-cafetaria-eindhoven/film.js. Клипы готовит _notes/media.py: годный LTX-клип / отрезки + растворение / заглушка ken-burns.
// Стык клип↔кадр прячется растворением 12 % по краям клипа. Живое поверх (canvas, функции прогресса — обратимо):
// медные лучи 16:00 (k1), мука в свете (k2–k4), жар и пар печи (k5), тёплые лампы раздачи (k6), синий час + янтарные подвесы (k7).
// Хвост: наезд на коробку у раздачи (k7) → «дверь» Notte раскрывается кругом из коробки → 3D «La Scatola». reduced-motion — без наездов.
const NK = 7, HOLD = .62, TAIL = 1.15, UNITS = NK * HOLD + (NK - 1) + TAIL;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ss = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;
const ANCH = [[.42, .6], [.56, .62], [.6, .66], [.5, .5], [.53, .55], [.44, .62], [.55, .6]];
const MOB_ANCH = [[.45, .6], [.56, .62], [.6, .66], [.5, .5], [.53, .55], [.44, .62], [.55, .6]];
const BOX = [.665, .6];      // закрытая коробка у раздачи в k7 — точка «въезда» хвоста
const OVEN = [.53, .55];     // нутро печи k5
const TRANS = [null, null, 'wipe', 'iris', null, null];   // 03→04: шторка-вайп по линии стола, 04→05: ирис из печи
const LAMPS = [[[.23, .05], [.33, .18], [.66, .2]], [[.2, .18], [.32, .12], [.57, .08]], [[.22, .2], [.52, .03], [.74, .16]], [[.5, .02]], [[.18, .1], [.9, .05]], [[.45, .05], [.53, .17], [.82, .21]], [[.55, .31], [.66, .29], [.82, .37]]];

export function initFilm(sec, D) {
  const F = D.film || { k: [], c: [] };
  const mob = matchMedia('(max-width: 760px)').matches, RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const A = mob ? MOB_ANCH : ANCH;
  const cv = sec.querySelector('.film-cv'), ctx = cv.getContext('2d', { alpha: false });
  const caps = [...sec.querySelectorAll('.cap')], chn = sec.querySelector('[data-chn]'), clock = sec.querySelector('[data-clock]'), hint = sec.querySelector('.film-hint');
  const bonL = [...sec.querySelectorAll('[data-bl]')], door = sec.querySelector('.film-door');
  const CLOCK = F.clock || [];
  let dirty = true;
  const imgs = F.k.map(k => { const im = new Image(); im.decoding = 'async'; im.src = mob ? k.m : k.d; im._ok = false; im.onload = () => { im._ok = true; dirty = true; }; return im; });
  const ready = new Promise(res => { const f = imgs[0]; if (!f) return res(); if (f.complete && f.naturalWidth) return res(); f.addEventListener('load', res); f.addEventListener('error', res); setTimeout(res, 5000); });
  const vids = F.c.map(c => c ? { src: mob ? c.m : c.mp4, el: null, ok: false } : null);
  function loadClip(i) {
    const v = vids[i]; if (!v || v.el) return;
    const el = v.el = document.createElement('video');
    el.muted = true; el.playsInline = true; el.preload = 'auto'; el.setAttribute('muted', ''); el.setAttribute('playsinline', '');
    el.addEventListener('loadeddata', () => { v.ok = true; dirty = true; });
    el.addEventListener('seeked', () => { dirty = true; });
    el.addEventListener('error', () => { v.ok = false; });
    el.src = v.src; el.load();
  }
  let dpr = 1, ps = 0, vis = true, last = performance.now(), TS = 0, lastLife = 0, LAST = null;
  function size() { dpr = Math.min(devicePixelRatio || 1, mob ? 1.5 : 1.3); cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr); dirty = true; }
  addEventListener('resize', size); size();
  let MX = 0, MY = 0, mxs = 0, mys = 0;
  if (!mob && !RM) addEventListener('pointermove', e => { MX = e.clientX / innerWidth - .5; MY = e.clientY / innerHeight - .5; }, { passive: true });
  function place(sw, sh, sc, fx, fy) {
    const cw = cv.width, ch = cv.height, r0 = Math.max(cw / sw, ch / sh), x0 = (cw - sw * r0) / 2, y0 = (ch - sh * r0) * .55;
    const ax = x0 + fx * sw * r0, ay = y0 + fy * sh * r0, r = r0 * sc;
    return { x: ax - fx * sw * r - mxs * cw * .012, y: ay - fy * sh * r - mys * ch * .01, dw: sw * r, dh: sh * r };
  }
  function shot(src, sw, sh, sc, fx, fy, alpha) {
    if (!sw || !sh || alpha <= 0) return;
    const P = place(sw, sh, sc, fx, fy);
    ctx.globalAlpha = alpha; ctx.drawImage(src, P.x, P.y, P.dw, P.dh); ctx.globalAlpha = 1;
    if (alpha >= .5 || !LAST) LAST = P;
  }
  function atmos(a) { ctx.globalAlpha = a; const g = ctx.createLinearGradient(0, 0, 0, cv.height); g.addColorStop(0, '#2b2a22'); g.addColorStop(1, '#16150F'); ctx.fillStyle = g; ctx.fillRect(0, 0, cv.width, cv.height); ctx.globalAlpha = 1; }
  function still(i, sc, a, fx, fy) { const im = imgs[i]; if (im && im._ok) shot(im, im.naturalWidth, im.naturalHeight, sc, fx, fy, a); else atmos(a); }
  const PUSH = .07;
  function seg(p) {
    let u = clamp(p) * UNITS;
    for (let i = 0; i < NK; i++) {
      if (u <= HOLD) return { i, t: 0, hold: true, h: u / HOLD };
      u -= HOLD;
      if (i < NK - 1) { if (u <= 1) return { i, t: u, hold: false }; u -= 1; }
    }
    return { i: NK - 1, tail: clamp(u / TAIL), hold: true, h: 1 };
  }
  // мука в свете: детерминированные частицы (позиция = функция времени, без накопления)
  const DUST = Array.from({ length: mob ? 40 : 90 }, (_, k) => ({ x: (k * 0.6180339) % 1, y: (k * 0.3819) % 1, s: .4 + ((k * 7919) % 100) / 100, ph: k * 1.7 }));
  const W = (i, j, mix, arr) => lerp(arr[i] || 0, arr[j] || 0, mix);
  function life(i, j, mix, tsec) {
    if (!LAST || RM) return;
    const { x, y, dw, dh } = LAST;
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    // лампы: тёплое дыхание у подвесов текущего кадра
    const lamps = mix < .5 ? LAMPS[i] : LAMPS[j], la = mix < .5 ? 1 - ss(mix * 2) * .6 : .4 + ss(mix * 2 - 1) * .6;
    const ev = W(i, j, mix, [.7, .8, .8, .7, .7, 1, 1.35]);
    lamps.forEach(([lx, ly], k) => { const cx = x + lx * dw, cy = y + ly * dh + dh * .03, R = dw * .09;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R); g.addColorStop(0, `rgba(255,196,120,${(.22 * ev * la * (.85 + .15 * Math.sin(tsec * 1.3 + k * 2))).toFixed(3)})`); g.addColorStop(1, 'rgba(255,196,120,0)');
      ctx.fillStyle = g; ctx.fillRect(cx - R, cy - R, R * 2, R * 2); });
    // медные лучи из окна (k1, 16:00)
    const cu = W(i, j, mix, [1, .25, 0, 0, 0, 0, 0]);
    if (cu > .02) for (let k = 0; k < 5; k++) {
      const x0 = x + dw * (.02 + k * .045), a = .09 * cu * (1 - k * .12) * (.8 + .2 * Math.sin(tsec * .45 + k));
      const gr = ctx.createLinearGradient(x0, y, x0 + dw * .5, y + dh * .8); gr.addColorStop(0, `rgba(255,160,90,${a.toFixed(3)})`); gr.addColorStop(1, 'rgba(255,160,90,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(x0, y + dh * .15); ctx.lineTo(x0 + dw * .05, y + dh * .12); ctx.lineTo(x0 + dw * .62, y + dh * .95); ctx.lineTo(x0 + dw * .5, y + dh * .98); ctx.closePath(); ctx.fill();
    }
    // мука в свете (k2–k4)
    const fl = W(i, j, mix, [.5, 1, 1, .8, 0, 0, 0]);
    if (fl > .02) { ctx.fillStyle = '#fff6e6';
      DUST.forEach(d => { const px = x + dw * ((d.x + Math.sin(tsec * .2 + d.ph) * .02) % 1), py = y + dh * ((d.y + 1 - (tsec * .012 * d.s) % 1) % 1), r = (1 + d.s * 1.6) * (dw / 1400);
        ctx.globalAlpha = fl * .45 * (.5 + .5 * Math.sin(tsec * 1.1 + d.ph)); ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill(); }); ctx.globalAlpha = 1; }
    // жар печи + маревo (k5)
    const ov = W(i, j, mix, [0, 0, 0, 0, 1, 0, 0]);
    if (ov > .02) {
      const cx = x + OVEN[0] * dw, cy = y + OVEN[1] * dh, R = dw * .16;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R); g.addColorStop(0, `rgba(255,120,40,${(.28 * ov * (.85 + .15 * Math.sin(tsec * 3.1) * Math.sin(tsec * 1.7))).toFixed(3)})`); g.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = g; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      ctx.lineCap = 'round'; const sc = dw / 1500;
      for (let k = 0; k < 4; k++) { const ph = tsec * .8 + k * 1.6; ctx.strokeStyle = `rgba(255,236,210,${(ov * .12 * (.6 + .4 * Math.sin(ph))).toFixed(3)})`; ctx.lineWidth = 12 * sc; ctx.beginPath();
        for (let q = 0; q <= 14; q++) { const u = q / 14, px = cx + (k - 1.5) * 26 * sc + Math.sin(u * 6 + ph) * 12 * sc * u, py = cy - dh * .1 - u * 170 * sc; q ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke(); }
    }
    // синий час (k7): окно дышит холодным, подвесы ярче
    const bl = W(i, j, mix, [0, 0, 0, 0, 0, 0, 1]);
    if (bl > .02) { const g = ctx.createRadialGradient(x + dw * .06, y + dh * .35, 0, x + dw * .06, y + dh * .35, dw * .3); g.addColorStop(0, `rgba(80,130,220,${(.16 * bl).toFixed(3)})`); g.addColorStop(1, 'rgba(80,130,220,0)'); ctx.fillStyle = g; ctx.fillRect(x, y, dw * .4, dh); }
    ctx.restore();
  }
  function draw(p) {
    const s = seg(p);
    ctx.fillStyle = '#16150F'; ctx.fillRect(0, 0, cv.width, cv.height);
    if (s.hold) {
      const [fx, fy] = A[s.i];
      if (s.tail != null) {
        const z = RM ? 0 : ss(s.tail);
        const tx = lerp(fx, BOX[0], ss(s.tail * 1.4)), ty = lerp(fy, BOX[1], ss(s.tail * 1.4));
        still(6, 1 + PUSH + z * 2.4, 1, tx, ty);
        life(6, 6, 0, TS);
        return s;
      }
      still(s.i, 1 + (RM ? 0 : PUSH * ss(s.h)), 1, fx, fy); life(s.i, s.i, 0, TS); return s;
    }
    loadClip(s.i); loadClip(s.i + 1);
    vids.forEach((w, k) => { if (w && w.el && (k < s.i - 1 || k > s.i + 2)) { w.el.removeAttribute('src'); w.el.load(); w.el = null; w.ok = false; } });   // ленивая выгрузка далёких клипов
    const v = vids[s.i], t = s.t, i = s.i;
    const fx = lerp(A[i][0], A[i + 1][0], ss(t)), fy = lerp(A[i][1], A[i + 1][1], ss(t));
    const sc = 1 + (RM ? 0 : PUSH * (1 - Math.sin(Math.PI * t) * .4));
    if (v && v.ok && v.el && v.el.duration) {
      const target = t * (v.el.duration - .05);
      if (!v.el.seeking && Math.abs(v.el.currentTime - target) > 1 / 60) { try { v.el.currentTime = target; } catch (e) {} }
      shot(v.el, v.el.videoWidth, v.el.videoHeight, sc, fx, fy, 1);
      const a0 = 1 - ss(t / .12), a1 = ss((t - .88) / .12);
      if (a0 > 0) still(i, sc, a0, fx, fy);
      if (TRANS[i] && !RM) reveal(TRANS[i], i + 1, sc, fx, fy, ss((t - .5) / .46));
      else if (a1 > 0) still(i + 1, sc, a1, fx, fy);
    } else { still(i, sc * (1 + (RM ? 0 : .04 * t)), 1, fx, fy);
      if (TRANS[i] && !RM) reveal(TRANS[i], i + 1, sc, fx, fy, ss((t - .25) / .6)); else { const a = ss((t - .2) / .6); if (a > 0) still(i + 1, sc, a, fx, fy); } }
    life(i, i + 1, t, TS);
    return s;
  }
  // переходы-маски: вайп по линии стола / ирис из нутра печи (обратимо — функция t)
  function reveal(kind, j, sc, fx, fy, u) {
    if (u <= 0) return; const im = imgs[j]; const W = cv.width, H = cv.height;
    ctx.save(); ctx.beginPath();
    let cx = 0, cy = 0, r = 0, x = 0;
    if (kind === 'wipe') { x = W * u * 1.04; ctx.moveTo(0, 0); ctx.lineTo(x + H * .12, 0); ctx.lineTo(x - H * .12, H); ctx.lineTo(0, H); ctx.closePath(); }
    else { const Pm = im && im._ok ? place(im.naturalWidth, im.naturalHeight, sc, fx, fy) : { x: 0, y: 0, dw: W, dh: H }; cx = Pm.x + OVEN[0] * Pm.dw; cy = Pm.y + OVEN[1] * Pm.dh; r = u * Math.hypot(W, H); ctx.arc(cx, cy, r, 0, 7); }
    ctx.clip(); still(j, sc, 1, fx, fy); ctx.restore();
    if (u >= 1) return;
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    if (kind === 'wipe') { const gr = ctx.createLinearGradient(x - 40, 0, x + 40, 0); gr.addColorStop(0, 'rgba(255,246,230,0)'); gr.addColorStop(.5, 'rgba(255,246,230,.55)'); gr.addColorStop(1, 'rgba(255,246,230,0)'); ctx.fillStyle = gr;
      ctx.beginPath(); ctx.moveTo(x - 40 + H * .12, 0); ctx.lineTo(x + 40 + H * .12, 0); ctx.lineTo(x + 40 - H * .12, H); ctx.lineTo(x - 40 - H * .12, H); ctx.closePath(); ctx.fill(); }
    else { ctx.strokeStyle = 'rgba(255,140,60,.6)'; ctx.lineWidth = 18 * (1 - u) + 2; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke(); }
    ctx.restore();
  }
  let cur = -1;
  function chapter(i) {
    if (i === cur) return;
    caps.forEach((c, k) => { if (k !== i) c.classList.remove('is-on'); });
    const next = caps[i]; if (next) { next.classList.add('is-on'); D.lift && D.lift(next.querySelector('.cap-h'), .05); }
    if (chn) chn.textContent = String(i + 1).padStart(2, '0');
    bonL.forEach((e, k) => { e.classList.toggle('done', k < i); e.classList.toggle('now', k === i); });
    if (clock && CLOCK[i]) { clock.textContent = CLOCK[i]; if (window.gsap && !RM) gsap.fromTo(clock, { rotationX: -75, opacity: .35 }, { rotationX: 0, opacity: 1, duration: .15, ease: 'power2.out', overwrite: true }); }   // всегда валидное hh:mm, флип 150 мс
    cur = i;
  }
  const chIdx = s => s.tail != null ? 6 : s.hold ? s.i : (s.t >= .5 ? s.i + 1 : s.i);
  function hud(p, s) {
    chapter(chIdx(s));
    if (hint) hint.style.opacity = p > .015 ? 0 : 1;
    const tl = s.tail != null ? s.tail : 0;
    if (caps[6]) caps[6].style.opacity = s.tail != null ? (1 - ss(tl / .35)).toFixed(3) : '';
    if (door) { const k = RM ? (tl > .6 ? 1 : 0) : ss((tl - .5) / .48); door.style.clipPath = `circle(${(k * 150).toFixed(2)}% at ${(BOX[0] * 100).toFixed(1)}% ${(BOX[1] * 100).toFixed(1)}%)`; }
  }
  new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis) loadClip(0); }, { rootMargin: '100% 0px' }).observe(sec);
  function progress() { const r = sec.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); }
  const QP = new URLSearchParams(location.search), FP = QP.get('fp'), REC = QP.has('rec');
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.max(0, Math.min(.1, (now - last) / 1000)); last = now;
    if (!vis || document.hidden) return;
    const p = FP != null ? +FP : progress();
    const k = RM || REC ? 1 : 1 - Math.exp(-9 * dt), np = ps + (p - ps) * k;
    TS = now / 1000; mxs += (MX - mxs) * .06; mys += (MY - mys) * .06;
    const moving = Math.abs(np - ps) > 1e-5 || dirty;
    if (moving || (!RM && now - lastLife > 33)) { lastLife = now; ps = Math.abs(p - np) < 1e-4 ? p : np; const s = draw(ps); hud(ps, s); dirty = false; }
  }
  requestAnimationFrame(loop);
  return { ready, get p() { return ps; } };
}
