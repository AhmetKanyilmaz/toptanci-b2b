# Toptancım B2B — GitHub'a açılabilir, iki kurulumlu sürüm

**Tarih:** 2026-12-04  
**Durum:** Tasarım — uygulama öncesi onay bekliyor  
**Proje:** `toptanci-b2b` (Next.js 16, React 19, TypeScript, Tailwind 4)

## 1. Amaç

Bu proje GitHub'da herkesin kullanabileceği bir toptancı vitrin + sipariş uygulamasına dönüşecek. İki kurulum yolu olacak:

1. **Kendi bilgisayarı / kendi sunucusu:** SQLite dosyası + yerel görsel klasörü. Dış servis gerekmez.
2. **Supabase:** Supabase Postgres + Supabase Storage. Vercel veya benzeri bir platformda çalışır.

Her iki modda da aynı uygulama, aynı yönetim paneli ve aynı davranış olacak. Yönetim paneline **tek şifre** ile girilecek; panel halka açık olmayacak.

Başarı ölçütü: Bir kişi repoyu klonlayıp README'deki adımları izleyerek 10 dakika içinde kendi bilgisayarında çalıştırabilmeli; Supabase kullanmak isteyen de SQL'i uygulayıp ortam değişkenlerini girerek aynı uygulamayı yayına alabilmeli.

### Verilen kararlar

- **Marka:** `Toptancım`. Logo, başlık ve README bu isme göre güncellenir.
- **İlk yayın önceliği:** Önce local SQLite; Supabase ikinci faz. Local mod geliştirme ve doğrulama için ana yol.
- **Demo katalog:** Repoyu inceleyenlerin boş ekran görmemesi için 8 demo ürün, 2 hero slaytı ve yerel demo görselleri hazır gelir. Gerçek katalog sonradan admin panelinden girilir.
- **Supabase test projesi:** Şimdilik yok. Supabase adaptörü, SQL'i ve RPC'leri yazılır; gerçek doğrulama test projesi bağlanınca yapılır.
- **Fiyat değişimi:** Sepet fiyatı ile sipariş anındaki fiyat farklıysa sipariş **durdurulur**, güncel toplam gösterilir ve müşteriden yeniden onay istenir.
- **Admin sipariş ekranı:** Müşteri bilgileri, telefon, not, kalemler, koli adetleri, toplam ve durum görünür.
- **Sepet:** `localStorage`'da kalır; sunucuda sepet saklanmaz.

## 2. Neden şimdi

Mevcut çalışma ağacı yerelde çalışıyor ve ana akışlar (vitrin, sepet, admin ürün ekleme, görsel yükleme) doğru. Henüz yayınlanmış bir kurulum yok; bu repo ilk kez GitHub'a açılacak. Veri tamamen tarayıcıdaki `localStorage`'da:

- Katalog her ziyaretçinin kendi tarayıcısında ayrı duruyor.
- Admin paneli şifresiz; `/admin` adresini bilen herkes ürün silebilir.
- Sipariş sunucuya hiç uğramıyor; sadece WhatsApp linki açılıyor.
- Görseller base64 olarak tarayıcıda tutuluyor; sayfa ağırlaşıyor ve veri kaybı riski var.
- Aynı ürün fiyatı iki farklı yerde (sepet ve sunucu) farklı hesaplanabiliyor.

Bu sürüm, uygulamayı gerçek bir sunucu uygulamasına çeviriyor: katalog sunucuda, sipariş sunucuda, admin oturumu sunucuda.

## 3. Kapsam

### Hedefler

- Tek kod tabanı; `DATA_PROVIDER=local` veya `DATA_PROVIDER=supabase`.
- Ürünler, hero slaytları, yan vitrin, yıldız ürünler ve siparişler sunucuda kalıcı.
- Tek şifreli admin girişi; imzalı, `HttpOnly` oturum çerezi.
- Admin paneli için gizli/az bilinen yol, `noindex`, public link yok.
- Siparişin sunucuda oluşturulması; fiyatın sunucuda yeniden hesaplanması.
- Görsellerin sunucuya yüklenmesi (yerel klasör veya Supabase Storage).
- Yerel kurulumda sıfır dış bağımlılık; Supabase kurulumunda yönetilen altyapı.
- Repoyu inceleyenler için hazır demo katalog ve demo görseller.
- GitHub'a uygun README, `.env.example`, Docker, CI, lisans ve güvenlik notları.

### Kapsam dışı (v1)

- Çok mağazalı SaaS / `store_id`.
- Müşteri hesapları, üyelik, sipariş geçmişi ekranı.
- Online ödeme, kredi kartı, havale entegrasyonu.
- Stok takibi, varyant, barkod.
- Çoklu admin kullanıcı, rol yönetimi, Supabase Auth.
- E-posta/SMS bildirimi.
- Çoklu dil, çoklu para birimi.
- Otomatik muhasebe/ERP entegrasyonu.

### Anti-goals (başarısız sayılacak durumlar)

- Admin panelinin şifresiz veya tahmin edilebilir bir linkle korunmasız kalması.
- Supabase service-role anahtarının tarayıcıya sızması.
- Sipariş toplamının tarayıcıdan gelen fiyata güvenmesi.
- Yerel modda verinin `node_modules` veya geçici klasör içinde kaybolması.
- İki veri sağlayıcısının farklı davranması (özellikle silme ve sıralama).

## 4. Mevcut durumun özeti

- `app/page.tsx`: tamamen client component; katalog ve sepet Zustand + `localStorage`.
- `app/admin/page.tsx`: client component; ürün ekleme/silme, hero, yan vitrin, yıldız ürünler.
- `app/sepet/page.tsx`: client; sepet `localStorage`; WhatsApp linki `window.open`.
- `app/store/catalogStore.ts`: `toptantr-catalog` v1/v2; mojibake düzeltmesi; varsayılan 8 ürün.
- `app/store/cartStore.ts`: `toptantr-cart` v1.
- `app/globals.css`: eski hero formunu CSS ile gizleyen kırılgan seçiciler var.
- `app/layout.tsx`: smooth scroll uyarısı veriyor.
- Admin linki ana sayfada açıkça duruyor (`app/page.tsx:100`).
- Fiyatlar kuruş yerine ondalık TL; sepet ve WhatsApp'ta formatlanmamış.
- "Birim fiyat" etiketi aslında koli fiyatını gösteriyor; "adet" ile "koli" karışıyor.

## 5. Yaklaşımlar

### A) Çift adaptör: Local SQLite + Supabase (seçilen)

Ortak bir repository arayüzü; iki implementasyon. Uygulama hangi sağlayıcıda çalıştığını bilmez.

- **Artı:** Yerel kurulum gerçekten kolay; Docker'sız, dış servissiz çalışır. Supabase isteyen aynı uygulamayı kullanır.
- **Eksi:** İki adaptörün bakımı ve contract testleri gerekir.
- **Neden seçildi:** "İsteyen kendi bilgisayarında, isteyen Supabase'de" hedefinin en doğrudan karşılığı. Self-host tarafında sıfır dış bağımlılık, GitHub'da adoption için en büyük avantaj.

### B) Tek Supabase yolu

- **Artı:** Tek kod yolu; auth, storage, RLS hazır.
- **Eksi:** Kendi bilgisayarında çalıştırmak isteyen Supabase CLI + Docker + birkaç servis kurmak zorunda. "İndir, çalıştır" hissi kaybolur.
- **Neden seçilmedi:** Yerel kurulum hedefini zorlaştırıyor.

### C) Tek Postgres yolu (Drizzle + PGlite)

- **Artı:** Aynı şema, tek veri kodu; yerelde dosya tabanlı PGlite.
- **Eksi:** PGlite yeni bir teknoloji; üretimde yedekleme/dayanıklılık ve ekip alışkanlığı açısından A kadar rahat değil. Supabase'e geçiş yine ayrı bir bağlantı katmanı gerektirir.
- **Neden seçilmedi:** Yerel dayanıklılık ve basitlik dengesi A'da daha iyi.

**Karar:** A. Admin için tek şifre + imzalı cookie. Supabase Auth kullanılmayacak.

## 6. Mimari

```
Tarayıcı
  ├─ Mağaza (server component + client etkileşim)
  ├─ Sepet (client, localStorage)
  └─ Admin (server component + client panel)
        │
        ▼
Next.js sunucusu (Node runtime)
  ├─ Server Actions / Route Handlers
  ├─ Auth (scrypt + HMAC cookie)
  ├─ Data Access Layer (DAL)
  │     ├─ LocalRepository (better-sqlite3)
  │     └─ SupabaseRepository (@supabase/supabase-js + RPC)
  └─ Medya
        ├─ Local: data/uploads + /api/media/[...path]
        └─ Supabase: Storage bucket
```

### Temel kurallar

- **Tarayıcı veritabanına doğrudan yazmaz.** Supabase modunda bile tüm yazma/okuma Next.js sunucusundan geçer. Service-role anahtarı yalnızca sunucuda.
- **Fiyat sunucuda hesaplanır.** Sepetten gelen `price` yok sayılır; sadece `productId` + `quantity` kabul edilir. Sipariş anında `expectedTotalKurus` eşleşmezse sipariş oluşmaz; müşteri güncel toplamı yeniden onaylar.
- **Admin yetkisi her yerde kontrol edilir.** `proxy.ts` sadece yönlendirme/rewrite yapar; asıl kontrol admin layout ve her server action içinde `requireAdmin()` ile yapılır.
- **Para birimi kuruş (integer).** `boxPriceKurus`, `lineTotalKurus`, `totalKurus`. Gösterimde `Intl.NumberFormat('tr-TR')`.
- **Tek mağaza.** Her kurulum kendi verisini taşır.

## 7. Veri modeli

### Ortak kavramlar

- `Product.boxPriceKurus`: indirimsiz **koli** fiyatı, kuruş.
- `Product.discountPercent`: 0–99 arası tam sayı.
- `Product.boxCount`: koli içi adet.
- İndirimli koli fiyatı: `round(boxPriceKurus * (100 - discountPercent) / 100)`.
- Birim adet fiyatı: gösterimde `discountedBoxPrice / boxCount`.
- `OrderItem.quantity`: **koli** adedi. Sepetteki `quantity` de koli adedidir; etiketler buna göre düzeltilir.

### SQLite şeması (`data/app.db`)

```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  box_price_kurus INTEGER NOT NULL CHECK (box_price_kurus >= 1),
  category TEXT NOT NULL,
  sub_category TEXT NOT NULL,
  box_count INTEGER NOT NULL CHECK (box_count >= 1),
  image_url TEXT NOT NULL DEFAULT '',
  discount_percent INTEGER NOT NULL DEFAULT 0 CHECK (discount_percent BETWEEN 0 AND 99),
  campaign INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE hero_slides (
  id TEXT PRIMARY KEY,
  sort_order INTEGER NOT NULL,
  badge TEXT NOT NULL,
  title TEXT NOT NULL,
  highlighted_text TEXT NOT NULL,
  description TEXT NOT NULL,
  button_text TEXT NOT NULL,
  featured_product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
  image_only INTEGER NOT NULL DEFAULT 0,
  banner_image TEXT NOT NULL DEFAULT '',
  banner_position_x INTEGER NOT NULL DEFAULT 50,
  banner_position_y INTEGER NOT NULL DEFAULT 50,
  banner_zoom REAL NOT NULL DEFAULT 1
);

CREATE TABLE side_banners (
  id TEXT PRIMARY KEY,
  sort_order INTEGER NOT NULL,
  image_url TEXT NOT NULL
);

CREATE TABLE side_products (
  product_id TEXT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL
);

CREATE TABLE star_products (
  product_id TEXT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL
);

CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  client_request_id TEXT UNIQUE,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  total_kurus INTEGER NOT NULL CHECK (total_kurus >= 0),
  status TEXT NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'confirmed', 'shipped', 'cancelled')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  box_price_kurus INTEGER NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  line_total_kurus INTEGER NOT NULL
);

CREATE INDEX idx_products_category ON products(category, sub_category);
CREATE INDEX idx_hero_slides_order ON hero_slides(sort_order);
CREATE INDEX idx_orders_created ON orders(created_at DESC);
```

### Supabase şeması

Aynı tablolar Postgres tipleriyle:

- `integer` yerine `bigint` (kuruş), `text`, `boolean`, `timestamptz`, `numeric(4,2)` (zoom).
- `orders.id` ve `products.id` `text` kalabilir; uygulama `crypto.randomUUID()` üretir.
- Tüm tablolarda `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` ve **anon/authenticated için hiçbir policy yok**. Sadece service-role erişir.
- Storage bucket: `product-images`, public read. Yazma sadece service-role.
- Çok adımlı işlemler için `security definer` RPC'ler:
  - `create_order(...)`: sipariş + kalemleri tek transaction.
  - `replace_hero_slides(p_slides jsonb)`: slaytları sırayla değiştir.
  - `replace_side_banners(p_banners jsonb)`.
  - `set_side_products(p_ids text[])`.
  - `set_star_products(p_ids text[])`.
- RPC'lerde `search_path = public`; `revoke all ... from anon, authenticated; grant execute ... to service_role;`.

### Varsayılan veri

- `lib/data/defaults.ts` içinde 8 demo ürün + 2 hero slaytı + yıldız/yan vitrin seçimleri, kuruş cinsinden.
- Demo ürün görselleri `public/demo/products/*.svg` altında yerel ve telifsizdir; seed verisi bu yolları kullanır. Böylece repo ilk açıldığında "Görsel yok" yerine dolu bir vitrin görünür.
- Gerçek ürün görselleri admin panelinden JPEG/PNG/WebP olarak yüklenir; SVG yükleme yine yasaktır. Demo SVG'ler yalnızca repoyla gelen güvenilir statik dosyalardır.
- Yerel adaptör ilk açılışta veritabanı boşsa otomatik seed eder.
- Supabase için `npm run seed:supabase` aynı varsayılanları service-role ile yükler.
- Gerçek/özel katalog yok; demo katalog yeterli. localStorage içe aktarma v1'in zorunlu parçası değildir.

## 8. Repository / Data Access Layer

`lib/data/types.ts` ortak sözleşme:

```ts
export type ProductInput = {
  name: string;
  boxPriceKurus: number;
  category: Category;
  subCategory: string;
  boxCount: number;
  imageUrl?: string;
  discountPercent: number;
  campaign: boolean;
};

export type HeroSlideInput = {
  badge: string;
  title: string;
  highlightedText: string;
  description: string;
  buttonText: string;
  featuredProductId: string | null;
  imageOnly: boolean;
  bannerImage: string;
  bannerPositionX: number;
  bannerPositionY: number;
  bannerZoom: number;
};

export type OrderLineInput = {
  productId: string;
  quantity: number;
};

export type OrderDraft = {
  id: string;
  orderNumber: string;
  clientRequestId: string;
  customerName: string;
  customerPhone: string;
  note: string;
  totalKurus: number;
  items: Array<{
    id: string;
    productId: string;
    productName: string;
    boxPriceKurus: number;
    quantity: number;
    lineTotalKurus: number;
  }>;
};

export type OrderSummaryDTO = {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  totalKurus: number;
  status: OrderStatus;
  createdAt: string;
  itemCount: number;
};
```

`createOrderAction` ayrıca `expectedTotalKurus` alır. Bu, müşterinin ekranda gördüğü toplamdır; sunucu yeniden hesapladığı toplamla eşleşmezse sipariş oluşturmaz.

Repository metotları:

```ts
interface Repository {
  getCatalog(): Promise<CatalogDTO>;

  createProduct(input: ProductInput): Promise<ProductDTO>;
  updateProduct(id: string, input: Partial<ProductInput>): Promise<ProductDTO>;
  deleteProduct(id: string): Promise<void>;

  replaceHeroSlides(slides: HeroSlideInput[]): Promise<void>;
  replaceSideBanners(banners: Array<{ imageUrl: string }>): Promise<void>;
  setSideProducts(ids: string[]): Promise<void>;
  setStarProducts(ids: string[]): Promise<void>;

  createOrder(draft: OrderDraft): Promise<OrderDTO>;
  listOrders(limit?: number): Promise<OrderSummaryDTO[]>;
  getOrder(id: string): Promise<OrderDTO | null>;
  updateOrderStatus(id: string, status: OrderStatus): Promise<void>;
  findByClientRequestId(clientRequestId: string): Promise<OrderDTO | null>;
}
```

- `getRepository()` `DATA_PROVIDER` değerine göre singleton döner.
- Tüm repository dosyaları `import 'server-only'` içerir.
- DTO'lar yalnızca public alanları taşır; `orders` DTO'su mağazaya asla verilmez.
- Yerel adaptör `better-sqlite3` transaction kullanır.
- Supabase adaptörü RPC'lerle atomikliği sağlar.

### Contract testleri

Aynı test seti iki adaptöre karşı çalışır:

- Ürün ekleme/güncelleme/silme.
- Ürün silinince yan/yıldız listelerinden düşme; sipariş kaleminde isim snapshot'ının kalması.
- Hero sıralaması ve featured product `SET NULL`.
- Sipariş oluşturma + kalemler + toplam.
- Aynı `clientRequestId` ile ikinci istekte aynı siparişin dönmesi.
- Boş/geçersiz ürün, negatif adet, 0 fiyat reddi.

Servis seviyesinde ayrıca:

- `expectedTotalKurus` eşleşmiyorsa sipariş oluşmaz, `price_changed` ve güncel quote döner.
- Ürün silinmişse `missing_items` döner; kısmi sipariş oluşmaz.
- Aynı `clientRequestId` ile başarılı sipariş tekrar gönderilirse ikinci sipariş oluşmaz.

Yerel test her zaman çalışır. Supabase testi `TEST_SUPABASE_URL` varsa çalışır, yoksa `skip`; test projesi şimdilik olmadığı için Supabase doğrulaması ayrı bir kabul adımıdır.

## 9. Sunucu / client ayrımı

### Mağaza

- `app/page.tsx` → **server component**. `getCatalog()` çağırır, `<Storefront catalog={...} />` render eder.
- `app/components/storefront/Storefront.tsx` → client. Arama, kategori modalı, slider, sepete ekleme.
- Katalog Zustand store'u kaldırılır. Sadece sepet Zustand'da kalır.
- `export const dynamic = 'force-dynamic'`; admin değişikliği sonrası `revalidatePath('/')`.

### Sepet

- `app/sepet/page.tsx` client kalır; `cartStore` localStorage.
- Sayfa açılışında `quoteCartAction(items)` çağrılır:
  - Sunucu güncel ürünleri ve fiyatları döner.
  - Silinmiş ürünler `missing` olarak döner.
  - Sepet satırları güncel fiyatla senkronize edilir.
- Sepet etiketleri: "Koli fiyatı", "Koli adedi", "Ara toplam".
- Fiyatlar `formatTRY(kurus)` ile gösterilir; ham `283.714 TL` kalmaz.

### Admin

- `app/admin/(protected)/page.tsx` server component: `getCatalog()` + `listOrders()`.
- `app/components/admin/AdminPanel.tsx` client: başlangıç verisini prop alır, server action sonuçlarıyla state'i günceller.
- Admin action'ları `app/admin/actions.ts` içinde `'use server'`; her biri `await requireAdmin()` ile başlar.
- Ürün satırı düzenlemeleri blur/Enter'da action çağırır.
- Hero slaytları yerel draft olarak düzenlenir; "Kaydet" ile `replaceHeroSlides` çağrılır.
- Yan vitrin ve yıldız ürünler sıralama değişikliklerinde action çağırır.
- Eski gizli "Ana Vitrin Ayarları" formu ve `globals.css`'teki kırılgan gizleme seçicileri kaldırılır.

## 10. Admin girişi ve panelin gizlenmesi

### Giriş

- Tek şifre. Kullanıcı adı yok.
- `ADMIN_PASSWORD_HASH` ortam değişkeni; `scrypt` ile üretilir.
- `npm run admin:hash -- "güçlü-şifre"` çıktısı `.env`'e konur.
- Giriş sayfası: `${ADMIN_PATH}/giris` (varsayılan `/yonetim/giris`).
- Doğrulama: `crypto.scrypt` + `timingSafeEqual`; hatalı girişte generic mesaj + ~300 ms gecikme.
- Rate limit: IP başına 5 deneme / 15 dakika (in-memory; tek instance için yeterli, serverless'ta instance başına).
- Başarılı girişte imzalı cookie:
  - İçerik: `{ v: 1, sub: 'admin', iat, exp }`
  - HMAC-SHA256, `AUTH_SECRET` (en az 32 karakter).
  - `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=12 saat`.
  - `Secure`: `ADMIN_COOKIE_SECURE` ile; HTTPS'de `true`, yerel HTTP'de `false`.
- Çıkış: cookie silinir.
- Şifre değişimi: yeni hash üret, env'i güncelle, uygulamayı yeniden başlat. Eski oturumlar `AUTH_SECRET` değişmedikçe geçerli kalır; istenirse secret da yenilenir.

### Gizleme katmanları

1. Ana sayfadaki "Yönetim Paneli" linki kaldırılır.
2. Varsayılan public yol `/yonetim`; `ADMIN_PATH` ile değiştirilebilir (örn. `/tedarikci-8f3a`).
3. `proxy.ts`:
   - `${ADMIN_PATH}` ve alt yolları dahili `/admin` rotasına rewrite eder.
   - Doğrudan `/admin` isteklerini, iç rewrite işareti yoksa **404** döner.
   - Oturum çerezi yoksa korumalı yolu `${ADMIN_PATH}/giris`'e yönlendirir.
   - Gelen `x-admin-rewrite` header'ını siler; sadece kendi rewrite'ında set eder.
4. Admin layout ve login sayfası `robots: { index: false, follow: false }`; proxy yanıtına `X-Robots-Tag: noindex, nofollow`.
5. `robots.txt`'te admin yolu **listelenmez** (listelemek yolu ifşa eder).
6. Asıl güvenlik: `requireAdmin()` her admin layout ve server action'da. Proxy tek başına güvenlik sayılmaz.

`ADMIN_PATH` kuralları: `/` ile başlar, sadece `[a-z0-9-]` segmentleri, trailing slash yok, `/`, `/sepet`, `/api`, `/admin` gibi rezerve yollarla çakışamaz. Geçersizse uygulama açılışta hata verir.

### Neden Supabase Auth değil?

- Tek admin hedefi için Supabase Auth ekstra kullanıcı tablosu, e-posta doğrulama ve iki modda farklı auth yolu demek.
- Tek şifre + imzalı cookie local ve Supabase modunda aynı çalışır.
- İleride çok kullanıcı istenirse auth katmanı ayrı bir adaptör olarak eklenebilir.

## 11. Sipariş akışı

### Sepet → teklif → sipariş

1. Kullanıcı sepette ürünleri görür. Sepet yalnızca `productId`, isim, gösterim fiyatı ve koli adedi tutar.
2. `quoteCartAction(items)`:
   - Ürünleri sunucudan okur.
   - Silinmiş ürünleri `missing` döner.
   - Güncel indirimli koli fiyatı ve toplamı hesaplar.
   - Sepet sayfası güncel toplamı gösterir.
3. Kullanıcı ad soyad, telefon ve opsiyonel not girer.
4. `createOrderAction({ customer, items, clientRequestId, expectedTotalKurus })`:
   - Tekrar fiyat hesaplar; istemci fiyatı kullanmaz.
   - `expectedTotalKurus`, müşterinin ekranda gördüğü toplamdır.
   - Önce `clientRequestId` kontrol edilir; aynı istek daha önce başarıyla yazıldıysa mevcut sipariş döner (ağ tekrar denemesi ikinci sipariş yaratmaz).
   - Toplam değişmişse veya bir ürün silinmişse **sipariş oluşturmaz**; `price_changed` / `missing_items` ve güncel quote döner.
   - Müşteri güncel toplamı görüp yeniden onaylamadan sipariş oluşmaz.
   - Siparişi ve kalemleri tek transaction'da yazar.
   - `orderNumber` üretir: `RC-YYMMDD-XXXX`.
   - WhatsApp URL'ini sunucuda üretir (`WHATSAPP_NUMBER`).
   - Sipariş özeti, sipariş numarası ve WhatsApp linki döner.
5. Başarılı siparişten **sonra** sepet temizlenir.
6. WhatsApp yeni sekmede açılır. Popup engellenirse başarı ekranında "WhatsApp'ı Aç" butonu kalır; sipariş zaten kayıtlıdır.

### WhatsApp mesajı

Sunucuda oluşturulur; örnek:

```
Merhaba, yeni bir toptan siparişiniz var.

Sipariş No: RC-260204-8F3A
Müşteri: Ayşe Yılmaz
Telefon: 905xxxxxxxxx

1. Filiz Burgu Makarna 500 gr
   Koli adedi: 2
   Koli fiyatı: 283,71 TL
   Ara toplam: 567,42 TL

Genel Toplam: 567,42 TL
Not: ...
```

- `WHATSAPP_NUMBER` yoksa sipariş yine oluşturulur; admin panelinde görünür, WhatsApp butonu gizlenir.
- Numara env'de tutulur; `NEXT_PUBLIC_` yapılmaz.

### Fiyat değişimi / silinmiş ürün davranışı

- `createOrderAction` önce güncel quote'u hesaplar.
- `expectedTotalKurus` farklıysa:
  - Sipariş **oluşturulmaz**.
  - Kullanıcıya "Fiyatlar güncellendi" ekranı gösterilir: eski toplam, yeni toplam, değişen satırlar.
  - "Yeni toplamı onaylıyorum" butonuyla aynı form tekrar gönderilir; bu kez `expectedTotalKurus` yeni toplamdır.
- Ürün silinmişse:
  - Sipariş **oluşturulmaz**.
  - Eksik ürünler listelenir; kullanıcı sepetten çıkarmadan devam edemez.
- Bu davranış, müşterinin görmediği bir toplamla sipariş vermesini engeller.

### Admin sipariş ekranı

- Sipariş listesi: sipariş no, tarih, müşteri, telefon, toplam, durum, kalem sayısı.
- Satıra tıklayınca detay:
  - Müşteri adı, telefon, not.
  - Tüm kalemler: ürün adı, koli adedi, koli fiyatı, ara toplam.
  - Genel toplam.
  - Durum seçici (`new`, `confirmed`, `shipped`, `cancelled`).
  - WhatsApp linki (varsa).
- V1'de son 100 sipariş; pagination sonra.

### Sipariş durumları

`new` → `confirmed` → `shipped`; ayrıca `cancelled`. Admin panelinden değiştirilir. V1'de geçiş kısıtı yok; tek admin kullanıyor.

## 12. Görsel yükleme

### Ortak kurallar

- Kabul: JPEG, PNG, WebP. SVG **kabul edilmez** (XSS riski).
- Maksimum 5 MB.
- Dosya içeriği magic bytes ile doğrulanır; sadece uzantıya güvenilmez.
- Rastgele dosya adı (`crypto.randomUUID()`); orijinal ad kullanılmaz.
- Yükleme sadece admin oturumuyla.
- Ürün görseli opsiyonel; yoksa "Görsel yok" placeholder'ı.
- Demo seed görselleri `public/demo/products/*.svg` altında statik ve güvenilir dosyalardır; yükleme kurallarına tabi değildir. Gerçek yüklemelerde SVG yasaktır.

### Yerel

- `DATA_DIR/uploads/<uuid>.<ext>`.
- URL: `/api/media/<uuid>.<ext>`.
- `app/api/media/[...path]/route.ts`: path traversal kontrolü, doğru `Content-Type`, `Cache-Control: public, max-age=31536000, immutable`.
- `data/` `.gitignore`'da; Docker'da volume.

### Supabase

- `SUPABASE_STORAGE_BUCKET` (varsayılan `product-images`), public read.
- Yükleme service-role ile; public URL DB'ye yazılır.
- Bucket public olduğu için ürün görselleri herkese açık; bu bilinçli bir tercih.

## 13. Ortam değişkenleri

`.env.example`:

```dotenv
# local | supabase
DATA_PROVIDER=local

# Yerel mod
DATA_DIR=./data

# Admin
ADMIN_PATH=/yonetim
AUTH_SECRET=replace-with-at-least-32-random-characters
ADMIN_PASSWORD_HASH=scrypt$...
ADMIN_COOKIE_SECURE=false

# WhatsApp (sadece rakam, ülke koduyla)
WHATSAPP_NUMBER=905xxxxxxxxx

# Supabase modu
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_STORAGE_BUCKET=product-images
```

Kurallar:

- `DATA_PROVIDER` yoksa `local` kabul edilir.
- `DATA_PROVIDER=supabase` ise `SUPABASE_URL` ve `SUPABASE_SERVICE_ROLE_KEY` zorunlu.
- `AUTH_SECRET` ve `ADMIN_PASSWORD_HASH` admin girişinde zorunlu; yoksa login "yapılandırma eksik" hatası verir.
- `ADMIN_COOKIE_SECURE`: HTTPS'de `true`; yerel HTTP'de `false`, yoksa giriş çalışmaz.
- Hiçbir gizli değer `NEXT_PUBLIC_` ile başlamaz.

## 14. Dosya yapısı (hedef)

```
app/
  page.tsx                         # server: katalog
  sepet/page.tsx                   # client: sepet + checkout
  admin/
    layout.tsx                     # noindex metadata
    login/page.tsx                 # şifre formu
    login/actions.ts               # login/logout
    (protected)/
      layout.tsx                   # requireAdmin
      page.tsx                     # server: catalog + orders
    actions.ts                     # admin server actions
  api/
    media/[...path]/route.ts       # yerel görsel servis
  components/
    storefront/...
    admin/...
  globals.css
  layout.tsx
  components/BrandLogo.tsx           # Toptancım
public/
  demo/products/*.svg               # demo ürün görselleri
lib/
  admin-path.ts
  admin-route.ts                    # proxy kararını test edilebilir saf fonksiyon
  auth/
    password.ts
    session.ts
    require-admin.ts
    rate-limit.ts
  data/
    types.ts
    defaults.ts
    index.ts
    local/
      db.ts
      migrations.ts
      repository.ts
    supabase/
      client.ts
      repository.ts
  money.ts
  validation.ts
proxy.ts
supabase/migrations/0001_init.sql
scripts/
  hash-admin-password.mjs
  seed-supabase.ts
tests/
  repository-contract.test.ts
  auth.test.ts
  money.test.ts
  admin-route.test.ts
Dockerfile
docker-compose.yml
.env.example
.github/workflows/ci.yml
```

## 15. Kurulum senaryoları

### A. Kendi bilgisayarı / kendi sunucusu

```bash
git clone <repo>
cd toptanci-b2b
npm ci
cp .env.example .env
# ADMIN_PASSWORD_HASH üret:
npm run admin:hash -- "güçlü-şifre"
# .env içine yaz; AUTH_SECRET üret:
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
npm run build
npm start
```

- İlk açılışta `data/app.db` ve `data/uploads` oluşur, demo katalog seed edilir.
- Mağaza: `Toptancım` markası ve demo görsellerle dolu gelir.
- Admin: `http://localhost:3000/yonetim` (veya `ADMIN_PATH`).
- Yedek: `data/` klasörünü kopyala.
- Docker:

```bash
docker compose up -d --build
```

`docker-compose.yml` `./data:/app/data` volume'u ve `.env` dosyasını kullanır.

### B. Supabase + Vercel

1. Supabase projesi oluştur.
2. `supabase/migrations/0001_init.sql` dosyasını SQL Editor'de çalıştır (veya `supabase db push`).
3. `product-images` bucket'ını oluştur (public read).
4. `npm run seed:supabase` ile demo katalogu yükle.
5. Vercel'de env:
   - `DATA_PROVIDER=supabase`
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SUPABASE_STORAGE_BUCKET`
   - `ADMIN_PATH`, `AUTH_SECRET`, `ADMIN_PASSWORD_HASH`, `ADMIN_COOKIE_SECURE=true`
   - `WHATSAPP_NUMBER`
6. Deploy.

- Service-role anahtarı yalnızca server-side; Vercel'de "Sensitive" olarak işaretlenir.
- Supabase RLS tüm tablolarda açık; anon erişim yok.
- Yedekleme Supabase'in kendi backup'larıyla.
- **Şu an test projesi yok.** Supabase adaptörü ve SQL yazılacak; contract testleri `TEST_SUPABASE_URL` olmadığı için `skip` olacak. Gerçek doğrulama, test projesi bağlanınca yapılacak. README'de bu adım ayrı bir kontrol listesi olarak durur.

### C. Docker + Supabase

- Aynı image, `DATA_PROVIDER=supabase` ile çalışır; yerel volume gerekmez.
- `DATA_DIR` sadece local modda anlamlı.

## 16. GitHub paketleme

- `README.md`: `Toptancım` markası, iki kurulum yolu, ekran görüntüleri, env tablosu, admin erişimi, yedekleme, güvenlik notları, SSS.
- `.env.example`: tüm değişkenler, açıklamalı.
- `LICENSE`: MIT (builder call; değiştirilebilir).
- `SECURITY.md`: güvenlik açığı bildirim adresi/akışı.
- `Dockerfile`, `.dockerignore`, `docker-compose.yml`.
- `.github/workflows/ci.yml`: `npm ci`, `lint`, `typecheck`, `test`, `build`.
- `package.json` script'leri:
  - `dev`, `build`, `start`, `lint`
  - `typecheck`: `tsc --noEmit`
  - `test`: `vitest run`
  - `admin:hash`: `node scripts/hash-admin-password.mjs`
  - `seed:supabase`: `tsx scripts/seed-supabase.ts`
- `engines: { "node": ">=22" }`.
- `.gitignore`: `/data`, `*.db`, `*.db-*`, `/coverage`, `.env*` (`.env.example` hariç).

## 17. Güvenlik

- **Yetki:** Her admin server action'ı `requireAdmin()`; layout de aynı kontrolü yapar. Proxy tek başına yetki sayılmaz.
- **CSRF:** `SameSite=Lax` + server action origin kontrolü; route handler'larda `Origin` doğrulaması.
- **XSS:** React escape eder; SVG yükleme yok; kullanıcı metinleri düz metin.
- **SQL injection:** Yerelde prepared statement; Supabase'de parametreli RPC/JS client.
- **Path traversal:** Medya route'unda `path.resolve` + `startsWith(uploadDir)` kontrolü.
- **Brute force:** Login rate limit + gecikme + generic hata.
- **Secret sızıntısı:** `server-only`; service-role asla client'a gitmez; `NEXT_PUBLIC_` yok.
- **Fiyat manipülasyonu:** Sipariş fiyatı sunucuda hesaplanır.
- **Başlıklar:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`.
- **Log:** Şifre, cookie, service-role, müşteri telefonu loglanmaz.
- **Rate limit notu:** In-memory rate limit serverless'ta instance başına çalışır. Yüksek trafikli Supabase/Vercel kurulumu için Upstash/Cloudflare önerilir; v1'de ek bağımlılık yok.

## 18. Test ve CI

- `vitest` ile:
  - `money.test.ts`: TL↔kuruş, indirim, yuvarlama.
  - `auth.test.ts`: scrypt doğrulama, cookie imza/expiry, sabit zamanlı karşılaştırma.
  - `validation.test.ts`: telefon, fiyat, adet, dosya türü.
  - `admin-route.test.ts`: `ADMIN_PATH` rewrite kararı, doğrudan `/admin` 404, oturum yokken login yönlendirmesi. Proxy'nin karar mantığı `lib/admin-route.ts` içinde saf fonksiyon olarak tutulur.
  - `repository-contract.test.ts`: local + (varsa) Supabase.
- CI:
  - Node 22.
  - `npm ci`
  - `npm run lint`
  - `npm run typecheck`
  - `npm test`
  - `npm run build` (`DATA_PROVIDER=local`, test env).
- Build sırasında veritabanına bağlanılmaz; sayfalar `force-dynamic`.
- Playwright v1'e dahil değil; admin yolu/login kritik kararı saf fonksiyon testiyle doğrulanır, tarayıcı doğrulaması manuel yapılır. İleride tek bir smoke test eklenebilir.
- Docker build ayrıca CI'da smoke test edilebilir (opsiyonel).

## 19. Uygulama fazları

1. **Marka + demo:** `Toptancım` adı, logo, metadata, demo ürün görselleri, seed verisi.
2. **Veri temeli:** tipler, default veri, yerel SQLite adapter, migration, seed, money/validation, contract testleri.
3. **Auth:** scrypt hash script, session cookie, login/logout, rate limit, `requireAdmin`, admin path + proxy.
4. **Mağaza:** server component + client storefront, katalog store'unun kaldırılması, sepet etiketleri/fiyat formatı, quote action.
5. **Admin:** server component + client panel, ürün CRUD, hero/side/star, görsel yükleme, eski hero formunun kaldırılması, sipariş ekranı.
6. **Sipariş:** checkout formu, fiyat değişimi onayı, `createOrderAction`, WhatsApp, admin sipariş listesi/durum.
7. **Supabase:** şema, RPC'ler, storage, seed script, contract testleri; test projesi bağlanınca gerçek doğrulama.
8. **Paketleme:** README, env, Docker, CI, lisans, güvenlik.
9. **Opsiyonel:** localStorage'dan tek seferlik içe aktarma; sağlayıcılar arası JSON export/import.

## 20. Builder'a bırakılan kararlar

Bunlar kullanıcı kararı gerektirmeyen, makul varsayımlarla çözülecek noktalar:

- Marka: `Toptancım`; logo `T`, başlık `TOPTANCIM`, alt yazı `TOPTAN`.
- Demo katalog: 8 ürün + 2 slayt + yerel SVG görseller; gerçek katalog admin panelinden.
- Lisans: MIT.
- Varsayılan admin yolu: `/yonetim`; `ADMIN_PATH` ile değiştirilebilir.
- Oturum süresi: 12 saat.
- Sipariş durumları: `new`, `confirmed`, `shipped`, `cancelled`.
- Checkout alanları: ad soyad, telefon, opsiyonel not.
- Fiyat değişiminde sipariş durur; güncel toplam yeniden onaylanır.
- Admin sipariş ekranı kalemleri, adetleri, müşteri bilgilerini ve durumu gösterir.
- Ürün görseli opsiyonel.
- Sepet `localStorage`'da kalır; sunucuda sepet saklanmaz.
- Sipariş listesi v1'de son 100 kayıt; pagination sonra.
- Görsel limiti 5 MB; JPEG/PNG/WebP.
- Yerel rate limit in-memory; dağıtık kurulum için not.
- Supabase bucket public read.
- Varsayılan para birimi TRY, dil Türkçe.
- Supabase gerçek doğrulaması test projesi bağlanınca; v1'de kod + SQL hazır.

## 21. Açık riskler ve önlemler

| Risk | Önlem |
|---|---|
| `better-sqlite3` native derleme sorunu | Node 22 + prebuilt; Docker'da `python3 make g++`; `serverExternalPackages` |
| Supabase RPC/RLS yanlış yapılandırma | Migration + contract testleri; service-role sadece sunucuda |
| Supabase test projesi yok | Kod + SQL hazır; contract testleri `skip`; gerçek doğrulama test projesi bağlanınca |
| Proxy rewrite'ın server action'ları bozması | Auth'u action içinde tut; `lib/admin-route.ts` saf fonksiyon testi + manuel tarayıcı kontrolü |
| Yerel HTTP'de `Secure` cookie | `ADMIN_COOKIE_SECURE=false` dokümantasyonu |
| Serverless'ta in-memory rate limit | Not + opsiyonel Upstash |
| İki adaptörün davranış farkı | Ortak contract testleri |
| Base64 localStorage verisinin taşınması | v1'de gerekli değil; demo katalog kullanılıyor |
| Eski tarayıcı sepetindeki eski fiyatlar | Quote action ile sunucu fiyatı; checkout'ta yeniden hesaplama |

## 22. Kabul kriterleri

**Local (v1'de tam doğrulanacak):**

- [ ] Temiz klonda `npm ci && npm run build && npm start` ile local mod çalışır.
- [ ] İlk açılışta `data/app.db` oluşur ve demo katalog gelir.
- [ ] Mağaza `Toptancım` markası ve demo görsellerle dolu görünür.
- [ ] Admin `/yonetim` üzerinden tek şifreyle girer; yanlış şifre reddedilir.
- [ ] Admin linki mağazada yok; `/admin` doğrudan istekte 404 döner; admin sayfaları `noindex`.
- [ ] Ürün ekleme/güncelleme/silme, görsel yükleme ve sayfa yenileme sonrası kalıcılık çalışır.
- [ ] Hero, yan vitrin ve yıldız ürün sıralamaları sunucuda kalıcı.
- [ ] Sepet fiyatları `₺283,71` gibi formatlı; "koli" dili tutarlı.
- [ ] Sipariş sunucuda oluşur; toplam sunucuda hesaplanır; admin panelinde kalemleriyle görünür.
- [ ] Fiyat değişmişse sipariş durur; güncel toplam gösterilir ve yeniden onay istenir.
- [ ] WhatsApp linki sipariş numarası ve doğru toplamla açılır; popup engellenirse sipariş kaybolmaz.
- [ ] `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` geçer.
- [ ] README'deki local adımları baştan sona izlenebilir.
- [ ] Docker'da `./data` volume'u ile veri kalıcı.

**Supabase (kod + SQL hazır; gerçek doğrulama test projesi bağlanınca):**

- [ ] `DATA_PROVIDER=supabase` ile aynı akışlar Supabase üzerinde çalışır.
- [ ] Supabase anon anahtarıyla tablolara yazma/okuma RLS tarafından reddedilir.
- [ ] Storage'a yükleme ve public URL çalışır.
- [ ] `create_order` RPC'si tek transaction'da sipariş + kalemleri yazar.
- [ ] README'deki Supabase adımları baştan sona izlenebilir.
