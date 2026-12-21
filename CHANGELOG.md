# Changelog

## [Unreleased] - `feature/security-quality-improvements`

### Bağımlılık Güvenliği ve Şeffaflık (Phase 10)
- `next` ve `eslint-config-next` `16.2.10` sürümünden `16.5.3` sürümüne (non-major) güncellendi; `npm audit fix` ile geçişli bağımlılıklar yamalandı (`npm audit --omit=dev`: 7 açık → 0 açık; `npm audit`: 19 açık → 0 açık).
- `README.md` dosyasına **Geliştirme Süreci ve Yapay Zekâ Kullanımı** bölümü eklendi.

### Güvenlik
- Sabit varsayılan `ADMIN_SESSION_SECRET` (`rifat-center-local-demo-secret`) kaldırıldı; en az 32 karakterli, placeholder olmayan ortam değişkeni zorunlu hale getirildi.
- `createSessionToken` ve `verifySessionToken` içine `iat`/`exp` (8 saat TTL) eklendi.
- Üretim modunda (`NODE_ENV=production`) varsayılan demo kimlik bilgilerine (`admin123`, `musteri123`) geri dönüş engellendi; `scrypt` parola hash desteği eklendi.
- `POST/DELETE /api/auth`, `PUT /api/catalog`, `POST /api/upload` uçlarına `Origin`/`Referer` kontrolü, `401/403/429` yanıtları ve giriş rate limiting eklendi.
- Çerezlere üretimde `Secure` bayrağı ve çıkışta tutarlı temizleme eklendi.
- `POST /api/upload` için magic-byte dosya imzası doğrulaması, UUID dosya adı, boş/büyük dosya reddi ve `/uploads/*` için `X-Content-Type-Options: nosniff` başlıkları eklendi.

### Veri Bütünlüğü ve İş Mantığı
- `app/lib/catalogDb.ts`: Okuma/JSON hatalarında mevcut `data/catalog.json` üzerine yazma engellendi; `.bak` yedekleme, geçici dosya + `rename` ile atomik kayıt ve süreç içi yazma kilidi eklendi.
- `app/lib/catalogValidation.ts`: Tüm katalog alanları için çalışma zamanı şema doğrulaması eklendi.
- `app/lib/pricing.ts` & `app/store/cartStore.ts`: Kuruş bazlı tam sayı fiyat/indirim hesaplamaları, miktar sınırları ve WhatsApp sipariş mesajında katalogdan fiyat doğrulaması eklendi.

### Kod Kalitesi, Testler ve Dokümantasyon
- `app/page.tsx` ve `app/admin/page.tsx` içindeki `react-hooks/set-state-in-effect` ESLint hataları giderildi.
- `tests/security.test.ts` ve `tests/business.test.ts` (12 otomatik test) ile `.github/workflows/ci.yml` eklendi.
- `SECURITY.md`, `.env.example`, `README.md`, `docs/BASELINE.md` ve `docs/FINAL_QA_REPORT.md` oluşturuldu/güncellendi.
