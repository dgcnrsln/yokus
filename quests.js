// Görevler ve kıyafetler: aynı anda üç görev açıktır, biten her görev bir yıldız verir, yıldızlar kıyafet açar.

// ev: tek oyunda ölçülen değer; tot: görev açıldıktan sonra biriken toplam
export const QUESTS = [
  { id: 'n3', text: 'Bir oyunda 3 kıl payı geçiş yap', ev: 'near', goal: 3 },
  { id: 't30', text: 'Bir oyunda 30 saniye dayan', ev: 'time', goal: 30, sec: true },
  { id: 'g5', text: '5 oyun oyna', tot: 'games', goal: 5 },
  { id: 'c3', text: 'Kıl payı çarpanını x3 yap', ev: 'combo', goal: 3 },
  { id: 'p1500', text: 'Bir oyunda 1.500 puan topla', ev: 'pts', goal: 1500 },
  { id: 't60', text: 'Bir oyunda 60 saniye dayan', ev: 'time', goal: 60, sec: true },
  { id: 'n25', text: 'Toplam 25 kıl payı geçiş yap', tot: 'near', goal: 25 },
  { id: 'k2', text: 'Bir oyunda kamyonun 2 kez kıl payı yanından geç', ev: 'truck', goal: 2 },
  { id: 'r45', text: 'Yağmurda 45 saniye dayan', ev: 'rain', goal: 45, sec: true },
  { id: 'n10', text: 'Bir oyunda 10 kıl payı geçiş yap', ev: 'near', goal: 10 },
  { id: 'c5', text: 'Kıl payı çarpanını x5 yap', ev: 'combo', goal: 5 },
  { id: 'm10', text: 'Toplam 10 dakika koş', tot: 'time', goal: 600, sec: true },
  { id: 't90', text: 'Bir oyunda 90 saniye dayan', ev: 'time', goal: 90, sec: true },
  { id: 'p6000', text: 'Bir oyunda 6.000 puan topla', ev: 'pts', goal: 6000 },
  { id: 't120', text: 'Bir oyunda 2 dakika dayan', ev: 'time', goal: 120, sec: true },
];

// pat: 0 düz, 1 enine çizgili, 2 reflektör şeritli
export const OUTFITS = [
  { id: 'turuncu', name: 'Turuncu', need: 0, top: '#bf6638', bot: '#5a6173', acc: '#bf6638', pat: 0, raw: true },
  { id: 'lacivert', name: 'Lacivert', need: 1, top: '#27509a', bot: '#4a4d55', acc: '#27509a', pat: 0 },
  { id: 'denizci', name: 'Denizci', need: 3, top: '#d9d9d2', bot: '#2c3a5e', acc: '#1f3468', pat: 1 },
  { id: 'zumrut', name: 'Zümrüt', need: 5, top: '#1c8a5c', bot: '#5d564a', acc: '#1c8a5c', pat: 0 },
  { id: 'yolcu', name: 'Yol ekibi', need: 8, top: '#c4d61f', bot: '#34405c', acc: '#eceff0', pat: 2 },
  { id: 'kirmizi', name: 'Şampiyon', need: 11, top: '#b3202a', bot: '#d9d9d2', acc: '#ecebe4', pat: 2 },
  { id: 'altin', name: 'Altın', need: 15, top: '#e0a821', bot: '#26262b', acc: '#e0a821', pat: 0 },
];

export function createQuests(store) {
  let s = {};
  try { s = JSON.parse(store.get('yokus_gorev', '{}')) || {}; } catch (e) { s = {}; }
  const num = (v) => (Number.isFinite(v) && v > 0 ? v : 0);
  const obj = (v) => (v && typeof v === 'object' ? v : {});
  const done = new Set((Array.isArray(s.done) ? s.done : []).filter((id) => QUESTS.some((q) => q.id === id)));
  const tot = { near: num(obj(s.tot).near), time: num(obj(s.tot).time), games: num(obj(s.tot).games) };
  const base = { ...obj(s.base) };
  let outfit = store.get('yokus_kiyafet', 'turuncu');
  let active = [], run = null, live = false;

  const save = () => store.set('yokus_gorev', JSON.stringify({ done: [...done], tot, base }));
  function refill() {
    active = QUESTS.filter((q) => !done.has(q.id)).slice(0, 3);
    for (const q of active) if (q.tot && !Number.isFinite(base[q.id])) base[q.id] = tot[q.tot];
  }
  refill();
  const value = (q) => (done.has(q.id) ? q.goal : Math.min(q.goal, q.tot ? tot[q.tot] + (live ? run[q.tot] || 0 : 0) - base[q.id] : run ? run[q.ev] || 0 : 0));
  const unlocked = (o) => done.size >= o.need;
  if (!OUTFITS.some((o) => o.id === outfit && unlocked(o))) outfit = 'turuncu';

  return {
    get active() { return active; }, get stars() { return done.size; }, get outfit() { return OUTFITS.find((o) => o.id === outfit); },
    unlocked, value, isDone: (q) => done.has(q.id),
    start() { refill(); live = true; run = { near: 0, time: 0, combo: 1, pts: 0, truck: 0, rain: 0, games: 0 }; },
    // o ana kadarki değerleri işle; yeni biten görevleri ve açılan kıyafetleri döndürür
    update(vals) {
      if (!live) return [];
      Object.assign(run, vals);
      const out = [];
      for (const q of active) {
        if (done.has(q.id) || value(q) < q.goal) continue;
        const before = done.size; done.add(q.id);
        out.push({ q, outfit: OUTFITS.find((o) => o.need > before && o.need <= done.size) });
      }
      if (out.length) save();
      return out;
    },
    // oyun bitti: toplamları kaydet; biten görevler listede refill çağrılana kadar işaretli kalır
    finish() { if (!live) return; live = false; for (const k in tot) tot[k] += run[k] || 0; save(); },
    refill() { run = null; live = false; refill(); save(); },
    wear(id) { const o = OUTFITS.find((x) => x.id === id); if (!o || !unlocked(o)) return false; outfit = id; store.set('yokus_kiyafet', id); return true; },
  };
}
