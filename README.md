# Toptancım — B2B Toptan E-Ticaret Platformu

İşletmeler için koli ve birim bazlı fiyatlandırma, dinamik vitrin yönetimi, yerel dosya yükleme ve WhatsApp üzerinden hızlı sipariş akışı sunan **Next.js 16 (App Router)** tabanlı B2B toptan alışveriş uygulaması.

## Canlı Demo (GitHub Pages)

- **Canlı Demo:** [https://ahmetkanyilmaz.github.io/toptanci-b2b/](https://ahmetkanyilmaz.github.io/toptanci-b2b/)

> Not: GitHub Pages statik barındırma sunduğu için canlı demoda yapılan admin değişiklikleri ve görsel yüklemeleri tarayıcının `localStorage` alanında saklanır. Tam sunucu tarafı kalıcılık için yerel kurulum (`npm run dev`) kullanabilirsiniz.

## Demo / Admin Paneli Giriş Bilgileri

Uygulamayı incelemek veya yönetim panelini test etmek için `/giris` sayfasından aşağıdaki demo hesaplarıyla giriş yapabilirsiniz:

| Rol | Giriş Sayfası | Kullanıcı Adı | Şifre | Erişim |
| --- | --- | --- | --- | --- |
| **Yönetici (Admin)** | `/giris` → `/admin` | `admin` | `admin123` | Ürün, vitrin, afiş, kampanya ve mağaza ayarları yönetimi |
| **Müşteri (Demo)** | `/giris` | `musteri` | `musteri123` | Standart müşteri oturumu |

## Özellikler

- **Vitrin & Katalog (`/`)**
  - Ana kategori ve alt kategori filtrelemeli canlı arama (`SearchBox`) ve mega menü (`CategoryMenuModal`)
  - Otomatik dönen **Ana Vitrin Slider**, **Yan Afiş Slider**, **Yan Ürün Vitrini** ve **Bugünün Yıldız Ürünleri**
  - Koli fiyatı ve indirim oranı üzerinden otomatik **birim (adet) fiyat** hesaplama
- **Sepet & WhatsApp Sipariş (`/sepet`)**
  - `localStorage` kalıcılığına sahip Zustand sepet yönetimi
  - Firma adı, iletişim telefonu ve sipariş notu alanlarıyla formatlanmış **WhatsApp sipariş özeti**
  - Admin panelinden dinamik olarak güncellenebilen mağaza adı ve WhatsApp numarası
- **Rol Tabanlı Kimlik Doğrulama (`/giris` & `/admin`)**
  - `admin` ve `customer` rolleriyle HMAC imzalı HTTP-only çerez tabanlı oturum yönetimi
  - Yönetim paneli bağlantısı yalnızca `admin` rolüyle giriş yapıldığında vitrinde görünür; müşteri hesapları `/admin` rotasına ve yazma API'lerine erişemez
  - Varsayılan hesaplar: Yönetici (`admin` / `admin123`), Müşteri (`musteri` / `musteri123`)
- **Yönetim Paneli (`/admin`)**
  - Ürün ekleme, silme ve satır içi koli fiyatı / adet / indirim / kampanya güncelleme
  - Afişler için sürükle-bırak odak noktası ve yakınlaştırma (`BannerCropEditor`)
  - Sunucu tarafı görsel yükleme (`POST /api/upload` → `public/uploads/`)
- **Sıfır Kurulumlu Yerel Backend**
  - Harici veritabanı veya bulut hesabı gerektirmez. Katalog verileri `data/catalog.json` üzerinde, yüklenen görseller `public/uploads/` klasöründe saklanır.

## Teknoloji Yığını

- **Framework:** Next.js 16 (App Router, Route Handlers)
- **Arayüz:** React 19, Tailwind CSS v4, TypeScript
- **Durum Yönetimi:** Zustand (`useCatalogStore`, `useCartStore`)

## Kurulum ve Çalıştırma

```bash
npm install
npm run dev
```

Tarayıcıda [http://localhost:3000](http://localhost:3000) adresini açın.

### Opsiyonel Ortam Değişkenleri (`.env.local`)

```env
ADMIN_PASSWORD=admin123
ADMIN_SESSION_SECRET=gizli-anahtar
NEXT_PUBLIC_WHATSAPP_NUMBER=905555555555
```

## Komutlar

- `npm run dev` — Geliştirme sunucusunu başlatır
- `npm run build` — Üretim derlemesini oluşturur
- `npm run lint` — ESLint kontrollerini çalıştırır
