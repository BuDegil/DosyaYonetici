# OrtakDosya

Hafif, çevrimdışı-öncelikli, modüler Windows dosya yöneticisi. Tarayıcıda çalışan MVP; masaüstü Rust/C++ çekirdeğine tipli IPC ile bağlanmaya hazır.

## Kurulum

```bash
npm install
npm run dev        # geliştirme
npm run test       # testler (vitest)
npm run typecheck  # tip denetimi
npm run build      # üretim derlemesi
npm run zip        # kaynak kodu ZIP olarak paketler (release/)
```

## Mimari

- `src/engine` — Dosya motoru sözleşmesi (`list(root, relative, offset, limit)` → `{schema,status,total,skipped,offset,returned,entries:[{name,kind,bytes,hidden}]}`) ve iki adaptör:
  - `demoEngine` — Tarayıcı modu, etiketli demo veri. Yıkıcı işlemler asla başarılı simüle edilmez (`status: 'unavailable'`).
  - `nativeEngine` — Masaüstü adaptörü. `window.__ORTAK_NATIVE__` köprüsünü bekler (Tauri/Electron preload enjekte eder); köprü yoksa dürüstçe `unavailable` döner.
- `src/state` — Zustand depoları; paneller, sekmeler, sık kullanılanlar, etiketler, iş günlüğü localStorage'a kaydedilir.
- `src/ops` — Kopyala/taşı/yeniden adlandır/geri dönüşüm planlama, çakışma önizleme, ilerleme, geri alma planı.
- `src/diagnostics` — OrtakLog: yerel JSONL yapılandırılmış günlük (dosya içeriği veya kimlik bilgisi tutulmaz).
- `src/components` — Arayüz: split paneller, sekmeler, klasör ağacı, liste/ızgara görünüm, önizleme, Galaksi, ayarlar, eklenti yöneticisi, kasa.
- `src/components/GalaxyView.tsx` — 2B uzamsal dosya tarayıcı (canvas). Yerleşim yalnızca görseldir; fiziksel yollar hiçbir zaman değiştirilmez.

## Güvenlik ilkeleri

- Bulut, kimlik doğrulama, telemetri, CDN veya otomatik ağ isteği yoktur.
- Sessiz üzerine yazma/silme yoktur: çakışma durumunda açık onay gerekir.
- Önizlenen dosyalar çalıştırılmaz; yetki yükseltmesi yoktur.
- Tarayıcı modunda yıkıcı işlemler yapılır değil, "kullanılamaz" olarak işaretlenir.

## Klavye kısayolları

- `Ctrl+T` yeni sekme · `Ctrl+W` sekmeyi kapat · `Ctrl+B` kenar çubuğu · `Ctrl+F` ara · `Ctrl+Z` işlem geçmişi · `Ctrl+1..9` panel seç
