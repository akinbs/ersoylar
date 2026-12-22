# ERSOYLAR Mobil Asansör — Kurumsal tek sayfa

Masaüstünde Canvas tam ekran genişliğindedir; sol tarafta binayı kesen ayrı bir çizim sınırı yoktur. Kamera `setViewOffset` ile önceki yerleşimi korur. `.story-layer` z-index 5 ile 3D alanın üzerinde kalır. Sayfa, footer yerine bordo iletişim bölümüyle sona erer.

Blender 5.3'te oluşturulan ayrıntılı 3D sahne; React 19, TypeScript, Vite, Three.js, React Three Fiber ve Drei ile GLB olarak gösterilir. Blok 2'de GSAP ScrollTrigger ile balkon açılışı, koli aktarımı, yükün platformla inişi ve kamera takibi eklenmiştir. Rayların toplanması ve kolun kapanması henüz zaman çizelgesine eklenmemiştir.

```sh
npm install
npm run dev
npm run check:scene
npm run build
npm run check:site
npm run preview
```

`npm run dev` varsayılan olarak `http://127.0.0.1:5173` adresinde çalışır. Üretim çıktısı `dist/` klasörüdür; `npm run preview` bunu 4173 portunda sunar. Ziyaretçi arayüzündeki eski kamera düğmeleri, fare talimatları, faz etiketleri ve ilerleme çubuğu kaldırılmıştır. Asansör animasyonu sayfa kaydırmasına bağlı kalır.

## Kurumsal içerik ve SEO

Beyaz sabit navbar ve onunla birlikte sabit kalan “WhatsApp’tan yaz” / “Hemen ara” düğmeleri (telefonda logonun altında iki eşit düğme, 620–960 px arasında logo satırında, masaüstünde alt şeritte), kaydırmayla değişen üç süreç kartı, kurumsal tanıtım, üç hizmet alanı, dört aşamalı çalışma anlatımı, hizmet bölgesi, altı açılır soru, bordo iletişim bölümü bulunur. Footer kaldırılmıştır; sayfa iletişim bölümüyle biter. Navbar, ayrı yazı yerine onaylı logonun kendi ERSOYLAR yazısını kullanır. Bütün yazılar ve bağlantılar Canvas dışındaki normal HTML katmanındadır. Mobil menü bağlantı seçilince veya Escape ile kapanır. Hareket azaltma tercihi, sahne ve metin geçişlerini devre dışı bırakır. Telefon ve WhatsApp bağlantıları sabit şeritte, hero alanında (960 px ve altında gizli) ve iletişim bölümünde birer kez bulunur. Başlık, açıklama, H1 ve bölüm başlıkları “mobil yük asansörü” aramasına odaklanır.

- `src/content.ts`: Mehmet Ersoy, 0545 576 40 50, Sancaktepe ve çevresi / İstanbul Anadolu Yakası bilgileri; menü, hizmetler, sorular ve süreç metinleri.
- `src/App.tsx`: navbar, sticky 3D sahne, ScrollTrigger ve kart geçişleri.
- `src/Sections.tsx`: kurumsal içerik bölümleri.
- `src/ContactSection.tsx`: tek telefon bağlantısı, tek WhatsApp bağlantısı, Mehmet Ersoy ve hizmet bölgesi bilgisi. Önceki form ve taslak paneli sadeleştirme kapsamında kaldırılmıştır.
- `src/Icons.tsx`, `src/styles.css`: Lucide React 1.81.0 hazır simgeleri, renkler, responsive düzen ve geçişler. WhatsApp simgesi Simple Icons’tan (CC0) alınmıştır; el ile çizilmiş SVG yolları kullanılmaz. Her içerik bölümünde tek ana simge vardır; menü ve soru açma/kapatma simgeleri işlevsel kontrollerdir. Kaynak: https://lucide.dev/guide/react/
- `scripts/prerender.mjs`: aynı React içeriğini üretimde statik HTML olarak yazar; Organization ve Service JSON-LD, robots.txt ve sitemap.xml üretir. 3D modül hydration sonrasında ayrı yüklenir.
- `src/main.tsx`: geliştirmede render, ön render içeren üretimde hydration.
- `scripts/check-site.mjs`: HTML içeriği, tek H1, bölüm bağlantıları, gerçek telefon/WhatsApp, kaldırılmış teknik arayüz, canonical ve yapılandırılmış veri kontrolü.

Üretim alan adı `https://mobilyukasansoru.com.tr` adresidir (www'suz). Navbar, onaylı logonun küçültülmüş `ersoylar-logo.webp` kopyasını; sosyal paylaşım `ersoylar-paylasim.png` görselini kullanır. Alan adı değişirse `src/content.ts` içindeki origin ile `index.html` canonical ve sosyal paylaşım URL'leri ve `scripts/check-site.mjs` içindeki origin birlikte güncellenmelidir. SEO için HTML çıktısı hazırlanmıştır; arama motorunda indekslenme veya sıralama doğrulanmamıştır. Mevcut Sites önizlemesi sahibine özeldir; herkese açık erişim ayarı değiştirilmemiştir.

## Blok 2 akışı

`src/scene/journey.ts` saf örnekleme fonksiyonudur. İlerleme 0–1 arasında sınırlandırılır: %12–34 koli aktarımı, %40–94 platform inişi, ardından alt durakta bekleme. `model.setJourneyProgress(p)` doğrudan herhangi bir ilerlemeye uygulanabilir; geriye kaydırma aynı pozları yeniden üretir. Yük aktarıldığında koliler platforma bağlanır; geri sarıldığında köke döner. Koli tabanı platform döşemesine göre hesaplanır.

ScrollTrigger `scrub: 0.6` ile sayfa ilerlemesini sürer. Sabitleme masaüstü ve mobilde CSS sticky ile yapılır. Sistem hareket azaltma tercihi etkinse uzun kaydırma ve otomatik animasyon devre dışı kalır, genel görünüm gösterilir. Bu tercih dalı kodda vardır; gerçek cihaz testi yapılmamıştır.

Alt durak hâlâ mafsaldan ray boyunca 0.55 birim uzaklıktaki mekanik duraktır. Kamyon kasasına veya zemine boşaltma pozu olarak tamamlanmış değildir. Kapanış pozunda kabin çarpışması çözülmeden katlama animasyonu eklenmemelidir.

## Blender kaynağı

Düzenlenebilir Blender kaynağı `assets/blender/ersoylar-sahne.blend`, önceki Blok 1 PNG renderları `assets/previews/` altındadır. Web modeli `public/models/ersoylar-scene.glb`, teknik özet `public/models/scene-manifest.json` dosyasındadır. Model, Blender Python API'siyle mesh, bevel, malzeme, detay ve stüdyo ışıkları oluşturularak hazırlanmıştır.

Modeli yeniden üretmek için Blender yürütülebilir dosyasını proje kökünden çalıştırın:

```sh
blender --background --factory-startup --python scripts/blender/create_scene.py -- --output assets/blender --render
blender --background assets/blender/ersoylar-sahne.blend --python scripts/blender/prepare_carriage.py -- --output assets/blender
```

`--render` kaldırılırsa yalnızca .blend ve GLB oluşturulur. `prepare_carriage.py` Blok 2 revizyonudur: raydan yatay 0.95 birim ayrılmış yük platformunu taşıyan `platformYoke` konsolunu ekler; ray açısını, uzamaları ve hidrolikleri başlangıç hizasına ayarlar. Böylece ray yük alanını delmez. `refine_scene.py` önceki Blok 1 revizyon betiğidir; güncel dosyada tekrar çalıştırılması gerekmez. Mevcut PNG renderlar Blok 1'e aittir, revizyon 3 için yeniden render edilmemiştir. Malzemeler GLB içinde yer alır; harici doku/HDR indirilmez. Ana parça origin'leri ve kontrol hiyerarşisi korunur.

Kabin, eğimli ön cam, aynalar, silecekler, kapı çizgileri, ızgara, farlar, lastik dişleri, bijonlar, şasi, yaylar, çamurluklar, takım sandığı, hidrolik pistonlar ve hortumlar modellenmiştir. Raylar flanşlı profiller, bindirme blokları, tel halat ve makaralar içerir. Platformda metal döşeme, köşeleri yuvarlatılmış korkuluk ve üçgen destekler bulunur. Bina pencere doğramaları, denizlikler, çatı, balkon karoları ve ayrı üç koliyle hazırlanmıştır. Araç herhangi bir üretici veya gerçek kapasiteyi temsil etmez.

### Web modeli optimizasyonu

Blender betikleri ayrıntılı modeli `assets/blender/ersoylar-scene.source.glb` olarak yazar. Ardından `npm run model:optimize` çalıştırılmalıdır; siteye giden `public/models/ersoylar-scene.glb` dosyasını bu komut üretir. Komut her hareketli parçayı tek mesh'te birleştirir, renkleri palet dokusuna taşır, pahlı kutuları sadeleştirir ve dosyayı sıkıştırır. Cihaza göre çözünürlük ve gölge ayarları `src/scene/quality.ts` içindedir.

## Parça hiyerarşisi

```text
ersoylarScene
├── building (sabit)
│   └── balcony (sabit, sağ kenarı yükleme için açık)
├── truck (sabit, kabin sola bakar)
├── outriggers (sabit, dört taban y=0 düzleminde)
├── boomPivot (kamyondaki mafsalın dünya konumu)
│   ├── railBase
│   │   └── railMiddle
│   │       └── railTip
│   └── carriage
├── hydraulicBarrel / hydraulicRod (kol açısıyla uyumlu piston)
├── platform (dünya uzayında yatay, taşıyıcıdan X yönünde 0.95 ayrılmış)
│   └── platformYoke (ray ile platformu bağlayan konsol)
└── boxes (başlangıçta balkonda, 3 ayrı koli)
```

`createSceneModel(gltf.scene, invalidate)` Blender modelini kopyalar ve bütün parçaları tipli `parts` sözlüğüyle döndürür. Her grup aynı zamanda Three.js `name` alanıyla aranabilir. `update({ boomAngle, middleExtension, tipExtension, platformProgress })` rayları ve taşıyıcıyı günceller; platformun dünya konumunu taşıyıcıya bağlar, dönüşünü yatay tutar. Hidrolik pistonun konumu ve uzaması kol açısını izler. Uzamalar ayrı ayrı kontrol edilir ve güvenli bindirme aralığında sınırlandırılır. Geliştirmede API `window.__ERSOYLAR_SCENE__` üzerinden incelenebilir.

`setJourneyProgress(p)` koli aktarımı ve inişi birlikte uygular. Düşük seviyeli `loadBoxes()` yalnızca dünya konumunu koruyarak parent değiştirir; ayrıca konum aktarımı yapmaz. `reset()` ilk durumu geri getirir. Örnek, geliştirici konsolunda:

```js
const scene = window.__ERSOYLAR_SCENE__
scene.setJourneyProgress(0.68)
scene.reset()
```

HTML metni, düğmeler ve `.story-layer` kartları Canvas dışında kalır. `.scene-stage` sticky'dir, `.scene-section` 455svh yüksekliğindedir. Kamera kontrolü `CameraRig` bileşenindedir; akış modunda OrbitControls oluşturulmaz. Kaydırma örneklemesi platformu ve kamera takibini aynı ilerlemeyle günceller. Sayısal ölçüler görsel sahne birimleridir; gerçek hizmet kapasitesi veya araç teknik özellikleri değildir.

Kullanıcının sağladığı onaylı logo, değiştirilmeden `public/brand/ersoylar-logo.png` olarak saklanır; navbar ve footer içinde gösterilir. E-posta, açık adres, kapasite, çalışma saati, sertifika veya müşteri yorumu uydurulmamıştır. Teleskop kapanışı henüz animasyona bağlı değildir. İki web fontu yüklenemezse sistem fontları kullanılır.

## Depo kapsamı

Bu depo web kaynaklarını, kilit dosyasını, onaylı logoyu, güncel GLB modelini, düzenlenebilir Blender sahnesini, model üretim betiklerini ve önceki önizleme PNG dosyalarını içerir. `node_modules/`, `dist/`, geçici çalışma dosyaları ve eski ZIP yedekleri eklenmez. Bağımlılıklar `npm ci`, üretim çıktısı `npm run build` ile oluşturulur.
