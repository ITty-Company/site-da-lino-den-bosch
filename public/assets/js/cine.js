// «Cine» — непрерывный Higgsfield-фильм на скролле (главная) и клип-герой внутренних страниц.
// Секции размечены data-cine="clip:h03 | still:F01 | three", data-a / data-b — стоп-кадр начала/конца (постер, подстраховка, пока видео грузится),
// data-tr — СВОЙ переход входа в главу: zoom, steam, wipe, iris, split, oven, bon, blinds, match (3D), tear, door, blue.
// Всё — чистые функции скролла (обратимо). Клип внутри главы скрабится по её прогрессу (H.264/WebM -g 4, мягкий seek).
// Видео грузятся лениво: активная глава ±2, дальние выгружаются; пока клип не готов — растворение стоп-кадров a→b (без чёрных кадров).
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ss = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;
const ease = x => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const NOTTE = '#16150F';

export function initCine(opts) {
  const { stage, canvas, sections, D, intro = false, onChapter = () => {}, onThree = () => {}, onTick = () => {} } = opts;
  const mob = matchMedia('(max-width: 760px)').matches, RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const F = (D.cine && D.cine.f) || {}, C = (D.cine && D.cine.c) || {};
  const webm = !mob && document.createElement('video').canPlayType('video/webm; codecs="vp9"') === 'probably';
  const cn = navigator.connection || {}, light = !!(cn.saveData || /(^|[^4])(2g|3g)/.test(cn.effectiveType || '') || (cn.downlink && cn.downlink < 2));   // слабая сеть -> лёгкие клипы
  let readyRes; const ready = new Promise(r => { readyRes = r; setTimeout(r, 7000); });
  const ctx = canvas.getContext('2d', { alpha: false });
  let W = 1, H = 1, dirty = true;
  function size() { const dpr = Math.min(devicePixelRatio || 1, mob ? 1.5 : 1.25); W = canvas.width = Math.round(canvas.clientWidth * dpr); H = canvas.height = Math.round(canvas.clientHeight * dpr); dirty = true; }
  addEventListener('resize', size); size();
  // ---------- медиа ----------
  const IM = {};
  function img(id) {
    if (!id || !F[id]) return null;
    if (!IM[id]) { const im = new Image(); im.decoding = 'async'; im._ok = false; im.onload = () => { im._ok = true; dirty = true; }; im.src = mob ? F[id].m : F[id].d; IM[id] = im; }
    return IM[id];
  }
  const VID = {};
  function vid(id, near = true) {
    if (!C[id]) return null;
    let v = VID[id]; if (v) { if (near && v.el.preload !== 'auto') { v.el.preload = near ? 'auto' : 'metadata'; } return v; }
    const el = document.createElement('video'); el.muted = true; el.playsInline = true; el.preload = near ? 'auto' : 'metadata'; el.setAttribute('muted', ''); el.setAttribute('playsinline', '');
    v = VID[id] = { el, ok: false, vt: 0 };
    el.addEventListener('loadeddata', () => { v.ok = true; dirty = true; if (CH[1] && CH[1].id === id) readyRes(); if (CH.length === 1) readyRes(); }); el.addEventListener('seeked', () => { dirty = true; }); el.addEventListener('error', () => { v.ok = false; });
    el.src = mob ? C[id].m : light && C[id].l ? C[id].l : (webm && C[id].webm ? C[id].webm : C[id].mp4); el.load();
    return v;
  }
  function drop(id) { const v = VID[id]; if (!v) return; v.el.removeAttribute('src'); v.el.load(); delete VID[id]; }
  const CH = sections.map(el => {
    const [kind, id] = (el.dataset.cine || 'still:F01').split(':');
    return { el, kind, id, a: el.dataset.a || id, b: el.dataset.b || el.dataset.a || id, tr: el.dataset.tr || 'fade', fx: +(el.dataset.fx || .5), fy: +(el.dataset.fy || .5), label: el.dataset.label || '' };
  });
  const box = ch => (ch.el.parentElement && ch.el.parentElement.classList.contains('pin-spacer')) ? ch.el.parentElement : ch.el;
  // ---------- рисование ----------
  function place(sw, sh, z, fx, fy) {
    const r0 = Math.max(W / sw, H / sh), x0 = (W - sw * r0) / 2, y0 = (H - sh * r0) / 2, r = r0 * z;
    const ax = x0 + fx * sw * r0, ay = y0 + fy * sh * r0;
    return { x: ax - fx * sw * r, y: ay - fy * sh * r, w: sw * r, h: sh * r };
  }
  function blit(src, sw, sh, z, fx, fy, a) { if (!sw || a <= 0) return false; const P = place(sw, sh, z, fx, fy); ctx.globalAlpha = a; ctx.drawImage(src, P.x, P.y, P.w, P.h); ctx.globalAlpha = 1; return true; }
  function still(id, z, fx, fy, a = 1) { const im = img(id); if (im && im._ok) return blit(im, im.naturalWidth, im.naturalHeight, z, fx, fy, a); return false; }
  // кадр главы ch при прогрессе p
  function frame(ch, p, z = 1, fx = ch.fx, fy = ch.fy, a = 1) {
    if (ch.kind === 'clip') {
      const v = vid(ch.id);
      if (v && v.ok && v.el.duration) {
        const want = ease(p) * (v.el.duration - .06);
        v.vt += (want - v.vt) * (RM ? 1 : .35); if (Math.abs(want - v.vt) < .004) v.vt = want;
        if (!v.el.seeking && Math.abs(v.el.currentTime - v.vt) > 1 / 48) { try { v.el.currentTime = v.vt; } catch (e) {} }
        if (Math.abs(v.vt - want) > .004) dirty = true;
        const ok = blit(v.el, v.el.videoWidth, v.el.videoHeight, z, fx, fy, a);
        if (ok) { const e0 = 1 - ss(p / .04), e1 = ss((p - .96) / .04); if (e0 > 0) still(ch.a, z, fx, fy, a * e0); if (e1 > 0) still(ch.b, z, fx, fy, a * e1); return; }
      }
      if (!still(ch.a, z, fx, fy, a)) { ctx.fillStyle = NOTTE; ctx.fillRect(0, 0, W, H); }
      still(ch.b, z, fx, fy, a * ss((p - .2) / .6));
      return;
    }
    const zz = z * (1 + (RM ? 0 : .05 * p));
    if (!still(ch.kind === 'three' ? ch.a : ch.id, zz, fx, fy, a) && a >= 1) { ctx.fillStyle = NOTTE; ctx.fillRect(0, 0, W, H); }
  }
  function fog(e, seed) {   // пар/мука: белые облака поднимаются (функция e)
    const k = Math.sin(Math.PI * e); if (k <= 0) return;
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 26; i++) {
      const fx = ((i * .618 + seed) % 1), fy = 1.1 - ((i * .37) % 1) * .6 - e * .55, r = (.12 + ((i * 7) % 10) / 40) * Math.max(W, H);
      const x = fx * W, y = fy * H, g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,250,240,${(.55 * k).toFixed(3)})`); g.addColorStop(1, 'rgba(255,250,240,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.restore();
    ctx.fillStyle = `rgba(250,246,236,${(.35 * k * k).toFixed(3)})`; ctx.fillRect(0, 0, W, H);
  }
  function zig(y0, amp, step) { ctx.lineTo(W, y0); for (let x = W; x >= 0; x -= step) ctx.lineTo(x, y0 + ((x / step) % 2 ? amp : 0)); }
  function label(txt, y, col = NOTTE, size = .028) {
    if (!txt) return; ctx.fillStyle = col; ctx.font = `700 ${Math.round(Math.min(W, H * 1.6) * size)}px "Courier Prime", monospace`; ctx.textAlign = 'center'; ctx.fillText(txt, W / 2, y);
  }
  function transition(A, pa, B, pb, tr, e) {
    const u = RM ? (e < .5 ? 0 : 1) : e;
    switch (tr) {
      case 'zoom': {   // zoom-through: старый кадр влетает в камеру со смазом, новый выезжает из глубины
        frame(B, pb, 1.3 - .3 * ss(u), B.fx, B.fy, 1);
        const a = 1 - ss((u - .15) / .6);
        if (a > 0) { for (let k = 2; k >= 0; k--) frame(A, pa, 1 + 1.1 * u * u + k * .06 * u, .5, .5, a * (k ? .28 : 1)); }
        break; }
      case 'steam': frame(A, pa); frame(B, pb, 1, B.fx, B.fy, ss((u - .3) / .45)); fog(u, .13); break;
      case 'wipe': {   // по линии стола: мучная полоса уводит кадр по диагонали
        frame(A, pa); const x = W * (u * 1.25 - .12), sk = H * .22;
        ctx.save(); ctx.beginPath(); ctx.moveTo(-10, -10); ctx.lineTo(x + sk, -10); ctx.lineTo(x - sk, H + 10); ctx.lineTo(-10, H + 10); ctx.closePath(); ctx.clip(); frame(B, pb); ctx.restore();
        if (u > 0 && u < 1) { const g = ctx.createLinearGradient(x - 60, 0, x + 60, 0); g.addColorStop(0, 'rgba(255,248,236,0)'); g.addColorStop(.5, 'rgba(255,248,236,.75)'); g.addColorStop(1, 'rgba(255,248,236,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 60 + sk, 0); ctx.lineTo(x + 60 + sk, 0); ctx.lineTo(x + 60 - sk, H); ctx.lineTo(x - 60 - sk, H); ctx.closePath(); ctx.fill(); }
        break; }
      case 'iris': {   // круг = тесто: закрывается в ночь и раскрывается уже на новом кадре
        const R = Math.hypot(W, H) * .55, first = u < .5, r = first ? R * (1 - ss(u * 2)) : R * ss(u * 2 - 1);
        frame(first ? A : B, first ? pa : pb);
        ctx.save(); ctx.fillStyle = NOTTE; ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(W / 2, H / 2, Math.max(.1, r), 0, Math.PI * 2, true); ctx.fill('evenodd');
        ctx.strokeStyle = 'rgba(255,90,68,.9)'; ctx.lineWidth = Math.max(2, W / 500); ctx.beginPath(); ctx.arc(W / 2, H / 2, Math.max(.1, r), 0, 7); ctx.stroke(); ctx.restore();
        if (Math.abs(u - .5) < .12) label(B.label, H / 2 + 10, '#FF5A44');
        break; }
      case 'split': {   // диптих: слева уходит пицца (F05), справа въезжает печь (F06) — «куда она идёт»; затем всё сходится в новый кадр
        const k1 = ss(u / .55), k2 = ss((u - .55) / .45), d = W * .5 * k1;
        frame(A, pa);
        ctx.save(); ctx.beginPath(); ctx.rect(W - d, 0, d, H); ctx.clip(); ctx.translate(W / 2 - d / 2, 0); still(B.b, 1.05, .5, .55); ctx.restore();
        if (k1 > 0 && k2 < 1) { ctx.fillStyle = '#FFFDF7'; ctx.fillRect(W - d - 3, 0, 6, H); }
        if (k2 > 0) frame(B, pb, 1, B.fx, B.fy, k2);
        break; }
      case 'oven': {   // push-in сквозь окно печи: наезд в оранжевое нутро, вспышка жара, новый кадр
        const z = 1 + (mob ? .25 : .4) * ss(u / .6);
        frame(A, pa, z, .5, .56, 1 - ss((u - .55) / .25));
        frame(B, pb, 1.12 - .12 * ss((u - .35) / .65), B.fx, B.fy, ss((u - .35) / .35));
        const k = Math.sin(Math.PI * clamp(u * 1.2 - .1)); if (k > 0) { ctx.save(); ctx.globalCompositeOperation = 'screen'; const g = ctx.createRadialGradient(W / 2, H * .55, 0, W / 2, H * .55, Math.max(W, H) * .7);
          g.addColorStop(0, `rgba(255,140,50,${(.42 * k).toFixed(3)})`); g.addColorStop(1, 'rgba(255,90,30,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore(); }
        break; }
      case 'bon': {   // бумажный бон съезжает по рейке, печатает главу и уезжает
        frame(u < .5 ? A : B, u < .5 ? pa : pb);
        const y = u < .5 ? -H * (1 - ss(u / .42)) : -H * ss((u - .58) / .42);
        ctx.save(); ctx.translate(0, y); ctx.fillStyle = '#FFFDF7'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, 0); zig(H, 14, 18); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(22,21,15,.05)'; for (let yy = 40; yy < H; yy += 36) ctx.fillRect(0, yy, W, 1);
        label('DA LINO · COMANDA', H * .42, 'rgba(22,21,15,.6)', .018); label(B.label, H * .52, NOTTE, .04); ctx.restore();
        ctx.fillStyle = '#9aa0a5'; ctx.fillRect(0, 0, W, Math.max(6, H / 120));
        break; }
      case 'blinds': {   // жалюзи-ламели (как рейки тепловых ламп): полосы переворачиваются на новый кадр
        frame(A, pa); const n = 9, h = H / n;
        for (let i = 0; i < n; i++) { const k = ss(u * 1.7 - i * .08); if (k <= 0) continue; const hh = h * k, y = i * h + (h - hh) / 2;
          ctx.save(); ctx.beginPath(); ctx.rect(0, y, W, hh); ctx.clip(); frame(B, pb); ctx.restore();
          if (k < 1) { ctx.fillStyle = 'rgba(255,200,130,.35)'; ctx.fillRect(0, y, W, 2); ctx.fillRect(0, y + hh - 2, W, 2); } }
        break; }
      case 'tear': {   // бон отрывается по перфорации снизу вверх
        frame(B, pb); const y = H * (1 - ss(u)) ;
        ctx.save(); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, y); for (let x = W; x >= 0; x -= 22) ctx.lineTo(x, y + ((x / 22) % 2 ? 12 : 0)); ctx.closePath(); ctx.clip(); frame(A, pa); ctx.restore();
        if (u > 0 && u < 1) { ctx.strokeStyle = '#FFFDF7'; ctx.lineWidth = 3; ctx.beginPath(); for (let x = W; x >= 0; x -= 22) ctx.lineTo(x, y + ((x / 22) % 2 ? 12 : 0)); ctx.stroke(); }
        break; }
      case 'door': {   // зелёные створки двери траттории закрываются и открываются на новом кадре
        frame(u < .5 ? A : B, u < .5 ? pa : pb); const k = u < .5 ? ss(u / .45) : 1 - ss((u - .55) / .45), w = W / 2 * k;
        if (w > 0) { [[0, w], [W - w, w]].forEach(([x, ww]) => { ctx.fillStyle = '#1F5136'; ctx.fillRect(x, 0, ww, H); ctx.fillStyle = '#17402a'; ctx.fillRect(x + (x ? 0 : ww - 10), 0, 10, H);
            const gx = x + ww * .2, gw = ww * .6; if (gw > 20) { ctx.fillStyle = '#1D3557'; ctx.fillRect(gx, H * .22, gw, H * .5); ctx.strokeStyle = '#17402a'; ctx.lineWidth = 10; ctx.strokeRect(gx, H * .22, gw, H * .5); } });
          if (k > .9) label(B.label, H * .82, '#E8D3A2'); }
        break; }
      case 'blue': {   // финал: провал в синий час
        frame(A, pa); frame(B, pb, 1, B.fx, B.fy, ss(u)); const k = Math.sin(Math.PI * u); ctx.fillStyle = `rgba(29,53,87,${(.55 * k).toFixed(3)})`; ctx.fillRect(0, 0, W, H); break; }
      default: frame(A, pa); frame(B, pb, 1, B.fx, B.fy, ss(u));
    }
  }
  // ---------- цикл ----------
  let curC = -1, last = performance.now(), introT = 0, introStart = 0, vis = true, lastKey = '';
  if (intro && !RM) { introStart = performance.now() + 500; }
  new IntersectionObserver(([e]) => { vis = e.isIntersecting; }, { rootMargin: '10% 0px' }).observe(stage);
  const QP = new URLSearchParams(location.search);
  function tick(now) {
    requestAnimationFrame(tick);
    if (!vis || document.hidden) return;
    const vh = innerHeight, TW = .7 * vh;
    const R = CH.map(ch => box(ch).getBoundingClientRect());
    let c = 0; for (let i = 0; i < CH.length; i++) if (R[i].top <= TW / 2) c = i;
    const pOf = i => clamp(-R[i].top / Math.max(1, R[i].height - vh));
    let p = pOf(c);
    if (intro) { if (introStart && now > introStart) introT = .42 * ease((now - introStart) / 2400); p = Math.max(p, introT); if (introT < .42 && introStart) dirty = true; }
    const pt = c > 0 ? clamp((TW / 2 - R[c].top) / TW) : 1;
    const key = c + ':' + p.toFixed(4) + ':' + pt.toFixed(4);
    if (key !== lastKey || dirty) {
      lastKey = key; dirty = false;
      if (pt < 1 && c > 0) transition(CH[c - 1], pOf(c - 1), CH[c], p, CH[c].tr, pt); else frame(CH[c], p);
      onTick(c, pOf(c));
    }
    // ленивые клипы: активная ±2, дальние выгрузить
    CH.forEach((ch, i) => { if (ch.kind !== 'clip') return; if (Math.abs(i - c) <= 2) { if (i >= c - 1) vid(ch.id, i <= c + 1); } else if (Math.abs(i - c) > 3) drop(ch.id); });
    for (let i = Math.max(0, c - 1); i <= Math.min(CH.length - 1, c + 3); i++) { img(CH[i].a); img(CH[i].b); }
    if (c !== curC) { curC = c; onChapter(c, CH[c]); }
    // 3D-глава: прозрачность и маска-коробка сцены
    const ti = CH.findIndex(ch => ch.kind === 'three');
    if (ti >= 0) {
      let a = 0, mask = 0;
      const tIn = clamp((TW / 2 - R[ti].top) / TW), nx = ti + 1 < CH.length ? clamp((TW / 2 - R[ti + 1].top) / TW) : 0;
      if (R[ti].top < TW / 2 + vh) { a = ss(tIn); mask = 1 - ss(tIn); }
      if (nx > 0) a = Math.min(a, 1 - ss(nx * 1.6));
      onThree(a, mask);
    }
  }
  requestAnimationFrame(tick);
  return { chapters: CH, ready, get c() { return curC; } };
}
