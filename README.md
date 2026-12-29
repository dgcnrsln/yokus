# YOKUŞ: SONUNA KADAR

Yokuş aşağı uzanan bir şehir caddesinde üstüne gelen araçlardan, kolilerden, varillerden ve düşen eşyalardan kaçtığın sonsuz 3D arcade oyunu.

**Oyna:** https://dgcnrsln.github.io/yokus/

## Kontroller

| Hareket | Klavye | Dokunmatik |
| --- | --- | --- |
| Sağa / sola | A D veya ← → | Dokun ve sürükle |
| İleri / geri | W S veya ↑ ↓ | Dokun ve sürükle |
| Duraklat | P veya Esc | Duraklat butonu |

## Kıl payı, görevler, meydan okuma

- Araçların kıl payı yanından geçmek ya da son anda kaçmak puan verir; art arda yapınca çarpan x5'e kadar çıkar. Rekor yine süreyle ölçülür.
- Görevler yıldız, yıldızlar yeni kıyafet kazandırır. İlerleme tarayıcıda saklanır.
- Oyun sonunda skor kartı ve `?hedef=<saniye>` biçiminde bir meydan okuma bağlantısı oluşturulur.

## Grafik

- WebGL2 + Three.js: PBR malzemeler, HDRI gökyüzü, sokaktan alınan yansımalar, gerçek zamanlı gölge, ortam kapatması, parlama ve sinematik renk.
- Menüdeki **Grafik** düğmesi: Otomatik, Ultra, Yüksek, Orta, Düşük. Otomatik modda kare hızı düşerse çözünürlük ve ayrıntı kendiliğinden azalır.
- Menüdeki **Hava** düğmesi: Değişken, Güneşli, Yağmurlu.
- Model, doku ve gökyüzü kaynakları: [CREDITS.md](CREDITS.md)

| Dosya | İçerik |
| --- | --- |
| `game.js` | Oynanış, arayüz, ses |
| `quests.js` | Görevler ve kıyafetler |
| `card.js` | Skor kartı görseli |
| `gfx/core.js` | Işık, gökyüzü, yağmur, son işlem, kalite kademeleri |
| `gfx/city.js` | Yol, binalar, dükkânlar, sokak eşyası |
| `assets/shop_in.webp`, `assets/shop_cut.webp` | Dükkân içleri ve vitrin ürünleri (bu proje için 3B hazırlanıp görüntüye çevrildi) |
| `gfx/actors.js` | Araçlar, engeller, karakterin görünümü |
| `gfx/hero.js` | Karakterin hareketi: koşu, dönüş, bekleme, düşüş |
| `tools/shop-bake.html` | Dükkân resimlerini üreten araç (oyun kullanmaz) |

## Yerelde çalıştırma

```
python -m http.server 5190
```

Ardından http://localhost:5190 adresini aç. Derleme adımı yok; Three.js ve fontlar CDN'den yüklendiği için internet bağlantısı gerekir.
