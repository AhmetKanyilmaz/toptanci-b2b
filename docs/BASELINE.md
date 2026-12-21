# Baseline Denetim Raporu (Phase 1)

**Tarih:** 2026-12-21  
**Dal:** `feature/security-quality-improvements`  
**Kapsam:** `toptanci-b2b` (Next.js 16 App Router, React 19, TypeScript, Zustand, Tailwind CSS v4)

---

## 1. Başlangıç Komutları Sonuçları

| Kontrol | Komut | Sonuç | Notlar |
|---------|-------|-------|--------|
| Bağımlılık Kurulumu | `npm ci` | Başarılı | 362 paket kuruldu; `npm audit`: 19 açık (9 moderate, 8 high, 2 critical) |
| Typecheck | `npx tsc --noEmit` | Başarılı | 0 hata |
| ESLint | `npm run lint` | **Başarısız** | 2 hata (`react-hooks/set-state-in-effect` — `app/admin/page.tsx:788`, `app/page.tsx:43`), 1 uyarı (`BrandLogo.tsx:11`) |
| Production Build | `npm run build` | Başarılı | 10/10 statik sayfa, API rotaları dinamik |
| Otomatik Testler | — | **Eksik** | `package.json` içinde test script'i ve test dosyası yok |

---

## 2. Bilinen Bulguların Kaynak Kod Üzerinden Doğrulanması

| # | Bulgu | Önem | Durum | Dosya / Satır Referansı |
|---|-------|------|-------|-------------------------|
| 1 | Sabit varsayılan oturum imzalama anahtarı (`SESSION_SECRET`) | **Kritik** | **Doğrulandı** | `app/lib/adminAuth.ts:13` — `process.env.ADMIN_SESSION_SECRET || 'rifat-center-local-demo-secret'` üretimde dahil her ortamda tahmin edilebilir sabit anahtara düşüyor. |
| 2 | Varsayılan demo kullanıcı adı ve parolaları (`admin123`, `musteri123`) | **Yüksek** | **Doğrulandı** | `app/lib/adminAuth.ts:15-26` — `ADMIN_PASSWORD || 'admin123'` ve `CUSTOMER_PASSWORD || 'musteri123'` üretim ortamında da geçerli. Ayrıca `app/lib/demoClient.ts:44-48` içinde istemci tarafında sabit demo parolaları var. |
| 3 | Sunucu tarafında oturum geçerlilik süresinin yetersiz doğrulanması | **Yüksek** | **Doğrulandı** | `app/lib/adminAuth.ts:38-65` — `createSessionToken` ve `verifySessionToken` token içine `iat`/`exp` zaman damgası koymuyor ve süre dolumunu kontrol etmiyor. Cookie `maxAge` (7 gün) yalnızca tarayıcı tarafında; token süresiz geçerli. |
| 4 | Katalog okuma hatasında varsayılan verinin mevcut verinin üzerine yazılması | **Kritik** | **Doğrulandı** | `app/lib/catalogDb.ts:21-24` — `catch` bloğu `ENOENT`, izin hatası veya bozuk JSON ayrımı yapmadan `await writeCatalog(defaultCatalogData)` çağırarak mevcut `data/catalog.json` dosyasının üzerine yazıyor. |
| 5 | Katalog verilerinde yetersiz runtime schema validation | **Yüksek** | **Doğrulandı** | `app/api/catalog/route.ts:16-19` — Yalnızca `body`, `Array.isArray(body.products)` ve `Array.isArray(body.heroSlides)` kontrolü yapılıyor. Ürün fiyatı, indirim, stok (`boxCount`), kategori, görsel URL ve ayarlar doğrulanmıyor. |
| 6 | Dosya yüklemelerinde gerçek dosya içeriğinin doğrulanmaması | **Yüksek** | **Doğrulandı** | `app/api/upload/route.ts:27-40` — Yalnızca `file.type` (istemcinin gönderdiği MIME başlığı) kontrol ediliyor; magic bytes / dosya imzası kontrolü yok. Boş (`size === 0`) dosyalar reddedilmiyor. |
| 7 | Otomatik iş mantığı testlerinin eksikliği | **Orta** | **Doğrulandı** | `package.json:5-10` — Test altyapısı, birim veya entegrasyon testi bulunmuyor. |
| 8 | Demo ve üretim güvenliği arasındaki sınırların yetersiz olması | **Yüksek** | **Doğrulandı** | `app/lib/adminAuth.ts:13-26`, `app/api/auth/route.ts:32-37` (`secure` cookie flag'i yok, rate limit yok, CSRF/Origin kontrolü yok). `app/lib/demoClient.ts` yalnızca `NEXT_PUBLIC_STATIC_DEMO === 'true'` ile ayrılıyor ancak sunucu tarafında demo/üretim modu ayrımı ve üretim guard'ı yok. |

---

## 3. Ek Denetim Bulguları

1. **ESLint Hataları (`react-hooks/set-state-in-effect`):**
   - `app/admin/page.tsx:788` ve `app/page.tsx:43` içinde `IS_STATIC_DEMO` dalında `useEffect` içinde senkron `setState` çağrısı mevcut ESLint (`eslint-config-next` 16.2.10) kuralını ihlal ediyor.
2. **Cookie Güvenliği (`app/api/auth/route.ts:32-37`):**
   - `secure: process.env.NODE_ENV === 'production'` ayarı eksik; `sameSite: 'lax'` var ancak CSRF/Origin kontrolü durum değiştiren `PUT /api/catalog`, `POST /api/upload`, `POST/DELETE /api/auth` uçlarında yok.
3. **Parola Güvenliği (`app/lib/adminAuth.ts:34`):**
   - Üretimde düz metin `u.password === password` karşılaştırması yapılıyor; `scrypt`/hash desteği ve timing-safe karşılaştırma yok; giriş rate limiting yok.
4. **Katalog Eşzamanlılık (`app/lib/catalogDb.ts:38`):**
   - Doğrudan `writeFile` kullanılıyor; atomik geçici dosya + `rename` ve eşzamanlı yazma kilidi/versiyon kontrolü yok.
5. **Sepet ve Fiyat Hesaplama (`app/store/cartStore.ts`, `app/api/catalog/route.ts`):**
   - `updateQuantity` ve `addItem` tam sayı / üst sınır / NaN kontrolü içermiyor; `totalPrice()` kayan nokta çarpımı yapıyor (`Math.round` / kuruş bazlı tam sayı hesabı yok).
6. **GitHub Pages Workflow (`.github/workflows/pages.yml`):**
   - `rm -rf app/api` ile statik export alıyor (`GITHUB_PAGES=true`). Kalite kapısı workflow'u (`.github/workflows/ci.yml`) henüz yok.
