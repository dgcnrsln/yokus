/* Cadde tabelaları: ışıklı kutu, kutu harf, ahşap ve boyalı tabela, bayrak tabela, cam yazısı,
   üst kat levhaları, kiralık afişi, sokak/kapı levhaları ve trafik işaretleri.
   İşletme adları ve telefonlar kurmacadır. */
import * as THREE from 'three';

const rand = (a, b) => a + Math.random() * (b - a);
const F = {
  mont: ['800', 'Montserrat', 'Arial,sans-serif'], monts: ['600', 'Montserrat', 'Arial,sans-serif'], osw: ['600', 'Oswald', '"Arial Narrow",Arial,sans-serif'], anton: ['400', 'Anton', 'Impact,sans-serif'],
  play: ['800', '"Playfair Display"', 'Georgia,serif'], pac: ['400', 'Pacifico', 'Georgia,cursive'], lob: ['400', 'Lobster', 'Georgia,cursive'], bar: ['600', '"Barlow Condensed"', '"Arial Narrow",Arial,sans-serif'], barb: ['700', '"Barlow Condensed"', '"Arial Narrow",Arial,sans-serif'],
};
const font = (k, s) => `${F[k][0]} ${s}px ${F[k][1]},${F[k][2]}`;
export const SIGN_FONTS = Object.keys(F).map((k) => `${F[k][0]} 40px ${F[k][1]}`);

/* t: box = ışıklı kutu, ch = kutu harf, wood = ahşap üstüne oyma, paint = boyalı sac */
const TEL = (n) => `0212 000 ${n}`;
export const SHOPS = [
  { n: 'Başak Fırın', s: 'EKMEK  ·  SİMİT  ·  POĞAÇA', f: 'lob', t: 'box', bg: '#6b2f12', fg: '#fff3d6', ac: '#f0b545', ic: 'wheat', b: 'FIRIN' },
  { n: 'MOLA KAHVE', s: 'KAHVE & TATLI', f: 'mont', t: 'ch', pan: 'slat', bg: '#4a3020', fg: '#ffffff', ac: '#ffffff', ic: 'cup', b: 'KAHVE', r: 1 },
  { n: 'DEFNE ECZANESİ', f: 'mont', t: 'ch', pan: 'alu', bg: '#f1f1ee', fg: '#cf1420', ac: '#cf1420', ic: 'E', b: 'ECZANE' },
  { n: 'ÖZLEM BAKKAL', s: 'GIDA  ·  SÜT ÜRÜNLERİ  ·  GAZETE', f: 'anton', t: 'box', bg: '#f6c51b', fg: '#b3121b', ac: '#1d3f8f', ic: 'basket', tel: '18 42', b: 'BAKKAL', stripe: '#b3121b' },
  { n: 'Salon Kemal', s: 'ERKEK KUAFÖRÜ', f: 'play', t: 'paint', bg: '#14181c', fg: '#ead9b0', ac: '#b9322f', ic: 'scis', b: 'BERBER', r: 1 },
  { n: 'Satırarası Kitabevi', s: 'KİTAP  ·  KIRTASİYE  ·  SAHAF', f: 'play', t: 'wood', bg: '#1d3b34', fg: '#ecd9a4', ac: '#ecd9a4', ic: 'book', b: 'KİTAP' },
  { n: 'Papatya Çiçekçilik', s: 'DÜĞÜN  ·  NİŞAN  ·  AÇILIŞ', f: 'pac', t: 'box', bg: '#f7f4ea', fg: '#2f6b3a', ac: '#d8547c', ic: 'flower', tel: '27 60', b: 'ÇİÇEK', r: 1 },
  { n: 'EGEM MARKET', s: 'MANAV  ·  ŞARKÜTERİ  ·  TEMİZLİK', f: 'mont', t: 'box', bg: '#c5161d', fg: '#ffffff', ac: '#ffd21f', ic: 'basket', b: 'MARKET', stripe: '#ffd21f' },
  { n: 'USTA DÖNER', s: 'ET & TAVUK DÖNER  ·  PAKET SERVİS', f: 'anton', t: 'box', bg: '#1a1a1a', fg: '#ffb81c', ac: '#e23b24', ic: 'doner', tel: '33 05', b: 'DÖNER' },
  { n: 'Simit Evi', s: 'TAŞ FIRIN', f: 'lob', t: 'ch', pan: 'alu', bg: '#c8742a', fg: '#fff6e2', ac: '#fff6e2', ic: 'ring', b: 'SİMİT', r: 1 },
  { n: 'YÖREM LOKANTASI', s: 'GÜNLÜK EV YEMEKLERİ', f: 'osw', t: 'ch', pan: 'alu', bg: '#5c1a1b', fg: '#f7ecd2', ac: '#f7ecd2', ic: 'fork', b: 'LOKANTA' },
  { n: 'İĞNE İPLİK TERZİ', s: 'TADİLAT  ·  DİKİM  ·  FERMUAR', f: 'osw', t: 'paint', bg: '#e6dfcf', fg: '#26323c', ac: '#a83a32', ic: 'needle', tel: '41 17', b: 'TERZİ' },
  { n: 'Çınaraltı Çay Evi', f: 'play', t: 'wood', bg: '#5a3a22', fg: '#f3e3bd', ac: '#f3e3bd', ic: 'tea', b: 'ÇAY', r: 1 },
  { n: 'SAÇ ATÖLYESİ', s: 'KUAFÖR  ·  GÜZELLİK', f: 'monts', t: 'ch', pan: 'alu', bg: '#222326', fg: '#f3efe8', ac: '#d9a7a0', ic: 'scis', b: 'KUAFÖR', r: 1 },
  { n: 'GÖZDE OPTİK', s: 'GÖZLÜK  ·  LENS', f: 'mont', t: 'ch', pan: 'alu', bg: '#e9edf0', fg: '#12539b', ac: '#12539b', ic: 'glass', b: 'OPTİK' },
  { n: 'KÖŞE BÜFE', s: 'TOST  ·  AYRAN  ·  SOĞUK İÇECEK', f: 'anton', t: 'box', bg: '#124a9c', fg: '#ffffff', ac: '#ffcf24', ic: 'toast', b: 'BÜFE', stripe: '#ffcf24' },
  { n: 'Leylak Pastanesi', s: '1974’TEN BERİ', f: 'pac', t: 'ch', pan: 'alu', bg: '#5b3a63', fg: '#fdf1f4', ac: '#fdf1f4', ic: 'cake', b: 'PASTANE', r: 1 },
  { n: 'BEREKET MANAV', s: 'TAZE MEYVE & SEBZE', f: 'osw', t: 'box', bg: '#1f7a35', fg: '#ffffff', ac: '#ffd84a', ic: 'apple', tel: '56 21', b: 'MANAV', stripe: '#ffd84a' },
];
{ let k = 0; for (const s of SHOPS) if (s.t === 'ch') s.li = k++; }

/* 100 birimlik kutuya çizilen piktogramlar */
const TAU = Math.PI * 2;
const ICON = {
  wheat(x) { x.lineWidth = 5; line(x, [0, 46, 0, -20]); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) leaf(x, s * 14, -18 + i * 17, 17, 8, s * -0.9); leaf(x, 0, -36, 16, 8, Math.PI / 2); },
  cup(x) { x.beginPath(); x.moveTo(-34, -12); x.lineTo(24, -12); x.quadraticCurveTo(24, 34, -5, 34); x.quadraticCurveTo(-34, 34, -34, -12); x.fill(); x.lineWidth = 7; x.beginPath(); x.arc(25, 5, 13, -1.4, 1.6); x.stroke(); x.lineWidth = 5; line(x, [-42, 42, 34, 42]); for (const q of [-18, -4, 10]) { x.beginPath(); x.moveTo(q, -20); x.bezierCurveTo(q - 9, -28, q + 9, -34, q, -44); x.stroke(); } },
  E(x) { x.beginPath(); x.rect(-46, -46, 92, 92); x.rect(-25, -31, 50, 62); x.fill('evenodd'); x.fillRect(-25, -31, 16, 62); for (const y of [-31, -7, 17]) x.fillRect(-25, y, 50, 14); },
  basket(x) { poly(x, [-42, -12, 42, -12, 31, 38, -31, 38]); x.fill(); x.lineWidth = 7; line(x, [-24, -12, -8, -42]); line(x, [24, -12, 8, -42]); hole(x, () => { for (const q of [-18, 0, 18]) x.fillRect(q - 3, 0, 6, 28); }); },
  scis(x) { x.lineWidth = 8; for (const s of [-1, 1]) { line(x, [s * 16, 18, -s * 18, -44]); x.beginPath(); x.arc(s * 21, 30, 13, 0, TAU); x.stroke(); } },
  book(x) { for (const s of [-1, 1]) { x.beginPath(); x.moveTo(s * 3, -26); x.quadraticCurveTo(s * 24, -40, s * 46, -30); x.lineTo(s * 46, 28); x.quadraticCurveTo(s * 24, 18, s * 3, 32); x.fill(); } },
  flower(x) { for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; leaf(x, Math.cos(a) * 27, Math.sin(a) * 27, 19, 8, a); } hole(x, () => { x.beginPath(); x.arc(0, 0, 15, 0, TAU); x.fill(); }); x.beginPath(); x.arc(0, 0, 11, 0, TAU); x.fill(); },
  doner(x) { x.fillRect(-3, -48, 6, 96); poly(x, [-30, -34, 30, -34, 16, 34, -16, 34]); x.fill(); x.fillRect(-26, 39, 52, 7); hole(x, () => { x.lineWidth = 4; for (let i = 0; i < 4; i++) line(x, [-32, -20 + i * 14, 32, -26 + i * 14]); }); },
  ring(x) { x.lineWidth = 21; x.beginPath(); x.arc(0, 0, 31, 0, TAU); x.stroke(); hole(x, () => { for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 25 + (i * 7) % 13; leaf(x, Math.cos(a) * r, Math.sin(a) * r, 4, 2, a * 2); } }); },
  fork(x) { x.lineWidth = 7; line(x, [-18, 46, -18, -8]); for (const q of [-30, -18, -6]) line(x, [q, -44, q, -20]); x.beginPath(); x.arc(-18, -20, 12, 0, Math.PI); x.stroke(); line(x, [20, 46, 20, -40]); x.beginPath(); x.moveTo(20, -46); x.quadraticCurveTo(42, -24, 34, 6); x.lineTo(20, 6); x.fill(); },
  needle(x) { x.lineWidth = 6; line(x, [-34, 42, 30, -34]); x.beginPath(); x.ellipse(32, -37, 11, 5, -0.87, 0, TAU); x.stroke(); x.lineWidth = 4; x.beginPath(); x.moveTo(34, -38); x.bezierCurveTo(60, 10, -10, -10, 14, 22); x.bezierCurveTo(26, 40, 40, 26, 40, 40); x.stroke(); },
  tea(x) { x.beginPath(); x.moveTo(-21, -38); x.lineTo(21, -38); x.quadraticCurveTo(6, -8, 18, 14); x.quadraticCurveTo(18, 30, 0, 30); x.quadraticCurveTo(-18, 30, -18, 14); x.quadraticCurveTo(-6, -8, -21, -38); x.fill(); x.beginPath(); x.ellipse(0, 38, 36, 7, 0, 0, TAU); x.fill(); },
  glass(x) { x.lineWidth = 8; for (const s of [-1, 1]) { x.beginPath(); x.arc(s * 26, 4, 19, 0, TAU); x.stroke(); line(x, [s * 44, 0, s * 50, -14]); } x.beginPath(); x.arc(0, 2, 9, Math.PI, TAU); x.stroke(); },
  toast(x) { x.beginPath(); x.roundRect(-40, -34, 80, 30, 10); x.fill(); x.fillRect(-44, 1, 88, 7); x.beginPath(); x.roundRect(-40, 13, 80, 24, 8); x.fill(); },
  cake(x) { x.beginPath(); x.roundRect(-40, 6, 80, 34, 5); x.fill(); x.beginPath(); x.roundRect(-27, -22, 54, 24, 5); x.fill(); x.fillRect(-3, -40, 6, 16); leaf(x, 0, -45, 7, 4, Math.PI / 2); },
  apple(x) { x.beginPath(); x.moveTo(0, -16); x.bezierCurveTo(30, -34, 48, -2, 30, 28); x.bezierCurveTo(20, 46, 8, 40, 0, 38); x.bezierCurveTo(-8, 40, -20, 46, -30, 28); x.bezierCurveTo(-48, -2, -30, -34, 0, -16); x.fill(); x.lineWidth = 5; line(x, [0, -16, 5, -36]); leaf(x, 19, -36, 14, 7, -0.4); },
};
function line(x, p) { x.beginPath(); x.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.stroke(); }
function poly(x, p) { x.beginPath(); x.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.closePath(); }
function leaf(x, X, Y, a, b, r) { x.beginPath(); x.ellipse(X, Y, a, b, r, 0, TAU); x.fill(); }
let ink = null; // oyuklar piktogramın kendi katmanında silinir
function hole(x, f) { x.save(); x.globalCompositeOperation = 'destination-out'; f(); x.restore(); }
function icon(x, k, X, Y, s, col) {
  ink ??= Object.assign(document.createElement('canvas'), { width: 256, height: 256 }).getContext('2d');
  ink.setTransform(1, 0, 0, 1, 0, 0); ink.clearRect(0, 0, 256, 256); ink.setTransform(2.4, 0, 0, 2.4, 128, 128); ink.fillStyle = ink.strokeStyle = col; ink.lineCap = ink.lineJoin = 'round'; ICON[k](ink);
  const d = s * 256 / 240; x.drawImage(ink.canvas, X - d / 2, Y - d / 2, d, d);
}
function fit(x, k, txt, size, max) { x.font = font(k, size); const w = x.measureText(txt).width; if (w > max) { size *= max / w; x.font = font(k, size); return [size, max]; } return [size, w]; }
function text(x, k, txt, X, Y, size, max, col, al = 'center') { fit(x, k, txt, size, max); x.fillStyle = col; x.textAlign = al; x.textBaseline = 'alphabetic'; const m = x.measureText('H'); x.fillText(txt, X, Y + m.actualBoundingBoxAscent / 2); }

const CW = 1024, CH = 160;
/* Ad + piktogram (part: 'main') ve küçük yazılar (part: 'small') aynı yerleşimi kullanır */
function layout(x, s, part) {
  const right = s.tel ? 236 : 0, mid = (CW - right) / 2, max = CW - right - 210, framed = s.t === 'wood' || s.t === 'paint', y = s.s ? (framed ? 63 : 57) : 82, k = s.s ? (framed ? 0.74 : 0.82) : 1;
  const [size, w] = fit(x, s.f, s.n, (s.f === 'pac' ? 78 : s.f === 'monts' || s.f === 'mont' ? 80 : 92) * k, max), is = s.s ? (framed ? 92 : 104) : 112, tot = is + 26 + w, x0 = mid - tot / 2;
  if (part === 'main') { icon(x, s.ic, x0 + is / 2, 80, is, s.ac); text(x, s.f, s.n, x0 + is + 26, y, size, max, s.fg, 'left'); return; }
  if (s.s) text(x, 'barb', s.s, x0 + is + 26 + w / 2, framed ? 122 : s.stripe ? 127 : 134, framed ? 26 : 28, Math.max(w, 330), s.stripe || s.t === 'paint' ? s.fg : s.ac);
  if (s.tel) { x.fillStyle = s.ac; x.fillRect(CW - right, 26, 3, CH - 52); text(x, 'bar', 'SİPARİŞ / BİLGİ', CW - right / 2 - 6, 52, 25, 190, s.fg); text(x, 'barb', TEL(s.tel), CW - right / 2 - 6, 96, 42, 200, s.fg); }
}
const shade = (hex, k) => { const c = new THREE.Color(hex).convertLinearToSRGB(); const f = (v) => Math.round(Math.max(0, Math.min(1, k > 0 ? v + (1 - v) * k : v * (1 + k))) * 255); return `rgb(${f(c.r)},${f(c.g)},${f(c.b)})`; };

function weather(x, w, h, k = 1) { // yağmur izi, toz, solma
  let g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, `rgba(30,24,16,${0.24 * k})`); g.addColorStop(0.12, 'rgba(0,0,0,0)'); g.addColorStop(0.82, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(40,30,18,${0.26 * k})`); x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < w / 14; i++) { const X = Math.random() * w, l = rand(0.15, 0.95) * h; g = x.createLinearGradient(0, 0, 0, l); g.addColorStop(0, `rgba(36,28,18,${rand(0.05, 0.2) * k})`); g.addColorStop(1, 'rgba(36,28,18,0)'); x.fillStyle = g; x.fillRect(X, 0, rand(1, 5), l); }
}
function wood(x, w, h, col, slats) {
  x.fillStyle = col; x.fillRect(0, 0, w, h);
  const n = slats ? 9 : 3, sh = h / n;
  for (let i = 0; i < n; i++) {
    const y = i * sh; x.fillStyle = Math.random() < 0.5 ? `rgba(255,235,200,${rand(0, 0.09)})` : `rgba(0,0,0,${rand(0, 0.2)})`; x.fillRect(0, y, w, sh);
    x.lineWidth = 1; for (let q = 0; q < (slats ? 5 : 15); q++) { x.strokeStyle = `rgba(20,10,4,${rand(0.06, 0.24)})`; const Y = y + Math.random() * sh, a = rand(-2, 2); x.beginPath(); x.moveTo(0, Y); x.bezierCurveTo(w * 0.3, Y + a, w * 0.6, Y - a, w, Y + a * 0.5); x.stroke(); }
    x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(0, y + sh - (slats ? 4 : 2), w, slats ? 4 : 2); x.fillStyle = 'rgba(255,240,210,.13)'; x.fillRect(0, y, w, 1.5);
  }
}
function fascia(x, s) {
  if (s.t === 'box') { // arkadan aydınlatılan vinil: floresan bantları ve ek yeri
    let g = x.createLinearGradient(0, 0, 0, CH); g.addColorStop(0, shade(s.bg, -0.2)); g.addColorStop(0.3, shade(s.bg, 0.1)); g.addColorStop(0.5, shade(s.bg, 0.02)); g.addColorStop(0.7, shade(s.bg, 0.1)); g.addColorStop(1, shade(s.bg, -0.24)); x.fillStyle = g; x.fillRect(0, 0, CW, CH);
    if (s.stripe) { x.fillStyle = s.stripe; x.fillRect(0, CH - 15, CW, 7); x.fillRect(0, 8, CW, 4); }
    layout(x, s, 'main'); layout(x, s, 'small');
    x.fillStyle = 'rgba(0,0,0,.10)'; x.fillRect(CW * 0.5 - 1, 0, 1.5, CH);
  } else if (s.t === 'ch') { // panel + kutu harflerin duvara düşen gölgesi
    if (s.pan === 'slat') wood(x, CW, CH, s.bg, true); else { x.fillStyle = s.bg; x.fillRect(0, 0, CW, CH); const g = x.createLinearGradient(0, 0, CW, CH); g.addColorStop(0, 'rgba(255,255,255,.10)'); g.addColorStop(0.5, 'rgba(0,0,0,.05)'); g.addColorStop(1, 'rgba(255,255,255,.06)'); x.fillStyle = g; x.fillRect(0, 0, CW, CH); for (const q of [0.25, 0.5, 0.75]) { x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(CW * q - 1.5, 0, 3, CH); x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(CW * q + 1.5, 0, 1, CH); } }
    x.save(); x.filter = 'blur(5px)'; x.globalAlpha = 0.6; x.translate(-3, 8); layout(x, { ...s, fg: '#000', ac: '#000', tel: s.tel }, 'main'); x.restore(); layout(x, s, 'small');
  } else {
    if (s.t === 'wood') wood(x, CW, CH, s.bg, false); else { x.fillStyle = s.bg; x.fillRect(0, 0, CW, CH); }
    x.strokeStyle = s.fg; x.globalAlpha = 0.75; x.lineWidth = 3; x.beginPath(); x.roundRect(13, 13, CW - 26, CH - 26, 14); x.stroke(); x.lineWidth = 1; x.beginPath(); x.roundRect(20, 20, CW - 40, CH - 40, 10); x.stroke(); x.globalAlpha = 1;
    if (s.t === 'wood') { x.save(); x.translate(0, 2.5); x.globalAlpha = 0.7; layout(x, { ...s, fg: '#000', ac: '#000' }, 'main'); x.restore(); }
    layout(x, s, 'main'); layout(x, s, 'small');
    for (const [a, b] of [[26, 26], [CW - 26, 26], [26, CH - 26], [CW - 26, CH - 26]]) { x.fillStyle = 'rgba(30,26,22,.8)'; x.beginPath(); x.arc(a, b, 3.5, 0, TAU); x.fill(); x.fillStyle = 'rgba(255,255,255,.4)'; x.fillRect(a - 1.5, b - 2, 2, 2); }
  }
  weather(x, CW, CH, s.t === 'box' ? 0.5 : 0.65);
}
const BS = 204;
function blade(x, s, i) {
  const m = BS / 2, r = 96;
  if (s.ic === 'E') { // eczane: kırmızı ışıklı E
    x.fillStyle = '#cf1420'; x.beginPath(); x.roundRect(6, 6, 192, 192, 12); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); x.roundRect(15, 15, 174, 174, 7); x.stroke(); x.fillStyle = '#fff'; x.fillRect(62, 30, 27, 112); for (const y of [30, 74, 118]) x.fillRect(62, y, 84, 24); text(x, 'mont', 'ECZANE', m, 168, 30, 150, '#fff');
  } else {
    const p = () => { x.beginPath(); if (s.r) x.arc(m, m, r, 0, TAU); else x.roundRect(6, 6, 192, 192, 10); };
    x.save(); p(); x.clip(); if (s.t === 'wood') wood(x, BS, BS, s.bg, false); else { x.fillStyle = s.bg; x.fillRect(0, 0, BS, BS); } x.restore();
    x.strokeStyle = s.ac; x.lineWidth = 5; x.beginPath(); if (s.r) x.arc(m, m, r - 10, 0, TAU); else x.roundRect(16, 16, 172, 172, 6); x.stroke();
    icon(x, s.ic, m, 80, 92, s.ac); text(x, s.f === 'pac' || s.f === 'lob' ? 'play' : s.f, s.b, m, 152, 34, s.r ? 122 : 148, s.fg);
  }
  x.save(); x.globalCompositeOperation = 'source-atop'; weather(x, BS, BS, 0.7); x.restore();
}

const OFFICE = [['AVUKATLIK BÜROSU', 'Kat 1', '#8d7437', '#1d1a14'], ['DİŞ HEKİMİ', 'Muayenehane · Kat 1', '#f4f6f6', '#14697e'], ['MALİ MÜŞAVİR', 'Muhasebe · Danışmanlık', '#1f3658', '#f2efe6'], ['DANS & MÜZİK KURSU', 'Kayıtlarımız devam ediyor', '#c23a2a', '#fff6e0'], ['EMLAK OFİSİ', 'Satılık · Kiralık · Ekspertiz', '#f3c31d', '#20242b'], ['ETÜT MERKEZİ', 'LGS · YKS hazırlık', '#19598f', '#ffffff']];
const STREET = [['YOKUŞ CADDESİ', ''], ['ÇINAR SOKAK', ''], ['FENER SOKAK', ''], ['İSKELE SOKAK', '']];
function streetPlate(x, n) { x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 160); x.fillStyle = '#12408c'; x.beginPath(); x.roundRect(7, 7, 242, 146, 9); x.fill(); x.fillStyle = '#c4161c'; x.beginPath(); x.roundRect(7, 7, 242, 42, [9, 9, 0, 0]); x.fill(); text(x, 'barb', 'MERKEZ MAH.', 128, 29, 30, 220, '#fff'); text(x, 'barb', n, 128, 102, 58, 222, '#fff'); weather(x, 256, 160, 1); }

const VW = 512, VH = 256;
const VINYL = [
  (x) => { x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); x.roundRect(96, 14, 320, 228, 12); x.stroke(); text(x, 'mont', 'AÇIK', 256, 70, 72, 280, '#fff'); text(x, 'barb', 'HER GÜN', 256, 138, 38, 280, '#fff'); text(x, 'barb', '08.30 – 21.00', 256, 194, 58, 280, '#fff'); },
  (x) => { x.fillStyle = '#d4141c'; x.beginPath(); x.roundRect(20, 20, 472, 216, 10); x.fill(); text(x, 'anton', 'İNDİRİM', 172, 128, 78, 260, '#fff'); text(x, 'anton', '%30', 396, 128, 118, 160, '#ffe14a'); },
  (x) => { text(x, 'mont', 'PAKET SERVİS', 256, 76, 62, 490, '#fff'); x.fillStyle = '#fff'; x.fillRect(40, 124, 432, 4); text(x, 'barb', TEL('70 14'), 256, 182, 80, 470, '#ffd84a'); },
  (x) => { x.fillStyle = '#f7f5ee'; x.fillRect(120, 10, 272, 236); text(x, 'barb', 'ELEMAN', 256, 74, 78, 240, '#1b1b1b'); text(x, 'barb', 'ARANIYOR', 256, 146, 68, 240, '#c0151b'); text(x, 'bar', 'İçeriden bilgi alınız', 256, 208, 32, 240, '#333'); },
  (x) => { text(x, 'pac', 'Hoş geldiniz', 256, 118, 86, 480, '#fff'); },
  (x) => { ['KREDİ KARTI', 'BANKA KARTI', 'YEMEK KARTI'].forEach((t, i) => { x.fillStyle = ['#12539b', '#b5202a', '#1f7a35'][i]; x.beginPath(); x.roundRect(20 + i * 162, 66, 148, 100, 10); x.fill(); text(x, 'barb', t, 94 + i * 162, 104, 30, 132, '#fff'); text(x, 'bar', 'GEÇERLİDİR', 94 + i * 162, 140, 24, 132, '#fff'); }); },
  (x) => { x.lineWidth = 7; x.strokeStyle = '#ff5a3c'; x.beginPath(); x.roundRect(60, 40, 392, 176, 40); x.stroke(); text(x, 'monts', 'AÇIK', 256, 128, 118, 330, '#7fe3ff'); },
  (x) => { x.fillStyle = '#f7f5ee'; x.fillRect(150, 10, 212, 236); x.fillStyle = '#c0151b'; x.fillRect(150, 10, 212, 54); text(x, 'barb', 'GÜNÜN MENÜSÜ', 256, 38, 36, 200, '#fff'); ['Mercimek', 'Kuru fasulye', 'Pilav', 'Ayran'].forEach((t, i) => text(x, 'bar', t, 256, 92 + i * 40, 34, 190, '#222')); },
];
/* Trafik işaretleri */
const ring = (x, bg = '#fff') => { x.fillStyle = '#c8141b'; x.beginPath(); x.arc(128, 128, 122, 0, TAU); x.fill(); x.fillStyle = bg; x.beginPath(); x.arc(128, 128, 94, 0, TAU); x.fill(); };
const man = (x, X, Y, k) => { x.save(); x.translate(X, Y); x.scale(k, k); x.fillStyle = x.strokeStyle = '#111'; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.arc(4, -50, 10, 0, TAU); x.fill(); x.lineWidth = 15; line(x, [2, -30, -2, 2]); x.lineWidth = 10; line(x, [-2, 2, 14, 24, 12, 48]); line(x, [-2, 2, -14, 24, -30, 44]); x.lineWidth = 7; line(x, [2, -30, 20, -14, 30, -18]); line(x, [2, -30, -16, -14, -22, 2]); x.restore(); };
const TRAFFIC = [
  (x) => { ring(x); text(x, 'barb', '30', 128, 130, 158, 150, '#111'); },
  (x) => { ring(x, '#1450a3'); x.strokeStyle = '#c8141b'; x.lineWidth = 27; line(x, [60, 60, 196, 196]); },
  (x) => { x.fillStyle = '#fff'; x.beginPath(); x.roundRect(6, 6, 244, 244, 16); x.fill(); x.fillStyle = '#1450a3'; x.beginPath(); x.roundRect(14, 14, 228, 228, 11); x.fill(); x.fillStyle = '#fff'; poly(x, [128, 34, 226, 212, 30, 212]); x.fill(); man(x, 128, 142, 0.98); x.fillStyle = '#111'; for (let i = 0; i < 5; i++) x.fillRect(68 + i * 26, 196, 15, 9); },
  (x) => { x.lineJoin = 'round'; x.strokeStyle = '#c8141b'; x.fillStyle = '#fff'; x.lineWidth = 30; poly(x, [128, 34, 232, 214, 24, 214]); x.fill(); x.stroke(); man(x, 104, 158, 0.72); man(x, 150, 162, 0.62); },
  (x) => { x.fillStyle = '#fff'; x.beginPath(); x.roundRect(6, 6, 244, 244, 16); x.fill(); x.fillStyle = '#1450a3'; x.beginPath(); x.roundRect(14, 14, 228, 228, 11); x.fill(); text(x, 'mont', 'P', 128, 130, 190, 200, '#fff'); },
  (x) => { ring(x, '#c8141b'); x.fillStyle = '#fff'; x.fillRect(40, 106, 176, 44); },
];

function cv(w, h, k, draw, aniso, free) {
  const c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const x = c.getContext('2d'); x.scale(k, k);
  draw(x, (X, Y, W, H, f) => { x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip(); x.translate(X, Y); f(x); x.restore(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; if (free) t.onUpdate = () => { c.width = c.height = 1; }; return t;
}
const S = 2048, cell = (X, Y, W, H) => [X / S, 1 - (Y + H) / S, (X + W) / S, 1 - Y / S];
const at = {
  fascia: (i) => [(i % 2) * CW, Math.floor(i / 2) * CH, CW, CH], office: (i) => [(i % 4) * 512, 1440 + (i >> 2) * 160, 512, 160], rent: (i) => [1024 + i * 512, 1600, 512, 160], street: (i) => [i * 256, 1760, 256, 160], num: (i) => [i * 128, 1920, 128, 128],
  letter: (i) => [(i % 2) * CW, (i >> 1) * CH, CW, CH], blade: (i) => [(i % 10) * BS, 800 + Math.floor(i / 10) * BS, BS, BS], vinyl: (i) => [(i % 4) * VW, 1216 + (i >> 2) * VH, VW, VH], traffic: (i) => [i * 256, 1728, 256, 256],
};
export const uvOf = (k, i) => cell(...at[k](i));
export const N_OFFICE = OFFICE.length, N_VINYL = VINYL.length, N_TRAFFIC = TRAFFIC.length;
export function signTextures(aniso, lite) {
  const k = lite ? 0.5 : 1;
  const solid = cv(S, S, k, (x, put) => {
    x.fillStyle = '#777'; x.fillRect(0, 0, S, S);
    SHOPS.forEach((s, i) => put(...at.fascia(i), () => fascia(x, s)));
    OFFICE.forEach(([a, b, bg, fg], i) => put(...at.office(i), () => { x.fillStyle = bg; x.fillRect(0, 0, 512, 160); x.strokeStyle = fg; x.globalAlpha = 0.6; x.lineWidth = 3; x.strokeRect(9, 9, 494, 142); x.globalAlpha = 1; text(x, 'mont', a, 256, 64, 60, 450, fg); text(x, 'bar', b, 256, 120, 36, 450, fg); weather(x, 512, 160, 1); }));
    ['KİRALIK', 'SATILIK'].forEach((t, i) => put(...at.rent(i), () => { x.fillStyle = i ? '#f6f3ea' : '#d2161d'; x.fillRect(0, 0, 512, 160); const c = i ? '#d2161d' : '#fff'; text(x, 'anton', t, 256, 58, 84, 440, c); text(x, 'barb', TEL(i ? '88 31' : '64 09'), 256, 126, 50, 440, i ? '#1b1b1b' : '#ffe14a'); weather(x, 512, 160, 1.2); for (let q = 0; q < 7; q++) { x.fillStyle = `rgba(0,0,0,${rand(0.03, 0.1)})`; x.fillRect(rand(0, 512), 0, rand(8, 26), 160); } }));
    STREET.forEach(([n], i) => put(...at.street(i), () => streetPlate(x, n)));
    for (let i = 0; i < 16; i++) put(...at.num(i), () => { x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#12408c'; x.beginPath(); x.roundRect(6, 6, 116, 116, 8); x.fill(); text(x, 'barb', String(12 + (i % 8) * 2 - (i > 7 ? 1 : 0)), 64, 66, 84, 100, '#fff'); weather(x, 128, 128, 1); });
  }, aniso, lite);
  const cut = cv(S, S, k, (x, put) => {
    // saydam bölgelere aynı renkten çok hafif zemin: küçültülünce kenarlar kararmasın
    const bed = (c, w, h) => { x.fillStyle = c; x.globalAlpha = 0.04; x.fillRect(0, 0, w, h); x.globalAlpha = 1; };
    SHOPS.forEach((s, i) => { if (s.li != null) put(...at.letter(s.li), () => { bed(s.fg, CW, CH); layout(x, s, 'main'); }); put(...at.blade(i), () => { bed(s.bg, BS, BS); blade(x, s, i); }); });
    VINYL.forEach((f, i) => put(...at.vinyl(i), () => { bed('#fff', VW, VH); f(x); }));
    TRAFFIC.forEach((f, i) => put(...at.traffic(i), () => { bed('#c8141b', 256, 256); f(x); }));
  }, aniso, lite);
  return { solid, cut };
}
