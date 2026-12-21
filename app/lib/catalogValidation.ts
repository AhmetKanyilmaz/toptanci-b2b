import {
  CATEGORIES,
  CatalogData,
  Category,
  defaultHero,
  defaultSettings,
  HeroSettings,
  HeroSlide,
  Product,
  SideBanner,
  StoreSettings,
} from './catalogTypes';

const MAX_PRODUCTS = 1000;
const MAX_SLIDES = 30;
const MAX_SIDE_BANNERS = 30;
const MAX_FEATURED_IDS = 100;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSafeImageUrl(url: string): boolean {
  if (!url) return true;
  if (url.length > 2048) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) return true;
  return false;
}

function readBoundedString(
  value: unknown,
  fieldName: string,
  maxLength: number,
  required = false
): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof value !== 'string') {
    return required
      ? { ok: false, error: `${fieldName} metin olmalıdır.` }
      : { ok: true, value: '' };
  }
  const trimmed = value.trim();
  if (required && !trimmed) {
    return { ok: false, error: `${fieldName} boş bırakılamaz.` };
  }
  if (trimmed.length > maxLength) {
    return { ok: false, error: `${fieldName} en fazla ${maxLength} karakter olabilir.` };
  }
  return { ok: true, value: trimmed };
}

function validateProduct(raw: unknown, index: number): { ok: true; value: Product } | { ok: false; error: string } {
  if (!isRecord(raw)) {
    return { ok: false, error: `Ürün #${index + 1} geçerli bir nesne değil.` };
  }

  const idRes = readBoundedString(raw.id, `Ürün #${index + 1} kimliği`, 100, true);
  if (!idRes.ok) return idRes;

  const nameRes = readBoundedString(raw.name, `Ürün #${index + 1} adı`, 200, true);
  if (!nameRes.ok) return nameRes;

  if (typeof raw.category !== 'string' || !(raw.category in CATEGORIES)) {
    return { ok: false, error: `Ürün "${nameRes.value}" için geçersiz kategori.` };
  }
  const category = raw.category as Category;

  const subRes = readBoundedString(raw.subCategory, `Ürün "${nameRes.value}" alt kategorisi`, 100, true);
  if (!subRes.ok) return subRes;

  if (typeof raw.price !== 'number' || !Number.isFinite(raw.price) || raw.price <= 0 || raw.price > 10_000_000) {
    return { ok: false, error: `Ürün "${nameRes.value}" fiyatı 0'dan büyük geçerli bir sayı olmalıdır.` };
  }

  if (
    typeof raw.boxCount !== 'number' ||
    !Number.isInteger(raw.boxCount) ||
    raw.boxCount < 1 ||
    raw.boxCount > 100_000
  ) {
    return { ok: false, error: `Ürün "${nameRes.value}" koli içi adedi en az 1 tam sayı olmalıdır.` };
  }

  const discount = raw.discount ?? 0;
  if (typeof discount !== 'number' || !Number.isFinite(discount) || discount < 0 || discount > 99) {
    return { ok: false, error: `Ürün "${nameRes.value}" indirim oranı 0 ile 99 arasında olmalıdır.` };
  }

  const imageUrlRes = readBoundedString(raw.imageUrl, `Ürün "${nameRes.value}" görseli`, 2048, false);
  if (!imageUrlRes.ok) return imageUrlRes;
  if (!isSafeImageUrl(imageUrlRes.value)) {
    return { ok: false, error: `Ürün "${nameRes.value}" görsel bağlantısı güvenli değil.` };
  }

  const iconRes = readBoundedString(raw.icon, `Ürün "${nameRes.value}" ikonu`, 32, false);
  if (!iconRes.ok) return iconRes;

  return {
    ok: true,
    value: {
      id: idRes.value,
      name: nameRes.value,
      price: raw.price,
      category,
      subCategory: subRes.value,
      boxCount: raw.boxCount,
      icon: iconRes.value,
      imageUrl: imageUrlRes.value,
      discount,
      campaign: Boolean(raw.campaign),
    },
  };
}

function validateHeroSettings(raw: unknown): { ok: true; value: HeroSettings } | { ok: false; error: string } {
  if (!isRecord(raw)) {
    return { ok: true, value: { ...defaultHero } };
  }

  const badge = readBoundedString(raw.badge ?? defaultHero.badge, 'Vitrin rozeti', 80);
  const title = readBoundedString(raw.title ?? defaultHero.title, 'Vitrin başlığı', 150);
  const highlightedText = readBoundedString(raw.highlightedText ?? defaultHero.highlightedText, 'Vitrin vurgusu', 150);
  const description = readBoundedString(raw.description ?? defaultHero.description, 'Vitrin açıklaması', 500);
  const buttonText = readBoundedString(raw.buttonText ?? defaultHero.buttonText, 'Vitrin butonu', 80);
  const featuredProductId = readBoundedString(raw.featuredProductId ?? '', 'Öne çıkan ürün', 100);

  for (const res of [badge, title, highlightedText, description, buttonText, featuredProductId]) {
    if (!res.ok) return res;
  }

  return {
    ok: true,
    value: {
      badge: badge.ok ? badge.value : defaultHero.badge,
      title: title.ok ? title.value : defaultHero.title,
      highlightedText: highlightedText.ok ? highlightedText.value : defaultHero.highlightedText,
      description: description.ok ? description.value : defaultHero.description,
      buttonText: buttonText.ok ? buttonText.value : defaultHero.buttonText,
      featuredProductId: featuredProductId.ok ? featuredProductId.value : '',
    },
  };
}

function validateHeroSlide(raw: unknown, index: number): { ok: true; value: HeroSlide } | { ok: false; error: string } {
  if (!isRecord(raw)) {
    return { ok: false, error: `Slider #${index + 1} geçerli bir nesne değil.` };
  }

  const idRes = readBoundedString(raw.id, `Slider #${index + 1} kimliği`, 100, true);
  if (!idRes.ok) return idRes;

  const baseHeroRes = validateHeroSettings(raw);
  if (!baseHeroRes.ok) return baseHeroRes;

  const bannerImageRes = readBoundedString(raw.bannerImage, `Slider #${index + 1} görseli`, 2048, false);
  if (!bannerImageRes.ok) return bannerImageRes;
  if (!isSafeImageUrl(bannerImageRes.value)) {
    return { ok: false, error: `Slider #${index + 1} görsel bağlantısı güvenli değil.` };
  }

  const posX = typeof raw.bannerPositionX === 'number' && Number.isFinite(raw.bannerPositionX)
    ? Math.min(100, Math.max(0, raw.bannerPositionX))
    : 50;
  const posY = typeof raw.bannerPositionY === 'number' && Number.isFinite(raw.bannerPositionY)
    ? Math.min(100, Math.max(0, raw.bannerPositionY))
    : 50;
  const zoom = typeof raw.bannerZoom === 'number' && Number.isFinite(raw.bannerZoom)
    ? Math.min(4, Math.max(0.5, raw.bannerZoom))
    : 1;

  return {
    ok: true,
    value: {
      ...baseHeroRes.value,
      id: idRes.value,
      imageOnly: Boolean(raw.imageOnly),
      bannerImage: bannerImageRes.value,
      bannerPositionX: posX,
      bannerPositionY: posY,
      bannerZoom: zoom,
    },
  };
}

function validateSideBanner(raw: unknown, index: number): { ok: true; value: SideBanner } | { ok: false; error: string } {
  if (!isRecord(raw)) {
    return { ok: false, error: `Yan afiş #${index + 1} geçerli bir nesne değil.` };
  }
  const idRes = readBoundedString(raw.id, `Yan afiş #${index + 1} kimliği`, 100, true);
  if (!idRes.ok) return idRes;

  const imageUrlRes = readBoundedString(raw.imageUrl, `Yan afiş #${index + 1} görseli`, 2048, true);
  if (!imageUrlRes.ok) return imageUrlRes;
  if (!isSafeImageUrl(imageUrlRes.value)) {
    return { ok: false, error: `Yan afiş #${index + 1} görsel bağlantısı güvenli değil.` };
  }

  return {
    ok: true,
    value: {
      id: idRes.value,
      imageUrl: imageUrlRes.value,
    },
  };
}

function validateSettings(raw: unknown): { ok: true; value: StoreSettings } | { ok: false; error: string } {
  if (!isRecord(raw)) {
    return { ok: true, value: { ...defaultSettings } };
  }
  const storeNameRes = readBoundedString(raw.storeName ?? defaultSettings.storeName, 'Mağaza adı', 100, true);
  if (!storeNameRes.ok) return storeNameRes;

  const whatsappRes = readBoundedString(raw.whatsappNumber ?? defaultSettings.whatsappNumber, 'WhatsApp numarası', 25, true);
  if (!whatsappRes.ok) return whatsappRes;

  return {
    ok: true,
    value: {
      storeName: storeNameRes.value,
      whatsappNumber: whatsappRes.value,
    },
  };
}

function validateIdList(raw: unknown, label: string): { ok: true; value: string[] } | { ok: false; error: string } {
  if (raw === undefined) return { ok: true, value: [] };
  if (!Array.isArray(raw)) {
    return { ok: false, error: `${label} bir dizi olmalıdır.` };
  }
  if (raw.length > MAX_FEATURED_IDS) {
    return { ok: false, error: `${label} en fazla ${MAX_FEATURED_IDS} öğe içerebilir.` };
  }
  const result: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string' || !item.trim() || item.length > 100) {
      return { ok: false, error: `${label} geçersiz ürün kimliği içeriyor.` };
    }
    result.push(item.trim());
  }
  return { ok: true, value: result };
}

export function validateCatalogData(
  raw: unknown
): { ok: true; data: CatalogData } | { ok: false; error: string } {
  if (!isRecord(raw)) {
    return { ok: false, error: 'Katalog verisi geçerli bir JSON nesnesi olmalıdır.' };
  }

  if (!Array.isArray(raw.products)) {
    return { ok: false, error: 'Ürün listesi eksik veya geçersiz.' };
  }
  if (raw.products.length > MAX_PRODUCTS) {
    return { ok: false, error: `En fazla ${MAX_PRODUCTS} ürün eklenebilir.` };
  }

  const products: Product[] = [];
  const seenIds = new Set<string>();
  for (let i = 0; i < raw.products.length; i += 1) {
    const res = validateProduct(raw.products[i], i);
    if (!res.ok) return res;
    if (seenIds.has(res.value.id)) {
      return { ok: false, error: `Tekrarlanan ürün kimliği: ${res.value.id}` };
    }
    seenIds.add(res.value.id);
    products.push(res.value);
  }

  if (!Array.isArray(raw.heroSlides) || raw.heroSlides.length === 0) {
    return { ok: false, error: 'En az bir ana vitrin slider öğesi gereklidir.' };
  }
  if (raw.heroSlides.length > MAX_SLIDES) {
    return { ok: false, error: `En fazla ${MAX_SLIDES} slider eklenebilir.` };
  }

  const heroSlides: HeroSlide[] = [];
  for (let i = 0; i < raw.heroSlides.length; i += 1) {
    const res = validateHeroSlide(raw.heroSlides[i], i);
    if (!res.ok) return res;
    heroSlides.push(res.value);
  }

  const heroRes = validateHeroSettings(raw.hero);
  if (!heroRes.ok) return heroRes;

  const sideProductIdsRes = validateIdList(raw.sideProductIds, 'Yan ürün vitrini');
  if (!sideProductIdsRes.ok) return sideProductIdsRes;

  const starProductIdsRes = validateIdList(raw.starProductIds, 'Yıldız ürünler');
  if (!starProductIdsRes.ok) return starProductIdsRes;

  const rawSideBanners = raw.sideBanners ?? [];
  if (!Array.isArray(rawSideBanners)) {
    return { ok: false, error: 'Yan afişler bir dizi olmalıdır.' };
  }
  if (rawSideBanners.length > MAX_SIDE_BANNERS) {
    return { ok: false, error: `En fazla ${MAX_SIDE_BANNERS} yan afiş eklenebilir.` };
  }
  const sideBanners: SideBanner[] = [];
  for (let i = 0; i < rawSideBanners.length; i += 1) {
    const res = validateSideBanner(rawSideBanners[i], i);
    if (!res.ok) return res;
    sideBanners.push(res.value);
  }

  const settingsRes = validateSettings(raw.settings);
  if (!settingsRes.ok) return settingsRes;

  return {
    ok: true,
    data: {
      products,
      hero: heroRes.value,
      heroSlides,
      sideProductIds: sideProductIdsRes.value,
      sideBanners,
      starProductIds: starProductIdsRes.value,
      settings: settingsRes.value,
    },
  };
}
