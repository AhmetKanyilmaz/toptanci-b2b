# Güvenlik Politikası (SECURITY.md)

## 1. Giderilen Oturum İmzalama Anahtarı Açığı

Önceki sürümlerde `app/lib/adminAuth.ts` içinde sabit bir varsayılan oturum imzalama anahtarı (`'rifat-center-local-demo-secret'`) bulunuyordu. Bu durum, `ADMIN_SESSION_SECRET` ortam değişkeni tanımlanmadığında herkesin geçerli yönetici oturumu üretebilmesine yol açmaktaydı.

**Uygulanan düzeltme:**
- Sabit varsayılan imzalama anahtarı kaynak koddan tamamen kaldırıldı.
- `ADMIN_SESSION_SECRET` ortam değişkeni zorunlu hale getirildi; boş, 32 karakterden kısa, düşük entropili veya bilinen placeholder değerler reddedilir.
- Eksik/geçersiz anahtar durumunda sunucu kimlik doğrulaması güvenli şekilde başarısız olur (`500` genel hata mesajı, gizli değer sızdırmadan).
- Token'lara `iat` ve `exp` zaman damgaları eklendi (8 saat TTL) ve `timingSafeEqual` ile imza doğrulaması korundu.

## 2. Secret Rotasyonu ve Eski Oturumların Geçersiz Kılınması

Eski sabit anahtar Git geçmişinde yer alabildiği için, daha önce gerçek bir sunucu ortamında kullanıldıysa:
1. Derhal yeni bir kriptografik olarak rastgele `ADMIN_SESSION_SECRET` üretin (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).
2. Yeni anahtarı üretim ortam değişkenlerine tanımlayıp uygulamayı yeniden başlatın. Anahtar değişimi, eski anahtarla imzalanmış tüm aktif oturumları otomatik olarak geçersiz kılar.
3. Üretim parolalarını da yeni `scrypt` hash'leri ile güncelleyin (`ADMIN_PASSWORD_HASH`).

## 3. Demo ve Gerçek Sunucu Modu Ayrımı

- **Statik GitHub Pages Demo Modu (`NEXT_PUBLIC_STATIC_DEMO=true`):** Yalnızca tarayıcı `localStorage` üzerinde çalışır. Demo kullanıcı bilgileri (`admin` / `admin123`, `musteri` / `musteri123`) sadece gösterim amaçlıdır ve gerçek sunucu API'lerinde (`/api/catalog`, `/api/upload`, `/api/auth`) **hiçbir yetki sağlamaz**.
- **Gerçek Sunucu Modu (`NODE_ENV=production`):** Varsayılan demo parolalarına geri dönüş tamamen engellenmiştir (`ENABLE_DEMO_AUTH` üretimde yok sayılır). Yalnızca ortam değişkenleriyle tanımlanan hesaplar ve `scrypt` hash veya açıkça yapılandırılmış parolalar kabul edilir.

## 4. Üretim Ortamı Gereksinimleri

- **HTTPS Zorunluluğu:** Üretimde (`NODE_ENV=production`) oturum çerezi `HttpOnly`, `SameSite=Lax` ve `Secure` bayraklarıyla gönderilir; bu nedenle üretim dağıtımı HTTPS arkasında çalışmalıdır.
- **CSRF / Origin Kontrolü:** Durum değiştiren API uçları (`POST/DELETE /api/auth`, `PUT /api/catalog`, `POST /api/upload`) `Origin` / `Referer` başlıklarını doğrular.
- **Yüklenen Dosyalar:** `POST /api/upload` yalnızca JPG, PNG, WebP ve GIF dosyalarını magic-byte imzası doğrulamasıyla kabul eder; `/uploads/*` yanıtlarında `X-Content-Type-Options: nosniff` ve kısıtlayıcı `Content-Security-Policy` uygulanır.

## 5. Bilinen Mimari Sınırlamalar

- **JSON Tabanlı Katalog Depolama (`data/catalog.json`):** Atomik geçici dosya + `rename` ve süreç içi yazma kilidi tek Node.js instance'ı için veri tutarlılığı sağlar; çoklu sunucu instance'larında paylaşılan bir veritabanı (örn. PostgreSQL) gereklidir.
- **Bellek İçi Rate Limiting:** Giriş denemesi sınırlaması (`15 dakikada 10 deneme`) tek sunucu belleğinde tutulur; yatay ölçekli ortamlarda Redis gibi merkezi bir store gerektirir.
- **Oturum İptali:** HMAC imzalı stateless çerezler 8 saatlik `exp` süresine sahiptir; sunucu tarafında bireysel token kara listesi tutulmadığından acil toplu iptal için `ADMIN_SESSION_SECRET` rotasyonu gerekir.

## 6. Bağımlılık Güvenliği

- `next` ve `eslint-config-next` `16.5.3` sürümüne güncellenmiş, geçişli bağımlılıklar `npm audit fix` ile yamalanmıştır (`npm audit --omit=dev` ve `npm audit`: `0` güvenlik açığı).

## 7. Güvenlik Açığı Bildirimi

Bir güvenlik açığı tespit ederseniz, herkese açık issue açmak yerine doğrudan depo sahibi ile iletişime geçerek yeniden üretim adımlarını ve etki analizini paylaşın.
