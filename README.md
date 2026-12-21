# Toptancım — B2B Toptan E-Ticaret Platformu

İşletmeler için koli ve birim bazlı fiyatlandırma, dinamik vitrin yönetimi, güvenli görsel yükleme ve WhatsApp üzerinden sipariş özeti akışı sunan **Next.js 16 (App Router)** tabanlı B2B toptan alışveriş uygulaması.

## Kullanılan Teknolojiler

- **Framework:** Next.js 16 (App Router, Route Handlers)
- **Arayüz:** React 19, Tailwind CSS v4, TypeScript
- **Durum Yönetimi:** Zustand (`useCatalogStore`, `useCartStore`)
- **Test & Kalite:** Node.js Test Runner (`node:test`), ESLint 9, TypeScript (`tsc --noEmit`)

## Uygulama Özellikleri

- **Vitrin & Katalog (`/`):** Kategori mega menüsü (`CategoryMenuModal`), canlı arama (`SearchBox`), ana vitrin slider, yan vitrin ve yıldız ürünler.
- **Kuruş Bazlı Fiyat & Sepet (`/sepet`):** Koli ve indirimli birim fiyat hesaplamaları kuruş bazlı tam sayı aritmetiğiyle yapılır; WhatsApp sipariş mesajı oluşturulurken ürün fiyatları güncel katalogdan doğrulanır. *(Not: WhatsApp siparişi ödeme tahsilatı veya kesinleşmiş sipariş değil, sipariş talebi iletimidir.)*
- **Yönetim Paneli (`/admin`):** Ürün ekleme/silme/güncelleme, slider odak/yakınlaştırma düzenleyici, görsel yükleme (`POST /api/upload`) ve mağaza ayarları.
- **İki Çalışma Modu:** Gerçek sunucu modu (HMAC imzalı `HttpOnly` çerez + `data/catalog.json`) ve statik GitHub Pages demo modu (`localStorage`).

## Ekran Görüntüleri

Yönetim paneli doğrulama ekran görüntüsü:

![Yönetim Paneli](docs/screenshots/admin-panel.png)

## Yerel Kurulum

```bash
npm ci
cp .env.example .env.local
```

### Güvenli Oturum Anahtarı Oluşturma

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Üretilen değeri `.env.local` içindeki `ADMIN_SESSION_SECRET` alanına yazın. Üretimde parola için `scrypt` hash üretimi:

```bash
node -e "const c=require('crypto'),s=c.randomBytes(16).toString('hex');console.log('scrypt$'+s+'$'+c.scryptSync('GUCLU_PAROLA',s,64).toString('hex'))"
```

### Gerçek Sunucu Modu

```bash
npm run dev
# veya üretim derlemesi için:
npm run build
npm run start
```

### Statik GitHub Pages Demo Modu

- **Canlı Demo:** [https://ahmetkanyilmaz.github.io/toptanci-b2b/](https://ahmetkanyilmaz.github.io/toptanci-b2b/)
- Statik mod (`GITHUB_PAGES=true`) sunucu API rotaları olmadan dışa aktarılır ve değişiklikleri yalnızca tarayıcı `localStorage` alanında tutar.

### Demo Giriş Bilgileri (Yalnızca Demo Modu)

Aşağıdaki bilgiler **yalnızca statik GitHub Pages demosu** veya yerel geliştirmede `ENABLE_DEMO_AUTH=true` ayarlandığında geçerlidir. **Üretim modunda (`NODE_ENV=production`) kesinlikle devre dışıdır.**

| Rol | Kullanıcı Adı | Demo Parola |
| --- | --- | --- |
| **Yönetici (DEMO)** | `admin` | `admin123` |
| **Müşteri (DEMO)** | `musteri` | `musteri123` |

## Testlerin Çalıştırılması

```bash
npm run typecheck
npm run lint
npm test
```

## Build ve Yayınlama

- **Üretim build:** `npm run build`
- **GitHub Pages statik export:** `.github/workflows/pages.yml` üzerinden `main` dalına push yapıldığında otomatik yayınlanır.
- **Kalite kapısı:** `.github/workflows/ci.yml` typecheck, lint, test, secret taraması, üretim build ve statik export kontrollerini çalıştırır.

## Bilinen Mimari Sınırlamalar

- Katalog verileri `data/catalog.json` dosyasında tutulur; çoklu sunucu instance'ı yerine tek sunucu kurulumu için uygundur.
- Giriş rate limiting bellek içi tutulur; dağıtık ortamlar için merkezi bir store gerektirir.
- WhatsApp sipariş akışı müşteriyi `wa.me` bağlantısına yönlendirir; sunucu tarafında sipariş/ödeme kaydı tutmaz.

## Geliştirme Süreci ve Yapay Zekâ Kullanımı

Bu proje, yapay zekâ destekli geliştirme araçlarından yararlanılarak geliştirilmiştir.

- **Yapay zekâ desteği kullanılan alanlar:** İlk uygulama iskeletinin ve bileşenlerin oluşturulması, güvenlik açıklarının analizi ve giderilmesi, hata ayıklama, kod refactoring, otomatik testlerin (`tests/security.test.ts`, `tests/business.test.ts`) yazılması ve dokümantasyonun (`SECURITY.md`, `CHANGELOG.md`, `docs/FINAL_QA_REPORT.md`) hazırlanması.
- **Proje kapsamı ve iş gereksinimleri:** B2B koli/birim fiyatlandırma, kategori ve vitrin yönetimi, GitHub Pages statik demo modu ile yerel JSON sunucu modunun birlikte desteklenmesi ve WhatsApp üzerinden sipariş talebi iletimi gibi temel gereksinimler proje hedefleri doğrultusunda şekillendirilmiştir.
- **Doğrulama yöntemi:** Yapılan iyileştirmeler otomatik `tsc --noEmit`, `eslint`, `node --test` güvenlik/iş mantığı testleri, üretim ve statik export derlemeleri ile tarayıcı üzerinden gerçekleştirilen canlı kontrollerle doğrulanmıştır.
- **Tamamlanmamış özellikler ve sınırlamalar:** Gerçek ödeme entegrasyonu, veritabanı tabanlı çoklu sunucu desteği ve sunucu tarafında kalıcı sipariş takibi bu sürümün kapsamında değildir.
