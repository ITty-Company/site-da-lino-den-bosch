// «La Scatola» — процедурная афхал-коробка с Margherita (three.js r170), 7 частей: deksel, bodem, tomaat, kaas, oregano, doos, bon.
// STYLE_3D.md: поза = чистая функция прогресса pose(p) (обратимо, ?p= стоп-кадр):
// крышка на петле открывается (пар) → пицца поднимается → разлёт 7 частей по вертикали с выносками (Vector3.project) →
// тур bodem / kaas / oregano → слои снова вместе → нож-колесо 4 раза через центр, 8 кусков, один кусок едет к камере → пицца в коробку →
// крышка закрывается → бон ложится на крышку: «Klaar om af te halen». Hover: кусок приподнимается на пружине (аддитивно поверх позы).
// PostFX: UnrealBloom (слабый) + свой grade (виньетка, зерно 3 %, тёплый тон). Mobile: без composer/теней, DPR ≤ 1.5, меньше орегано.
// Режимы: 'full' (главная, sticky), 'idle' (kaart: drag-вращение, коробка открывается при добавлении в корзину — api.pulse()).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';   // приём mykindy/book3d: скруглённые грани картона
const RB = (w, h, d, r = .01) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) / 2 - 1e-4));

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ss = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const seg = (p, a, b) => clamp((p - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const backOut = x => { x = clamp(x); const c = 1.5; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function canvasTex(w, h, fn, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const vnoise = (x, z, s) => Math.sin(x * 9.1 + s) * Math.cos(z * 7.3 - s * .7) * .5 + Math.sin(x * 23.7 - z * 19.1 + s * 2.1) * .25;

// ---------- текстуры ----------
function cardTex() {   // белый гофрокартон: мелкие волокна + еле заметные гофры
  const t = canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#ddc296'; x.fillRect(0, 0, w, h); const r = rng(5);   // светлый крафт, как коробка в кадре F09
    for (let k = 0; k < 64; k++) { x.fillStyle = `rgba(160,150,130,${.03 + r() * .03})`; x.fillRect(0, k * 8, w, 3); }
    for (let k = 0; k < 2600; k++) { const v = 170 + r() * 70 | 0; x.fillStyle = `rgba(${v},${v - 8},${v - 20},.18)`; x.fillRect(r() * w, r() * h, 1 + r() * 3, 1); } });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function corrTex() {   // гофра + волокна крафта (bump)
  const t = canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#808080'; x.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 6) { const g = x.createLinearGradient(0, y, 0, y + 6); g.addColorStop(0, '#6a6a6a'); g.addColorStop(.5, '#959595'); g.addColorStop(1, '#6a6a6a'); x.fillStyle = g; x.fillRect(0, y, w, 6); }
    const r = rng(8); for (let k = 0; k < 1800; k++) { const v = 90 + r() * 90 | 0; x.strokeStyle = `rgba(${v},${v},${v},.35)`; x.beginPath(); const px = r() * w, py = r() * h; x.moveTo(px, py); x.lineTo(px + (r() - .5) * 14, py + (r() - .5) * 3); x.stroke(); } }, false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function edgeTex() {   // торец гофры — волна
  const t = canvasTex(256, 32, (x, w, h) => { x.fillStyle = '#cfb184'; x.fillRect(0, 0, w, h); x.strokeStyle = '#9c7f55'; x.lineWidth = 2; x.beginPath();
    for (let i = 0; i <= w; i += 2) x.lineTo(i, h / 2 + Math.sin(i / 4) * h * .32); x.stroke(); x.fillStyle = '#e3c99f'; x.fillRect(0, 0, w, 4); x.fillRect(0, h - 4, w, 4); });
  t.wrapS = THREE.RepeatWrapping; t.repeat.set(6, 1); return t;
}
function doughTex() {   // u — вокруг, v — по профилю (центр → борт → верх борта): подпалины-«леопард» на борту
  return canvasTex(1024, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ecd3a0'); g.addColorStop(.35, '#e2b878'); g.addColorStop(.62, '#c98d48'); g.addColorStop(.8, '#b77836'); g.addColorStop(1, '#e8cb94');
    x.fillStyle = g; x.fillRect(0, 0, w, h); const r = rng(17);
    for (let k = 0; k < 900; k++) { const yy = h * (.35 + r() * .5), rr = 1 + r() * (r() < .1 ? 9 : 3.5); x.fillStyle = `rgba(${50 + r() * 40 | 0},${25 + r() * 20 | 0},${10 + r() * 10 | 0},${.35 + r() * .5})`; x.beginPath(); x.ellipse(r() * w, yy, rr * 1.6, rr, 0, 0, 7); x.fill(); }
    for (let k = 0; k < 400; k++) { x.fillStyle = `rgba(255,248,230,${.2 + r() * .3})`; x.beginPath(); x.arc(r() * w, r() * h, .6 + r() * 1.6, 0, 7); x.fill(); }   // мука
  });
}
function crumbTex() {   // срез мякиша: поры
  return canvasTex(256, 64, (x, w, h) => { x.fillStyle = '#f0dcb0'; x.fillRect(0, 0, w, h); const r = rng(9);
    for (let k = 0; k < 260; k++) { x.fillStyle = `rgba(150,110,60,${.2 + r() * .35})`; x.beginPath(); x.ellipse(r() * w, r() * h, 1 + r() * 4, .8 + r() * 2.4, 0, 0, 7); x.fill(); } });
}
function sauceTex() {   // соус: тёмные пятна томата, светлые сгустки, жирные блики
  return canvasTex(512, 256, (x, w, h) => { x.fillStyle = '#a8261a'; x.fillRect(0, 0, w, h); const r = rng(23);
    for (let k = 0; k < 500; k++) { const c = r(); x.fillStyle = c < .5 ? `rgba(110,14,8,${.15 + r() * .3})` : c < .85 ? `rgba(220,70,40,${.15 + r() * .25})` : `rgba(255,190,120,${.25 + r() * .3})`; x.beginPath(); x.ellipse(r() * w, r() * h, 2 + r() * 10, 1 + r() * 5, r() * 3, 0, 7); x.fill(); } });
}
function cheeseTex() {   // подплавленный сыр: золотистые пятна
  return canvasTex(256, 128, (x, w, h) => { x.fillStyle = '#fbf3dd'; x.fillRect(0, 0, w, h); const r = rng(29);
    for (let k = 0; k < 40; k++) { const cx = r() * w, cy = r() * h * .6, rr = 4 + r() * 14, g = x.createRadialGradient(cx, cy, 0, cx, cy, rr); g.addColorStop(0, `rgba(214,160,70,${.35 + r() * .35})`); g.addColorStop(1, 'rgba(214,160,70,0)'); x.fillStyle = g; x.fillRect(cx - rr, cy - rr, rr * 2, rr * 2); } });
}
function backdrop(mob) {   // ночь: Notte сверху → Blu Taranto снизу, тёплое пятно лампы над коробкой
  return canvasTex(mob ? 512 : 1280, mob ? 1024 : 720, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#140f09'); g.addColorStop(.5, '#2b1a0d'); g.addColorStop(1, '#4a2a12');   // тёплая ночь кухни, как кадры F07–F09 x.fillStyle = g; x.fillRect(0, 0, w, h);
    const lg = x.createRadialGradient(w * .62, h * .38, 0, w * .62, h * .38, h * .75); lg.addColorStop(0, 'rgba(255,170,90,.38)'); lg.addColorStop(1, 'rgba(255,190,120,0)'); x.fillStyle = lg; x.fillRect(0, 0, w, h);
    const r = rng(4); for (let k = 0; k < 60; k++) { const cx = r() * w, cy = r() * h * .6, rr = 6 + r() * 30; const bg = x.createRadialGradient(cx, cy, 0, cx, cy, rr); bg.addColorStop(0, `rgba(255,200,130,${.03 + r() * .05})`); bg.addColorStop(1, 'rgba(255,200,130,0)'); x.fillStyle = bg; x.fillRect(cx - rr, cy - rr, rr * 2, rr * 2); }
  });
}
function steelTex() {   // стальной стол: шлифовка + мука
  const t = canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#7a7a7a'; x.fillRect(0, 0, w, h); const r = rng(13);
    for (let k = 0; k < 500; k++) { const v = 100 + r() * 80 | 0; x.strokeStyle = `rgba(${v},${v},${v},.25)`; x.beginPath(); const y = r() * h; x.moveTo(0, y); x.lineTo(w, y + (r() - .5) * 4); x.stroke(); }
    for (let k = 0; k < 900; k++) { x.fillStyle = `rgba(235,235,235,${.2 + r() * .5})`; x.beginPath(); x.arc(r() * w, r() * h, .5 + r() * 1.8, 0, 7); x.fill(); } }, false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); return t;
}
function bonTex(lines) {
  return canvasTex(320, 560, (x, w, h) => {
    x.fillStyle = '#FFFDF7'; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(22,21,15,.06)'; for (let y = 40; y < h; y += 28) { x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); }
    x.fillStyle = '#16150F'; x.textAlign = 'left';
    let y = 54; lines.forEach(([txt, sz, b, col]) => { x.font = `${b ? 700 : 400} ${sz}px "Courier Prime", "Courier New", monospace`; x.fillStyle = col || '#16150F'; if (txt === '--') { x.setLineDash([6, 5]); x.beginPath(); x.moveTo(20, y - 8); x.lineTo(w - 20, y - 8); x.stroke(); x.setLineDash([]); x.strokeStyle = 'rgba(22,21,15,.06)'; y += 18; return; } x.fillText(txt, 22, y); y += sz * 1.45; });
    x.save(); x.translate(w * .66, h * .82); x.rotate(-.24); x.strokeStyle = '#C8241B'; x.lineWidth = 5; x.strokeRect(-70, -34, 140, 62); x.fillStyle = '#C8241B'; x.font = '800 44px Fraunces, Georgia, serif'; x.textAlign = 'center'; x.fillText('VIA!', 0, 13); x.restore();
    x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < w; i += 16) { x.beginPath(); x.arc(i + 8, h, 6, 0, 7); x.fill(); }
  });
}

// ---------- геометрия ----------
const NS = 8, SL = Math.PI * 2 / NS, R = .66;
const DOUGH = [[0, 0], [.5, 0], [.6, .006], [.648, .03], [.672, .065], [.677, .1], [.664, .13], [.634, .146], [.598, .14], [.572, .108], [.552, .076], [.3, .07], [0, .07]];
const rimN = a => .5 + .5 * Math.sin(a * 13 + 1.3) * Math.cos(a * 7 - .4) + .25 * Math.sin(a * 29);
function wedgeCaps(points, a0, a1) {
  const sh = new THREE.Shape(); points.forEach(([r, y], k) => k ? sh.lineTo(r, y) : sh.moveTo(r, y));
  const g0 = new THREE.ShapeGeometry(sh), g1 = g0.clone();
  g0.rotateY(a0 - Math.PI / 2); g1.rotateY(a1 - Math.PI / 2);
  return [g0, g1];
}
function blobGeo(seed) {
  const g = new THREE.SphereGeometry(1, 18, 10), p = g.attributes.position, r = rng(seed);
  const a = r() * 6;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const f = 1 + .18 * Math.sin(x * 3 + a) * Math.cos(z * 4 - a) + .08 * Math.sin(y * 7 + a * 2);
    p.setXYZ(i, x * f, Math.max(-.2, y) * f, z * f); }
  g.computeVertexNormals(); return g;
}

function buildScatola(mob) {
  const root = new THREE.Group();
  const card = new THREE.MeshPhysicalMaterial({ map: cardTex(), bumpMap: corrTex(), bumpScale: 1.2, roughness: .84, color: 0xffffff, sheen: .6, sheenColor: new THREE.Color(0xffe2b0), sheenRoughness: .5 });
  const cardIn = new THREE.MeshStandardMaterial({ map: cardTex(), roughness: .92, color: 0xf3e9d8 });
  const edgeM = new THREE.MeshStandardMaterial({ map: edgeTex(), roughness: .9 });
  const paper = new THREE.MeshStandardMaterial({ color: 0xf6f1e4, roughness: .7, side: THREE.DoubleSide, transparent: true, opacity: .96 });
  const dough = new THREE.MeshStandardMaterial({ map: doughTex(), roughness: .78 });
  const crumb = new THREE.MeshStandardMaterial({ map: crumbTex(), roughness: .9, side: THREE.DoubleSide });
  const sauce = new THREE.MeshPhysicalMaterial({ map: sauceTex(), roughness: .32, clearcoat: .6, clearcoatRoughness: .25 });
  const cheese = new THREE.MeshPhysicalMaterial({ map: cheeseTex(), color: 0xffffff, roughness: .45, sheen: .6, sheenColor: new THREE.Color(0xfff6dc), clearcoat: .15 });
  const steel = new THREE.MeshPhysicalMaterial({ color: 0xdfe3e6, metalness: 1, roughness: .18, clearcoat: .4 });
  const handleM = new THREE.MeshStandardMaterial({ color: 0x1b1a14, roughness: .45 });
  const parts = [];
  const mk = (name, anchor) => { const g = new THREE.Group(); g.name = name; g.userData.anchor = new THREE.Vector3(...anchor); parts.push(g); return g; };
  const mesh = (geo, mat, g, pos, sh = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = sh && !mob; m.receiveShadow = !mob; if (pos) m.position.set(...pos); g.add(m); return m; };
  const W = 1.62, HT = .27, T = .022;   /* выше борт: толстые слои пиццы не протыкают закрытую крышку */
  // 6 Doos — лоток
  const tray = mk('doos', [W / 2, HT * .5, W / 2]);
  mesh(RB(W, T, W, .01), card, tray, [0, T / 2, 0]);
  const wallMats = [edgeM, edgeM, card, cardIn, card, cardIn];
  [[0, HT / 2, W / 2 - T / 2, W, HT, T], [0, HT / 2, -W / 2 + T / 2, W, HT, T], [W / 2 - T / 2, HT / 2, 0, T, HT, W - 2 * T], [-W / 2 + T / 2, HT / 2, 0, T, HT, W - 2 * T]].forEach(([x, y, z, w, h, d]) => {
    const m = new THREE.Mesh(RB(w, h, d, .01), card); m.position.set(x, y, z); m.castShadow = !mob; m.receiveShadow = !mob; tray.add(m); });
  // жиросборник-бумага (смятая)
  const pg = new THREE.PlaneGeometry(1.5, 1.5, 18, 18); pg.rotateX(-Math.PI / 2); const pp = pg.attributes.position;
  for (let i = 0; i < pp.count; i++) pp.setY(i, .004 * vnoise(pp.getX(i), pp.getZ(i), 2));
  pg.computeVertexNormals(); mesh(pg, paper, tray, [0, T + .006, 0], false);
  root.add(tray);
  // 0 Deksel — на петле у заднего края
  const lidPivot = mk('deksel', [0, .02, W]); lidPivot.position.set(0, HT, -W / 2);
  const lidTop = mesh(RB(W + .02, T, W + .02, .01), card, lidPivot, [0, T / 2, W / 2]);
  mesh(RB(W + .02, HT * .92, T, .01), card, lidPivot, [0, -HT * .46 + T, W + .01 - T / 2]);
  mesh(RB(T, HT * .6, W - .1, .01), card, lidPivot, [W / 2 + .01 - T / 2, -HT * .3 + T, W / 2]);
  mesh(RB(T, HT * .6, W - .1, .01), card, lidPivot, [-W / 2 - .01 + T / 2, -HT * .3 + T, W / 2]);
  // вентиляционные «ушки» — неглубокие тиснения
  for (const sx of [-1, 1]) mesh(new THREE.TorusGeometry(.05, .006, 6, 24), cardIn, lidPivot, [sx * .55, T + .002, W - .15]).rotation.x = Math.PI / 2;
  // бечёвка красно-белая крест-накрест (как в кадре F09) + бантик
  const twT = canvasTex(64, 8, (x, w, h) => { for (let i = 0; i < w; i += 8) { x.fillStyle = (i / 8) % 2 ? '#fdfaf2' : '#c8241b'; x.fillRect(i, 0, 8, h); } }); twT.wrapS = THREE.RepeatWrapping; twT.repeat.set(30, 1);
  const twM = new THREE.MeshStandardMaterial({ map: twT, roughness: .8 });
  const tw1 = mesh(new THREE.CylinderGeometry(.006, .006, W + .06, 8), twM, lidPivot, [-.32, T + .006, W / 2]); tw1.rotation.z = Math.PI / 2;
  const tw2 = mesh(new THREE.CylinderGeometry(.006, .006, W + .06, 8), twM, lidPivot, [-.32, T + .006, W / 2]); tw2.rotation.x = Math.PI / 2; tw2.position.x = -.32;
  tw1.position.set(0, T + .006, W * .62);
  for (const sg of [-1, 1]) { const loop = mesh(new THREE.TorusGeometry(.045, .006, 6, 20), twM, lidPivot, [-.32 + sg * .045, T + .012, W * .62]); loop.rotation.x = Math.PI / 2; loop.scale.set(1, .6, 1); }
  // живой штамп на крышке (CanvasTexture, перерисовывается: время на главной, состав корзины на /kaart/) — приём mykindy (имя на табличке)
  const stCv = document.createElement('canvas'); stCv.width = 640; stCv.height = 240; const logoT = new THREE.CanvasTexture(stCv); logoT.colorSpace = THREE.SRGBColorSpace; logoT.anisotropy = 4;
  function drawStamp(lines) { const x = stCv.getContext('2d'), w = stCv.width, h = stCv.height; x.clearRect(0, 0, w, h); x.save(); x.translate(w / 2, h / 2); x.rotate(-.035);
    x.strokeStyle = 'rgba(200,36,27,.85)'; x.lineWidth = 6; x.strokeRect(-w / 2 + 14, -h / 2 + 14, w - 28, h - 28); x.lineWidth = 2; x.strokeRect(-w / 2 + 24, -h / 2 + 24, w - 48, h - 48);
    x.fillStyle = 'rgba(200,36,27,.9)'; x.textAlign = 'center'; x.font = 'italic 500 74px Fraunces, Georgia, serif'; x.fillText('Da Lino', 0, -14);
    x.font = '700 29px "Courier Prime", monospace'; (lines || []).slice(0, 2).forEach((l, k) => x.fillText(String(l).slice(0, 34), 0, 36 + k * 34));
    x.globalCompositeOperation = 'destination-out'; const r = rng(55); for (let k = 0; k < 900; k++) { x.fillStyle = `rgba(0,0,0,${r() * .5})`; x.fillRect(r() * w - w / 2, r() * h - h / 2, 2, 2); }   // «резиновая» фактура
    x.restore(); logoT.needsUpdate = true; }
  drawStamp(['GRAAFSEWEG 145 · 073 614 5578']);
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(1.24, .465), new THREE.MeshStandardMaterial({ map: logoT, transparent: true, roughness: .7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); logo.rotation.x = -Math.PI / 2; logo.position.set(0, T + .003, W * .3); lidPivot.add(logo);
  root.add(lidPivot);
  // пицца: 8 кусков × 3 слоя + орегано (InstancedMesh)
  const pizza = new THREE.Group(); pizza.position.y = T + .01; root.add(pizza);
  const bodem = mk('bodem', [R * .72, .12, R * .72]), tomaat = mk('tomaat', [R * .6, .11, R * .45]), kaas = mk('kaas', [R * .55, .15, R * .2]);
  [bodem, tomaat, kaas].forEach(g => pizza.add(g));
  const slices = [];   // slices[s] = [mesh в bodem, в tomaat, в kaas]
  const TOMP = []; for (let k = 0; k <= 9; k++) { const r = .555 * (1 - k / 9); TOMP.push([r, .062 + (k ? .002 * Math.sin(k * 1.7) : 0)]); } TOMP.unshift([.56, .05]); TOMP.unshift([0, .046]); TOMP.splice(1, 0, [.5, .046]);
  for (let s = 0; s < NS; s++) {
    const a0 = s * SL, gB = new THREE.Group(), gT = new THREE.Group(), gK = new THREE.Group();
    const lg = new THREE.LatheGeometry(DOUGH.map(([r, y]) => new THREE.Vector2(r, y)), mob ? 10 : 22, a0, SL);
    const lp = lg.attributes.position; for (let i = 0; i < lp.count; i++) { const x = lp.getX(i), z = lp.getZ(i), y = lp.getY(i), r = Math.hypot(x, z); if (r > .56 && y > .04) { const a = Math.atan2(x, z), b = Math.max(0, rimN(a)) * ss((y - .04) / .08), k = 1 + .02 * b; lp.setXYZ(i, x * k, y + .02 * b, z * k); } }
    lg.computeVertexNormals(); mesh(lg, dough, gB);
    wedgeCaps(DOUGH, a0, a0 + SL).forEach(cg => mesh(cg, crumb, gB, null, false));
    // tomaat: тонкий слой, лёгкая волна
    const tg = new THREE.LatheGeometry([[0, .07], [.5, .07], [.552, .082], [.56, .108], [.538, .126], ...Array.from({ length: 8 }, (_, k) => [.52 * (1 - (k + 1) / 8), .13])].map(([r, y]) => new THREE.Vector2(r, y)), mob ? 10 : 22, a0, SL);
    const tp = tg.attributes.position; for (let i = 0; i < tp.count; i++) { const x = tp.getX(i), z = tp.getZ(i), y = tp.getY(i), r = Math.hypot(x, z), a = Math.atan2(x, z); const k = r > .45 ? 1 + .045 * Math.sin(a * 9 + 2) * Math.cos(a * 5) : 1; tp.setXYZ(i, x * k, y > .118 ? y + .012 * vnoise(x * 3, z * 3, 1) + .004 * Math.sin(x * 40) * Math.cos(z * 37) : y, z * k); }
    tg.computeVertexNormals(); mesh(tg, sauce, gT, null, false);
    bodem.add(gB); tomaat.add(gT); kaas.add(gK);
    slices.push([gB, gT, gK]);
  }
  // kaas: ~40 плавленых кусочков, каждый внутри своего куска
  const r1 = rng(31), CG = [0, 1, 2, 3, 4].map(k => blobGeo(40 + k));
  for (let s = 0; s < NS; s++) for (let k = 0; k < 5; k++) {
    const ang = (s + .14 + r1() * .72) * SL, rad = .1 + Math.sqrt(r1()) * .38;
    const m = new THREE.Mesh(CG[(s + k) % 5], cheese); m.scale.set(.055 + r1() * .035, .038 + r1() * .02, .05 + r1() * .035); m.position.set(Math.sin(ang) * rad, .14, Math.cos(ang) * rad); m.rotation.y = r1() * 3; m.castShadow = !mob;
    slices[s][2].add(m);
  }
  // oregano: хлопья
  const NO = mob ? 300 : 650, og = new THREE.IcosahedronGeometry(.011, 0); og.scale(1.6, .7, 1.2);
  const oreM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .85 });
  const ore = new THREE.InstancedMesh(og, oreM, NO); ore.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const OR = [], ro = rng(77), cA = new THREE.Color(0x2f4a16), cB = new THREE.Color(0x5c6a20), C = new THREE.Color();
  for (let i = 0; i < NO; i++) { const ang = ro() * Math.PI * 2, rad = Math.sqrt(ro()) * .54; const x = Math.sin(ang) * rad, z = Math.cos(ang) * rad;
    OR.push({ x, z, y: .175 + ro() * .02, yaw: ro() * 6.28, tilt: (ro() - .5) * 1.4, s: Math.floor(ang / SL) % NS, sc: .6 + ro() * .8 });
    ore.setColorAt(i, C.copy(cA).lerp(cB, ro())); }
  const oregano = mk('oregano', [R * .4, .18, -R * .1]); oregano.add(ore); pizza.add(oregano);
  // 7 Bon
  const bonM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .85, side: THREE.DoubleSide, transparent: true, alphaTest: .5 });
  const bon = mk('bon', [-.16, .4, 0]); const bonMesh = mesh(RB(.42, .74, .004, .002), bonM, bon); bonMesh.castShadow = false;
  root.add(bon);
  // рулон-нож (rotella)
  const wheel = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .008, 48), steel); disc.rotation.z = Math.PI / 2; wheel.add(disc);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .05, 16), handleM); hub.rotation.z = Math.PI / 2; wheel.add(hub);
  const fork = new THREE.Mesh(new THREE.BoxGeometry(.014, .2, .02), steel); fork.position.set(.035, .1, 0); wheel.add(fork);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(.025, .03, .36, 16), handleM); handle.position.set(.035, .36, 0); wheel.add(handle);
  wheel.visible = false; root.add(wheel);
  // порядок частей = выноски: 0 Deksel, 1 Bodem, 2 Tomaat, 3 Kaas, 4 Oregano, 5 Doos, 6 Bon
  const order = [lidPivot, bodem, tomaat, kaas, oregano, tray, bon];
  order.forEach(g => { g.userData.mats = []; g.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { if (!g.userData.mats.some(x => x.m === m)) g.userData.mats.push({ m, c: m.color ? m.color.clone() : null }); }); }); });
  return { drawStamp, root, parts: order, pizza, slices, ore, OR, wheel, disc, bonM, bonMesh, lidPivot, W, HT };
}

// разлёт: смещения слоёв над коробкой (y), at — порядок старта
const EXPL = [
  { o: [0, 1.85, -.1], at: 0 },      // deksel — выше всех, плашмя
  { o: [0, .0, 0], at: .3 },         // bodem (пицца уже поднята)
  { o: [0, .34, 0], at: .2 },        // tomaat
  { o: [0, .68, 0], at: .12 },       // kaas
  { o: [0, 1.02, 0], at: .06 },      // oregano
  { o: [0, 0, .42], at: .36 },       // doos — вперёд к камере
  { o: [-2.2, 1.45, .55], at: .4 },  // bon — слева, выноска влево
];
export const SC = { T0: .36, TD: .085, EXPL_A: .22, ASM_A: .6 };
const TOUR = [{ part: 1, off: [1.5, .55, 2.5] }, { part: 3, off: [1.5, .45, 2.4] }, { part: 4, off: [1.4, .5, 2.3] }];

export async function initScatola(opts) {
  const { canvas, mode = 'full', section, labels = [] } = opts;
  const mob = matchMedia('(max-width: 760px)').matches, RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const QP = new URLSearchParams(location.search), PFIX = mode === 'full' ? QP.get('p') : null;
  const prog = opts.onProgress || (() => {});
  prog(.1);
  if (!document.createElement('canvas').getContext('webgl2')) throw new Error('no webgl2');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mob, alpha: mode === 'idle', powerPreference: 'high-performance' });
  let dprMax = Math.min(devicePixelRatio || 1, 1.5), dprScale = 1, slowFx = 0, viewK = 0;
  renderer.setPixelRatio(dprMax); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = !mob; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  if (mode !== 'idle') { scene.background = new THREE.Color(0x22150a); /* тёплая ночь; кадр F09 тенью за сценой (bgPlane) */ scene.fog = new THREE.Fog(0x2a1a0e, 8, 17); }
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose(); scene.environmentIntensity = .38;
  const camera = new THREE.PerspectiveCamera(30, 1, .05, 40); scene.add(camera);
  // match-cut: кадр F09 (та же коробка на раздаче) лежит за сценой и растворяется в первые проценты скролла
  let bgPlane = null, bgAsp = 16 / 9;
  if (mode === 'full' && opts.matchSrc) { const tl = new THREE.TextureLoader(); const tex = tl.load(opts.matchSrc, t => { bgAsp = t.image.width / t.image.height; }); tex.colorSpace = THREE.SRGBColorSpace;
    bgPlane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
    bgPlane.renderOrder = -10; bgPlane.position.z = -30; camera.add(bgPlane); }
  scene.add(new THREE.HemisphereLight(0xffe2b8, 0x3a2412, .65));
  const key = new THREE.DirectionalLight(0xffc98a, 3.0); key.position.set(2.4, 4.2, 2.2); key.castShadow = !mob; key.shadow.mapSize.set(1536, 1536);
  Object.assign(key.shadow.camera, { left: -2.6, right: 2.6, top: 3.6, bottom: -1.4, near: .5, far: 14 }); key.shadow.bias = -.0004; key.shadow.normalBias = .02; scene.add(key);
  const rim = new THREE.DirectionalLight(0xffc27a, 1.6); rim.position.set(-3, 2.2, -2.6); scene.add(rim);
  const warm = new THREE.PointLight(0xff9b4a, 0, 2.4, 1.8); warm.position.set(0, 1.1, 0);
  const lamp = new THREE.SpotLight(0xffb870, 0, 9, .6, 1, 1.4); lamp.position.set(1.2, 4.2, 1.6); lamp.target.position.set(0, 1, 0); scene.add(lamp, lamp.target); scene.add(warm);
  prog(.3);
  if (document.fonts && document.fonts.load) { try { await Promise.race([Promise.all([document.fonts.load('700 26px "Courier Prime"'), document.fonts.load('800 44px Fraunces')]), new Promise(r => setTimeout(r, 1500))]); } catch (e) {} }
  const M = buildScatola(mob); const spinG = new THREE.Group(); spinG.add(M.root); scene.add(spinG);
  M.bonM.map = bonTex([['DA LINO', 30, 1], ['GRAAFSEWEG 145', 15, 0], ['--'], ['COMANDA 07', 20, 1], ['1× MARGHERITA', 22, 1], ['   kaas · tomaat', 15, 0], ['   oregano', 15, 0], ['--'], ['AFHALEN', 20, 1, '#C8241B'], ['073 614 5578', 22, 1]]); M.bonM.needsUpdate = true;
  // стальной стол
  const counter = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.6), mode === 'idle' ? new THREE.ShadowMaterial({ opacity: .22 }) : new THREE.MeshPhysicalMaterial({ color: 0x2e3236, metalness: .75, roughness: .5, roughnessMap: steelTex(), envMapIntensity: .12 }));
  counter.rotation.x = -Math.PI / 2; counter.position.y = -.001; counter.receiveShadow = true; scene.add(counter);
  const shT = canvasTex(256, 256, (x, w, h) => { const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(10,10,8,.55)'); g.addColorStop(1, 'rgba(10,10,8,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }, false);
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: shT, transparent: true, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.position.y = .002; scene.add(blob);
  // пар (функция времени и прогресса — без накопления)
  const NSt = mob ? 30 : 70, sg = new THREE.BufferGeometry(), sp = new Float32Array(NSt * 3), sSeed = []; const rs = rng(99);
  for (let i = 0; i < NSt; i++) sSeed.push({ x: (rs() - .5) * 1.0, z: (rs() - .5) * 1.0, o: rs(), w: rs() * 6 });
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const stM = new THREE.PointsMaterial({ color: 0xfff4e6, size: mob ? .09 : .07, transparent: true, opacity: 0, depthWrite: false, map: shT.clone() });
  stM.map = canvasTex(64, 64, (x, w, h) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }, false);
  const steam = new THREE.Points(sg, stM); M.root.add(steam);
  prog(.5);
  let composer = null, grade = null;
  if (!mob && !QP.has('nofx') && mode === 'full') {
    const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { ShaderPass }, { OutputPass }] = await Promise.all([
      import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'), import('three/addons/postprocessing/UnrealBloomPass.js'),
      import('three/addons/postprocessing/ShaderPass.js'), import('three/addons/postprocessing/OutputPass.js')]);
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(512, 512), .16, .5, .9));
    grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uT: { value: 0 } },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform sampler2D tDiffuse;uniform float uT;varying vec2 vUv;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}void main(){vec4 c=texture2D(tDiffuse,vUv);if(!(c.r==c.r))c=vec4(0.,0.,0.,1.);vec2 d=vUv-.5;float v=1.-dot(d,d)*.7;c.rgb*=mix(.7,1.,v);c.rgb=mix(c.rgb,c.rgb*vec3(1.08,1.0,.86),.7);float l=dot(c.rgb,vec3(.299,.587,.114));c.rgb=mix(vec3(l),c.rgb,1.06);c.rgb+=(h(vUv*vec2(1280.,720.)+uT)-.5)*.045;gl_FragColor=c;}' });
    composer.addPass(grade); composer.addPass(new OutputPass());
  }
  prog(.65);
  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(dprMax * dprScale); renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.fov = (mob ? 40 : 30) * (w / h < 1 ? 1.25 : 1);
    if (mode === 'full' && !mob) camera.setViewOffset(w, h, -w * .12 * viewK, 0, w, h); else if (mode === 'full') camera.setViewOffset(w, h, 0, h * .03, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    if (composer) { composer.setPixelRatio(dprMax * dprScale); composer.setSize(w, h); }
  }
  addEventListener('resize', resize); resize();

  // ---------- поза ----------
  const { T0, TD, EXPL_A, ASM_A } = SC;
  const DIM = new THREE.Color(0x3b4250);
  function setFocus(idx, amt) { M.parts.forEach((g, i) => { const d = idx < 0 || i === idx ? 0 : amt * .5; g.userData.mats.forEach(o => { if (o.c) o.m.color.copy(o.c).lerp(DIM, d); }); }); }
  function partE(i, p) { const ex = EXPL[i]; return ss(seg(p, EXPL_A + ex.at * .12, EXPL_A + .08 + ex.at * .12)) * (1 - ss(seg(p, ASM_A + (.4 - ex.at) * .05, ASM_A + .04 + (.4 - ex.at) * .05))); }
  const hovS = Array.from({ length: NS }, () => ({ v: 0, x: 0 }));
  let idleOpen = 0, idleTarget = 0, idleUntil = 0;
  const DM = new THREE.Matrix4(), Q = new THREE.Quaternion(), E3 = new THREE.Euler(), S3 = new THREE.Vector3(), P3 = new THREE.Vector3(), W3 = new THREE.Vector3();
  const st = { lid: 0, rise: 0, cut: 0, spread: 0, out: 0, bon: 0, steam: 0 };
  function stages(p, tsec) {
    if (mode === 'idle') { const o = idleOpen; return { lid: o, rise: o * .35, cut: 1, spread: o * .2, out: 0, bon: Math.max(0, 1 - o * 3), steam: o, wheel: -1 }; }   /* idle: бон лежит на крышке, читается состав корзины */
    const lid = ss(seg(p, .05, .13)) * (1 - backOut(seg(p, .875, .93)));
    const rise = ss(seg(p, .13, .21)) * (1 - ss(seg(p, .8, .875)));
    const cutT = seg(p, .63, .74);
    const spread = ss(seg(p, .74, .77)) * (1 - ss(seg(p, .795, .82)));
    const out = ss(seg(p, .745, .775)) * (1 - ss(seg(p, .79, .81)));
    const bon = ss(seg(p, .93, .985));
    const steam = ss(seg(p, .06, .12)) * (1 - ss(seg(p, .26, .32))) + ss(seg(p, .64, .7)) * (1 - ss(seg(p, .84, .88))) * .6;
    return { lid, rise, cut: p > .74 ? 1 : cutT, spread, out, bon, steam, wheel: p > .625 && p < .75 ? cutT : -1 };
  }
  function pose(p, tsec) {
    const S = stages(p, tsec);
    const H = M.HT;
    // крышка
    const lidA = -1.95 * S.lid;
    M.lidPivot.position.set(0, H, -M.W / 2); M.lidPivot.rotation.set(lidA, 0, 0);
    const eL = mode === 'idle' ? 0 : partE(0, p);
    M.lidPivot.position.y += EXPL[0].o[1] * eL; M.lidPivot.position.z += EXPL[0].o[2] * eL; M.lidPivot.rotation.x = lerp(lidA, -.08, eL);
    // лоток
    const eD = mode === 'idle' ? 0 : partE(5, p); M.parts[5].position.set(EXPL[5].o[0] * eD, EXPL[5].o[1] * eD, EXPL[5].o[2] * eD);
    // пицца: подъём + слои
    M.pizza.position.y = .032 + S.rise * .62 + (mode === 'idle' ? .02 * Math.sin(tsec * 2) * idleOpen : 0);
    M.pizza.rotation.set(-.12 * S.rise * (1 - S.cut * .7), 0, 0);
    [1, 2, 3, 4].forEach(i => { const e = mode === 'idle' ? 0 : partE(i, p); M.parts[i].position.set(EXPL[i].o[0] * e, EXPL[i].o[1] * e, EXPL[i].o[2] * e); });
    // куски: разрез → лёгкое раздвигание, кусок 0 к камере
    for (let s = 0; s < NS; s++) {
      const mid = (s + .5) * SL, dx = Math.sin(mid), dz = Math.cos(mid);
      const r = S.spread * .045 + (s === 0 ? S.out * .55 : 0), lift = hovS[s].x + (s === 0 ? S.out * .08 : 0);
      M.slices[s].forEach(g => { g.position.set(dx * r, lift, dz * r); });
    }
    // орегано по кускам
    for (let i = 0; i < M.OR.length; i++) {
      const o = M.OR[i], mid = (o.s + .5) * SL, r = S.spread * .045 + (o.s === 0 ? S.out * .55 : 0), lift = hovS[o.s].x + (o.s === 0 ? S.out * .08 : 0);
      E3.set(o.tilt, o.yaw, 0); Q.setFromEuler(E3); S3.setScalar(o.sc); P3.set(o.x + Math.sin(mid) * r, o.y + lift, o.z + Math.cos(mid) * r); DM.compose(P3, Q, S3); M.ore.setMatrixAt(i, DM);
    }
    M.ore.instanceMatrix.needsUpdate = true;
    // нож-колесо: 4 прохода через центр
    if (S.wheel >= 0 && mode === 'full') {
      const k = Math.min(3, Math.floor(S.wheel * 4)), u = S.wheel * 4 - k, ang = k * Math.PI / 4 + Math.PI / 8 * 0;
      const d = lerp(-.78, .78, ss(u)), y0 = M.pizza.position.y + .14 + Math.sin(Math.PI * u) * -.01;
      const edge = Math.min(u, 1 - u); M.wheel.visible = true; M.wheel.position.set(Math.sin(ang) * d, y0 + .16 * (1 - ss(edge / .1)), Math.cos(ang) * d);
      M.wheel.rotation.set(0, ang + Math.PI / 2, 0); M.disc.rotation.x = -d * 8;
    } else M.wheel.visible = false;
    // бон: под коробкой (торчит) → разлёт сбоку → на крышке
    const bonG = M.parts[6], eB = mode === 'idle' ? 0 : partE(6, p);
    if (S.bon > 0) {
      const b = S.bon, top = H + M.HT * 0 + .045;
      bonG.position.set(lerp(-.7, .25, ss(b)), lerp(1.1, top, backOut(b)), lerp(1.3, .25, ss(b)));
      bonG.rotation.set(lerp(-.2, -Math.PI / 2, ss(b)), 0, lerp(.3, -.18, ss(b)));
    } else {
      bonG.position.set(lerp(.62, EXPL[6].o[0], eB), lerp(.012, EXPL[6].o[1], eB), lerp(.62, EXPL[6].o[2], eB));
      bonG.rotation.set(lerp(-Math.PI / 2, -.12, eB), 0, lerp(.5, -.1, eB));
      bonG.visible = true;
    }
    // пар
    stM.opacity = .35 * S.steam;
    if (S.steam > .01) { const arr = sg.attributes.position.array, base = M.pizza.position.y + .12;
      for (let i = 0; i < NSt; i++) { const s0 = sSeed[i], u = (tsec * .18 + s0.o) % 1; arr[i * 3] = s0.x + Math.sin(u * 5 + s0.w) * .06; arr[i * 3 + 1] = base + u * .9; arr[i * 3 + 2] = s0.z; }
      sg.attributes.position.needsUpdate = true; steam.visible = true; } else steam.visible = false;
    warm.intensity = (S.steam * .6 + (mode === 'full' ? ss(seg(p, .93, 1)) * .5 : 0));
    lamp.intensity = mode === 'full' ? 4 * ss(seg(p, .18, .3)) * (1 - ss(seg(p, .8, .9))) : 0;
    // вращение всего
    const spin = mode === 'idle' ? dragS.off + (RM ? 0 : tsec * .18) : lerp(0, .35, ss(seg(p, .04, .4))) + lerp(0, -.5, ss(seg(p, .82, 1))) + (RM || PFIX ? 0 : Math.sin(tsec * .3) * .03);
    spinG.rotation.set(mode === 'idle' ? dragS.tilt : 0, spin, 0); spinG.position.y = RM || PFIX ? 0 : Math.sin(tsec * .9) * .02;   /* idle-покачивание */ spinG.updateMatrixWorld(true);
    // фокус тура
    let fi = -1, fa = 0;
    if (mode === 'full' && p >= T0 && p < T0 + TD * 3) { const k = Math.min(2, Math.floor((p - T0) / TD)), u = (p - T0) % TD / TD; fi = TOUR[k].part; fa = ss(seg(u, .1, .3)) * (1 - ss(seg(u, .85, 1))); }
    setFocus(fi, fa);
    // камера
    if (mode === 'idle') { camP.set(1.45, 2.35, 2.25); tgt.set(0, .2, 0); return; }
    let a, b, t;
    if (p < .05) { a = b = 'intro'; t = 0; }
    else if (p < .2) { a = 'intro'; b = 'open'; t = seg(p, .05, .2); }
    else if (p < .3) { a = 'open'; b = 'wide'; t = seg(p, .2, .3); }
    else if (p < T0) { a = b = 'wide'; t = 0; }
    else if (p < T0 + TD * 3) { const q = (p - T0) / TD + .3, k = Math.min(2, Math.floor(q)); a = k === 0 ? 'wide' : k - 1; b = k; t = Math.min(1, (q - k) / .6); }
    else if (p < .63) { a = 2; b = 'cut'; t = seg(p, T0 + TD * 3, .63); }
    else if (p < .82) { a = b = 'cut'; t = 0; }
    else { a = 'cut'; b = 'end'; t = seg(p, .82, .92); }
    shot(a, A1, A2); shot(b, B1, B2); const e = ss(t);
    tgt.lerpVectors(A2, B2, e); SA.setFromVector3(A1.sub(A2)); SB.setFromVector3(B1.sub(B2));
    let dT = SB.theta - SA.theta; if (dT > Math.PI) dT -= Math.PI * 2; if (dT < -Math.PI) dT += Math.PI * 2;
    SC3.set(lerp(SA.radius, SB.radius, e) * (1 + .15 * Math.sin(Math.PI * e) * Math.min(1, Math.abs(dT))), lerp(SA.phi, SB.phi, e), SA.theta + dT * e);
    camP.setFromSpherical(SC3).add(tgt);
    if (p > .74 && p < .82) { const o = ss(seg(p, .745, .775)) * (1 - ss(seg(p, .79, .815))); camP.lerp(W3.set(.2, 2.0, 2.5), o * .35); }
  }
  const camP = new THREE.Vector3(), tgt = new THREE.Vector3(), A1 = new THREE.Vector3(), A2 = new THREE.Vector3(), B1 = new THREE.Vector3(), B2 = new THREE.Vector3();
  const SA = new THREE.Spherical(), SB = new THREE.Spherical(), SC3 = new THREE.Spherical();
  let spinDrag = 0, hoverSlice = -1; const dragS = { off: 0, tilt: 0 };
  function anchorWorld(i, out) { const g = M.parts[i]; return out.copy(g.userData.anchor).applyMatrix4(g.matrixWorld); }
  function shot(name, outP, outT) {
    if (name === 'intro') { if (mob) { outP.set(0, 2.2, 5.4); outT.set(0, .35, 0); } else { outP.set(0, 1.3, 6.1); outT.set(0, .78, 0); } }   // ракурс кадра F09 (фронтально, чуть сверху)
    else if (name === 'open') { outP.set(2.2, 2.9, 3.4); outT.set(0, .45, 0); }
    else if (name === 'wide') { outP.set(3.9, 2.7, 6.8); outT.set(.3, 1.15, 0); }
    else if (name === 'cut') { outP.set(.9, 3.4, 2.5); outT.set(0, .55, 0); }
    else if (name === 'end') { outP.set(-2.4, 2.5, 3.7); outT.set(0, .15, 0); }
    else { const T = TOUR[name]; anchorWorld(T.part, outT); outT.x -= .1; outP.copy(outT).add(W3.set(...T.off)); }
  }
  // ---------- выноски ----------
  function placeLabels(p) {
    if (!labels.length || mob) return;
    const w = canvas.clientWidth, h = canvas.clientHeight, colX = w * .74, TOP = 110, BOT = h - 70, G = 58;
    const tourK = p >= T0 && p < T0 + TD * 3 ? Math.floor((p - T0) / TD) : -1, tourPart = tourK >= 0 ? TOUR[tourK].part : -1;
    const pos = [];
    labels.forEach((el, i) => {
      anchorWorld(i, W3); W3.project(camera);
      let a = 0;
      if (p > .26 && p < T0) a = ss(seg(p, .26 + i * .004, .275 + i * .004)) * (1 - ss(seg(p, T0 - .01, T0)));
      if (tourK >= 0) a = i === tourPart ? ss(seg((p - T0) % TD / TD, .25, .45)) * (1 - ss(seg((p - T0) % TD / TD, .88, 1))) : 0;
      const sx = (W3.x * .5 + .5) * w, sy = (-W3.y * .5 + .5) * h;
      if (W3.z > 1 || sx < 0 || sx > w || sy < 0 || sy > h) a = 0;
      if (!el._w) el._w = el.offsetWidth || 230;
      const col = Math.min(w - 50 - 230, tourK >= 0 ? sx + 140 : Math.max(colX, sx + 70));
      pos.push({ el, a, sx, sy, col, y: sy });
    });
    if (pos[6]) pos[6].left = true;
    const vis = pos.filter(o => o.a > 0 && !o.left).sort((a, b) => a.y - b.y);
    for (let k = 0; k < vis.length; k++) vis[k].y = Math.max(TOP, k ? Math.max(vis[k].y, vis[k - 1].y + G) : vis[k].y);
    if (vis.length) { const over = vis[vis.length - 1].y - BOT; if (over > 0) for (let k = vis.length - 1; k >= 0; k--) vis[k].y = Math.min(vis[k].y - over, k < vis.length - 1 ? vis[k + 1].y - G : Infinity); }
    pos.forEach(o => {
      if (o.left) { const dxl = 110, dy = -30; o.el.classList.add('slabel--l'); o.el.style.opacity = o.a.toFixed(3); o.el.style.visibility = o.a > 0 ? 'visible' : 'hidden';
        o.el.style.transform = `translate(${o.sx.toFixed(1)}px, ${o.sy.toFixed(1)}px)`; o.el.style.setProperty('--lead', Math.hypot(dxl, dy).toFixed(0) + 'px'); o.el.style.setProperty('--ang', Math.atan2(dy, -dxl).toFixed(3) + 'rad'); o.el.style.setProperty('--dy', dy + 'px');
        const b = o.el.firstElementChild; b.style.paddingLeft = '0px'; b.style.left = (-dxl - 12 - (o.el._w || 230)) + 'px'; return; }
      const dx = Math.max(30, o.col - o.sx), dy = o.y - o.sy;
      o.el.style.opacity = o.a.toFixed(3); o.el.style.visibility = o.a > 0 ? 'visible' : 'hidden';
      o.el.style.transform = `translate(${o.sx.toFixed(1)}px, ${o.sy.toFixed(1)}px)`;
      o.el.style.setProperty('--lead', Math.hypot(dx, dy).toFixed(0) + 'px'); o.el.style.setProperty('--ang', Math.atan2(dy, dx).toFixed(3) + 'rad'); o.el.style.setProperty('--dy', dy.toFixed(0) + 'px');
      o.el.firstElementChild.style.paddingLeft = (dx + 12).toFixed(0) + 'px'; o.el.firstElementChild.style.left = '0px'; o.el.classList.remove('slabel--l');
    });
  }
  // ---------- курсор / hover / drag ----------
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(-9, -9); let mx = 0, my = 0, smx = 0, smy = 0;
  const host = canvas.closest('section') || canvas.parentElement;
  if (!mob) host.addEventListener('pointermove', ev => { const b = canvas.getBoundingClientRect(); mouse.set(((ev.clientX - b.left) / b.width) * 2 - 1, -((ev.clientY - b.top) / b.height) * 2 + 1); mx = mouse.x; my = mouse.y; }, { passive: true });
  if (mode === 'idle') {
    let down = false, lx = 0; const el = canvas.parentElement;
    el.addEventListener('pointerdown', e => { down = true; lx = e.clientX; try { el.setPointerCapture(e.pointerId); } catch (er) {} });
    let ly = 0; el.addEventListener('pointerdown', e => { ly = e.clientY; if (window.gsap) window.gsap.killTweensOf(dragS); });
    el.addEventListener('pointermove', e => { if (!down) return; dragS.off += (e.clientX - lx) / 110; dragS.tilt = clamp(dragS.tilt + (e.clientY - ly) / 400, -.5, .5); lx = e.clientX; ly = e.clientY; });
    const up = () => { if (!down) return; down = false; if (window.gsap) window.gsap.to(dragS, { off: 0, tilt: 0, duration: 1.4, ease: 'elastic.out(1,.45)' }); else { dragS.off = 0; dragS.tilt = 0; } };   // упругий возврат (mykindy)
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('click', () => api.pulse());
  }
  const pizzaMeshes = []; M.slices.forEach((arr, s) => arr.forEach(g => g.traverse(o => { if (o.isMesh) { o.userData.slice = s; pizzaMeshes.push(o); } })));
  function hover() {
    if (mob || mouse.x < -2) return;
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects(pizzaMeshes, false)[0];
    const idx = hit ? hit.object.userData.slice : -1;
    if (idx !== hoverSlice) { hoverSlice = idx; opts.onHover && opts.onHover(idx >= 0); }
  }
  // ---------- цикл ----------
  let ps = PFIX != null ? +PFIX : 0, vis = true, last = performance.now(), slow = 0, fast = 0, warmN = 0;
  new IntersectionObserver(([e]) => { vis = e.isIntersecting; }, { rootMargin: '20% 0px' }).observe(canvas);
  function progress() { if (!section) return 0; const b = section.getBoundingClientRect(); return clamp(-b.top / Math.max(1, b.height - innerHeight)); }
  let resolveWarm; const warmed = new Promise(res => resolveWarm = res);
  let paused = !!opts.startPaused;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if ((!vis || document.hidden || paused) && warmN >= 24) return;
    const target = PFIX != null ? +PFIX : (opts.getP ? opts.getP() : progress());
    ps += (target - ps) * (RM || QP.has('rec') ? 1 : 1 - Math.exp(-5 * dt));
    if (Math.abs(target - ps) < 1e-5) ps = target;
    smx += (mx - smx) * .05; smy += (my - smy) * .05;
    const ts = PFIX != null ? 0 : now / 1000;
    if (mode === 'idle') { if (idleUntil && now > idleUntil) { idleTarget = 0; idleUntil = 0; } idleOpen += (idleTarget - idleOpen) * (1 - Math.exp(-4 * dt)); }
    hovS.forEach((hh, i) => { const t = i === hoverSlice ? .07 : 0; hh.v += ((t - hh.x) * 190 - hh.v * 19) * dt; hh.x += hh.v * dt; });
    pose(ps, ts);
    if (mob && mode === 'full') { const ex = ss(seg(ps, .2, .3)) * (1 - ss(seg(ps, .6, .66))); camP.sub(tgt).multiplyScalar(lerp(1.08, .8, ex)).add(tgt); camP.x -= .45 * ex; tgt.x -= .45 * ex; }
    camera.position.copy(camP); if (!RM && mode === 'full' && PFIX == null) { camera.position.x += smx * .12; camera.position.y += smy * .07; }
    camera.lookAt(tgt);
    if (mode === 'full' && !mob) { const vk = ss(seg(ps, .02, .14)); if (Math.abs(vk - viewK) > 1e-4) { viewK = vk; resize(); } }
    if (bgPlane) { const o = Math.max(1 - ss(seg(ps, .012, .09)), .14 * (1 - ss(seg(ps, .9, 1)))); bgPlane.visible = o > .002; bgPlane.material.opacity = o; const hh = 2 * 30 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), ww = hh * camera.aspect;
      const sc = Math.max(ww, hh * bgAsp); bgPlane.scale.set(sc, sc / bgAsp, 1); }
    if (grade) grade.uniforms.uT.value = ts * 60 % 1000;
    if (composer) composer.render(); else renderer.render(scene, camera);
    placeLabels(ps); hover();
    if (opts.onFrame) opts.onFrame(ps);
    if (dt > 1 / 40) { slow += dt; fast = 0; } else { fast += dt; slow = Math.max(0, slow - dt * .5); }
    if (dt > .034 && warmN >= 24) slowFx++; else slowFx = Math.max(0, slowFx - 1);
    if (composer && slowFx > 24) { composer = null; grade = null; }
    if (slow > 1 && dprScale > .6) { dprScale -= .12; slow = 0; resize(); }
    if (fast > 4 && dprScale < 1) { dprScale = Math.min(1, dprScale + .06); fast = 0; resize(); }
    if (warmN < 24) { warmN++; prog(.65 + .35 * warmN / 24); if (warmN === 24) resolveWarm(); }
  }
  const api = { get p() { return ps; }, renderer, setStamp(lines) { M.drawStamp(lines); },
    setBon(items) { const old = M.bonM.map; M.bonM.map = bonTex([['DA LINO', 30, 1], ['GRAAFSEWEG 145', 15, 0], ['--'], ...items.slice(0, 7).map(t => [t, 18, 1]), ['--'], ['AFHALEN', 20, 1, '#C8241B'], ['073 614 5578', 22, 1]]); M.bonM.needsUpdate = true; if (old) old.dispose(); }, pause(b) { paused = !!b; }, pulse() { if (mode !== 'idle') return; idleTarget = 1; idleUntil = performance.now() + 1900; } };
  if (QP.has('debug')) window.__scatola = { renderer, scene, camera, M, composer };
  requestAnimationFrame(frame);
  await Promise.race([warmed, new Promise(res => setTimeout(res, 4000))]);
  prog(1);
  return api;
}
