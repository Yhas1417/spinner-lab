# Topaç çarpışma simülasyonu

STL dosyalarından kütleyi, eylemsizliği ve dış hattı çıkarır; topaçları çanak arenada birbirleriyle çok sayıda maç yaptırır. Ek paket gerekmez (Node 22+).

**Site:** https://yhas1417.github.io/spinner-lab/ (`index.html`: STL yükle, özellikleri hesapla, topaçları tarayıcıda çarpıştır)

## GitHub'da çalıştırma

**Actions → Topaç çarpışması → Run workflow**. Sonuç tablosu çalıştırmanın Summary sayfasında çıkar; maç çizimleri ve ham veriler `sonuc` adlı dosyada indirilir. `ayar.json`, `stl/` ya da kod değişip gönderilince kendiliğinden de çalışır.

Bilgisayarda: `npm start` (sonuçlar `sonuc/` klasörüne yazılır), testler: `npm test`.

## Topaç ekleme

STL'yi `stl/` klasörüne koy, `ayar.json` içindeki `topaclar` listesine ekle:

```json
{ "ad": "Yeni", "stl": "stl/yeni.stl", "yon": "sol", "malzeme": "PLA" }
```

**Uç ve sürtünme kendiliğinden bulunur.** Uç yarıçapı STL'den ölçülür (en alt noktanın 0,1 mm üstünde). Uç sürtünmesi `malzeme` ile `arena.zemin` seçiminden, topaçların birbirine sürtünmesi iki topacın malzemesinden hesaplanır (`src/surtunme.js` içindeki yaklaşık değerler). Uç başka malzemedense `ucMalzeme`, rulmanlıysa `"rulman": true` ekle. Ölçtüğün bir değer varsa `ucYaricapi_mm`, `ucSurtunme` ya da `carpisma.surtunme` yaz; o kullanılır.

STL kapalı olmalı, birimi mm olmalı, Z yukarı bakmalı, uç en altta olmalı. Yazılmayan alanlar `varsayilan` bölümünden gelir. `doluluk`, baskının ortalama doluluk oranıdır (1 = tam dolu). `rpm` yazılırsa fırlatma hesabı yerine o devir kullanılır. `yon`: `sag` yukarıdan bakınca saat yönü, `sol` tersi.

## Model

- Her topacın konumu, dönüşü ve ekseninin yatması izlenir. Çarpışma tek noktadan itmeyle hesaplanır: sekme katsayısı + Coulomb sürtünmesi. Momentum ve açısal momentum korunur.
- Topaçlar ortak yükseklikte 8 yatay dilime bölünür ve aynı yükseklikteki dilimler çarpıştırılır. Dış hat STL'den geldiği için diş ve kanatlar sonucu etkiler.
- **Yatma ve yalpalama:** jiroskop denklemi çözülür (presesyon ve hızlı yalpalama). Ağırlık merkezinin üstünden ya da altından gelen darbe topacı yatırır, uç sürtünmesi doğrultabilir. Kenar yere değince topaç devir kaybeder. Yatma küçük açı yaklaşımıyla hesaplanır; `yatma_derece` fırlatmadaki en büyük yatmadır.
- Arena paraboliktir. Uç sürtünmesi ve hava direnci devri düşürür. Hava direnci STL'nin şeklinden bulunur: yüzey sürtünmesi (dönen disk formülü, gerçek yüzey alanıyla) + diş ve kanatların havayı itmesi (katsayısı tek bir gerçek ölçümle ayarlandı: Attack, 100 s). Hava yoğunluğu 1,2 kg/m³ alınır; topacı arenada gezdiren de uçtaki kayma sürtünmesidir.
- Topaç, 0,25 saniye yerde sürünürse, neredeyse durursa ya da duvara `cikisHizi_m_s` değerinden hızlı çarpınca kaybeder.
- Rakibi kaybeden topaç `beraberlikSuresi_s` (5) saniye içinde devrilir ya da durursa maç berabere olur. Bu sürede arenadan çıkması galibiyetini bozmaz. 0 yazılırsa kural kapanır.
- Zıplama, parçaların ayrılması ve kırılma **yoktur**. Tablodaki minimum devir yalnızca bilgidir; devrilme hareketin kendisinden çıkar.

`cikisHizi_m_s`, `sekme`, sürtünmeler ve fırlatma değerleri ölçüm değil tahmindir. Gerçek maçlarla karşılaştırıp ayarlanmadan kazanma oranlarını kesin kabul etme.
