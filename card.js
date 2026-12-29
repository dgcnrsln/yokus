// Skor kartı: oyunun son karesi üstüne sonuç. Paylaşım görseli olarak canvas döndürür.
const FONT = '"Baloo 2", Impact, sans-serif', O = '#ff5a2c', Y = '#ffd23f', INK = '#1d1f2b';

export function shortTime(t) { const s = Math.floor(t + 1e-6), m = Math.floor(s / 60); return m ? `${m}:${String(s % 60).padStart(2, '0')}` : `${s} saniye`; }

function cover(x, img, W, H, fy = 0.5) {
  const k = Math.max(W / img.width, H / img.height), w = img.width * k, h = img.height * k;
  x.drawImage(img, (W - w) / 2, (H - h) * fy, w, h);
}
function text(x, s, px, py, size, { fill = '#fff', stroke = INK, sw = size * 0.13, align = 'center', max } = {}) {
  let z = size; x.font = `800 ${z}px ${FONT}`;
  if (max) while (x.measureText(s).width > max && z > 12) { z -= 2; x.font = `800 ${z}px ${FONT}`; }
  x.textAlign = align; x.textBaseline = 'alphabetic'; x.lineJoin = 'round'; x.miterLimit = 2;
  if (sw) { x.lineWidth = sw; x.strokeStyle = stroke; x.strokeText(s, px, py); }
  x.fillStyle = fill; x.fillText(s, px, py);
}
function logo(x, cx, y, k) {
  x.save(); x.translate(cx, y); x.rotate(-0.07); x.transform(1, 0, -0.1, 1, 0, 0);
  for (const [d, c] of [[12, INK], [8, '#c2361a'], [4, O]]) text(x, 'YOKUŞ', 0, d * k, 120 * k, { fill: c, stroke: c, sw: 8 * k });
  text(x, 'YOKUŞ', 0, 0, 120 * k, { fill: Y, sw: 8 * k });
  x.font = `800 ${34 * k}px ${FONT}`; const w = x.measureText('SONUNA KADAR').width + 34 * k;
  x.fillStyle = INK; x.beginPath(); x.roundRect(-w / 2 - 4 * k, 34 * k, w + 8 * k, 60 * k, 13 * k); x.fill();
  x.fillStyle = O; x.beginPath(); x.roundRect(-w / 2, 38 * k, w, 48 * k, 10 * k); x.fill();
  text(x, 'SONUNA KADAR', 0, 74 * k, 34 * k, { sw: 0 });
  x.restore();
}

export function drawCard(shot, { t, level, pts, nears, isNew, site }) {
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  x.fillStyle = INK; x.fillRect(0, 0, W, H);
  if (shot) { x.save(); x.translate(0, -320); cover(x, shot, W, H); x.restore(); } // koşucu yazıların üstünde kalsın
  let g = x.createLinearGradient(0, 0, 0, 420); g.addColorStop(0, 'rgba(20,18,40,.72)'); g.addColorStop(1, 'rgba(20,18,40,0)'); x.fillStyle = g; x.fillRect(0, 0, W, 420);
  g = x.createLinearGradient(0, 760, 0, 1000); g.addColorStop(0, 'rgba(29,31,43,0)'); g.addColorStop(1, INK); x.fillStyle = g; x.fillRect(0, 760, W, H - 760);
  logo(x, W / 2, 190, 1.35);
  if (isNew) { x.save(); x.translate(W / 2, 392); x.rotate(0.03); x.fillStyle = INK; x.beginPath(); x.roundRect(-196, -48, 392, 76, 18); x.fill(); x.fillStyle = Y; x.beginPath(); x.roundRect(-190, -42, 380, 64, 14); x.fill(); text(x, 'YENİ REKOR!', 0, 8, 50, { fill: INK, sw: 0 }); x.restore(); }
  text(x, `${shortTime(t)} dayandım`, W / 2, 985, 132, { max: 960 });
  text(x, 'Geçebilir misin?', W / 2, 1082, 84, { fill: Y, max: 960 });
  text(x, `Seviye ${level}  ·  ${pts.toLocaleString('tr-TR')} puan  ·  ${nears} kıl payı`, W / 2, 1172, 44, { sw: 0, max: 960 });
  x.fillStyle = O; x.fillRect(0, 1238, W, 112); text(x, site.replace(/^https?:\/\//, '').replace(/\/$/, ''), W / 2, 1310, 50, { sw: 0 });
  return c;
}

// Bağlantı önizlemesi (assets/og.jpg) bu çizimle üretildi: 1200x630
export function drawCover(shot) {
  const W = 1200, H = 630, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  cover(x, shot, W, H, 0.6); const g = x.createLinearGradient(0, 0, 0, 380); g.addColorStop(0, 'rgba(20,18,40,.6)'); g.addColorStop(1, 'rgba(20,18,40,0)'); x.fillStyle = g; x.fillRect(0, 0, W, 380);
  logo(x, W / 2, 170, 1.35); return c;
}
