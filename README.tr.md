<h1>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
  <img src="docs/logo.svg" height="56" alt="Better Scraper">
</picture>
</h1>

[English](README.md)

Web sitelerini kullanabileceğin dosyalara dönüştüren Chrome eklentisi. Ürünleri, blog yazılarını, listeleri, görselleri ve iletişim bilgilerini toplar; Excel, Shopify, WooCommerce ya da WordPress için kaydeder. Her şey tarayıcında çalışır. Arayüz Türkçe ve İngilizcedir.

<p>
  <img src="docs/products-tr.png" width="270" alt="Taranmış bir mağazayı ve dışa aktarma düğmelerini gösteren Ürünler sekmesi">
  <img src="docs/blog-tr.png" width="270" alt="Toplanan 60 yazıyı gösteren Blog sekmesi">
  <img src="docs/list-tr.png" width="270" alt="Üç sayfadan toplanan satırları gösteren Liste sekmesi">
</p>

## Ne yapar

| Sekme | Topladığı | Kaydettiği |
|---|---|---|
| **Ürünler** | Bütün mağaza ya da açık kategori sayfası: fiyat, barkod, varyant, görsel, açıklama | Excel, Shopify CSV, WooCommerce CSV, CSV, JSON |
| **Blog** | Sitedeki bütün yazılar ya da açık yazı: metin, HTML, tarih, yazar, kategori, etiket, görsel | Excel, WordPress içe aktarma dosyası, Markdown, CSV, JSON |
| **Liste** | Tekrar eden kutular ve tablo satırları; sonraki sayfa, "daha fazla" ve sonsuz kaydırma dahil | Excel, CSV, JSON |
| **Toplu** | Verdiğin adreslerden iletişim, ürün, yazı, metin ya da kendi CSS seçicilerin | Excel, CSV, JSON |
| **Bu sayfa** | Açık sayfanın görselleri, iletişim bilgileri ve metni | Görsel, metin |

- **Önce en iyi kaynağı okur.** Shopify, WooCommerce ve WordPress'in açık verisi, sonra yapılandırılmış veri, RSS ve site haritası, en son sayfanın kendisi.
- **Yabancı sitelerde de çalışır.** 30'dan fazla para birimini ve ondan fazla dilde "sonraki sayfa" düğmesini tanır.
- **İçe aktarılanlar taslak gelir,** yanlışlıkla yayına girmez.

## Kurulum

1. Bu depoyu indir (**Code → Download ZIP**) ve klasöre çıkar.
2. `chrome://extensions` sayfasını aç, **Geliştirici modu**'nu aç.
3. **Paketlenmemiş öğe yükle**'ye bas ve içinde `manifest.json` olan klasörü seç.
4. Araç çubuğundaki Better Scraper simgesine basınca panel açılır.

Chrome 125 ya da üstü gerekir. Dil tarayıcını izler, panelin üstündeki **TR / EN** ile değişir.

## Bilmen gerekenler

- Tarama başta 500 üründe ya da 200 yazıda durur. **Ayarlar**'dan değiştirebilirsin.
- Sayfa gezerken `robots.txt` içindeki `User-agent: *` kurallarına uyar, istekler arasında bekler, site isterse yavaşlar. Giriş ekranlarını ve CAPTCHA'ları aşmaz.
- Metin ve görseller çoğunlukla sitenin sahibine aittir. Yeniden yayımlamadan önce sitenin koşullarına bak ve izin al.
- İsteğe bağlı yapay zekâ adımı, içinde model olan bir Chrome sürümü ister. Yalnız boş alanları doldurur; sayfada geçmeyen ad, marka, fiyat ve barkodu almaz.

## Geliştirme

Derleme adımı yok: dosyayı değiştir, eklentiyi yenile. Komutlar ve dosya düzeni [İngilizce README](README.md#development)'de.

## Lisans

[MIT](LICENSE). Yazı tipleri ve ikonların lisansları [THIRD_PARTY.md](THIRD_PARTY.md) dosyasında. Ayrıca bak: [PRIVACY.md](PRIVACY.md).
