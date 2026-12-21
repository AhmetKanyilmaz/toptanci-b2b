'use client';

import { FormEvent, PointerEvent, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import BrandLogo from '../components/BrandLogo';
import {
  getDemoSession,
  IS_STATIC_DEMO,
  loginDemoSession,
  logoutDemoSession,
  readFileAsDataUrl,
  withBasePath,
} from '../lib/demoClient';
import {
  CATEGORIES,
  Category,
  discountedPrice,
  HeroSettings,
  HeroSlide,
  money,
  Product,
  useCatalogStore,
} from '../store/catalogStore';

const emptyProduct: Omit<Product, 'id'> = {
  name: '',
  price: 0,
  category: 'Gıda',
  subCategory: CATEGORIES.Gıda[0],
  boxCount: 1,
  imageUrl: '',
  icon: '',
  discount: 0,
  campaign: false,
};

async function uploadImageFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Lütfen bir görsel dosyası seçin');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Görsel en fazla 5 MB olabilir');
  }
  if (IS_STATIC_DEMO) {
    return readFileAsDataUrl(file);
  }
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch('/api/upload', { method: 'POST', body: formData });
  const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !data.url) {
    throw new Error(data.error || 'Görsel yüklenemedi');
  }
  return data.url;
}

function ProductImage({ product, size = 'small' }: { product: Product; size?: 'small' | 'large' }) {
  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-50 text-center text-[10px] text-slate-400 ${
        size === 'large' ? 'h-32 w-32' : 'h-16 w-16'
      }`}
    >
      {product.imageUrl ? (
        <Image src={withBasePath(product.imageUrl)} alt={product.name} fill unoptimized className="object-contain p-1" />
      ) : (
        'Görsel yok'
      )}
    </div>
  );
}

function NumberEditor({
  label,
  value,
  min,
  max,
  step = '1',
  onSave,
}: {
  label: string;
  value: number;
  min: number;
  max?: number;
  step?: string;
  onSave: (value: number) => void;
}) {
  const [draftText, setDraftText] = useState<string | null>(null);
  const text = draftText ?? String(value);

  const commit = () => {
    if (draftText === null) return;
    if (draftText.trim() === '') {
      setDraftText(null);
      return;
    }
    const parsed = Number(draftText);
    if (!Number.isFinite(parsed)) {
      setDraftText(null);
      return;
    }
    const next = Math.min(max ?? Number.MAX_SAFE_INTEGER, Math.max(min, parsed));
    setDraftText(null);
    onSave(next);
  };

  return (
    <label className="text-[10px] font-black text-slate-500">
      {label}
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={text}
        onChange={(e) => setDraftText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        className="mt-1 w-full rounded-lg border px-3 py-2 text-sm text-slate-900 outline-none focus:border-amber-400"
      />
    </label>
  );
}

function ProductRow({ product, onDelete }: { product: Product; onDelete: () => void }) {
  const updateProduct = useCatalogStore((state) => state.updateProduct);
  const finalPrice = discountedPrice(product);
  return (
    <article className="rounded-2xl border bg-white p-4 shadow-sm">
      <div className="grid items-center gap-4 lg:grid-cols-[70px_1fr_130px_110px_100px_130px_70px]">
        <ProductImage product={product} />
        <div>
          <b className="block text-sm">{product.name}</b>
          <span className="text-[10px] font-bold uppercase text-slate-400">
            {product.category} · {product.subCategory}
          </span>
          <div className="mt-2 flex flex-wrap gap-2 text-[10px] font-bold">
            <span className="rounded bg-emerald-50 px-2 py-1 text-emerald-700">
              Birim: {money.format(finalPrice / product.boxCount)}
            </span>
            <span className="rounded bg-slate-100 px-2 py-1">Koli: {money.format(finalPrice)}</span>
            {product.discount > 0 && (
              <span className="rounded bg-red-50 px-2 py-1 text-red-600">%{product.discount} indirim</span>
            )}
          </div>
        </div>
        <NumberEditor
          label="KOLİ FİYATI"
          value={product.price}
          min={0.01}
          step="0.01"
          onSave={(price) => updateProduct(product.id, { price })}
        />
        <NumberEditor
          label="KOLİ İÇİ ADET"
          value={product.boxCount}
          min={1}
          onSave={(boxCount) => updateProduct(product.id, { boxCount })}
        />
        <NumberEditor
          label="İNDİRİM %"
          value={product.discount}
          min={0}
          max={99}
          onSave={(discount) => updateProduct(product.id, { discount })}
        />
        <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-slate-50 p-3 text-xs font-bold">
          <input
            type="checkbox"
            checked={product.campaign}
            onChange={(e) => updateProduct(product.id, { campaign: e.target.checked })}
            className="h-4 w-4 accent-amber-500"
          />{' '}
          Kampanyada
        </label>
        <button onClick={onDelete} className="rounded-xl bg-red-50 px-3 py-3 text-xs font-black text-red-600 hover:bg-red-100">
          Sil
        </button>
      </div>
    </article>
  );
}

function BannerCropEditor({
  slide,
  onChange,
}: {
  slide: HeroSlide;
  onChange: (updates: Partial<Omit<HeroSlide, 'id'>>) => void;
}) {
  if (!slide.bannerImage) return null;
  const setFromPointer = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.round(Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100)));
    const y = Math.round(Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100)));
    onChange({ bannerPositionX: x, bannerPositionY: y });
  };
  const x = slide.bannerPositionX ?? 50;
  const y = slide.bannerPositionY ?? 50;
  const zoom = slide.bannerZoom ?? 1;

  return (
    <div className="mb-5 rounded-2xl border bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <b className="text-sm">Afişi fareyle konumlandır ve yakınlaştır</b>
          <p className="mt-1 text-[11px] text-slate-500">
            Odak noktasını sürükleyin, ardından yakınlaştırma çubuğuyla kadrajı ayarlayın.
          </p>
        </div>
        <button
          onClick={() => onChange({ bannerPositionX: 50, bannerPositionY: 50, bannerZoom: 1 })}
          className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold"
        >
          Konumu ve Zoom&apos;u Sıfırla
        </button>
      </div>
      <div
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setFromPointer(e);
        }}
        onPointerMove={(e) => {
          if (e.buttons === 1) setFromPointer(e);
        }}
        className="relative mt-4 aspect-[7/3] touch-none cursor-crosshair overflow-hidden rounded-xl bg-[#17213a]"
      >
        <Image
          src={withBasePath(slide.bannerImage)}
          alt="Sürüklenebilir afiş önizleme"
          fill
          unoptimized
          className="pointer-events-none select-none object-cover"
          style={{
            objectPosition: `${x}% ${y}%`,
            transform: `scale(${zoom})`,
            transformOrigin: `${x}% ${y}%`,
          }}
        />
        <span
          className="pointer-events-none absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-orange-500/80 shadow-lg"
          style={{ left: `${x}%`, top: `${y}%` }}
        />
      </div>
      <div className="mt-3 grid gap-4 sm:grid-cols-3">
        <label className="text-[10px] font-bold text-slate-500">
          YATAY KONUM %{x}
          <input
            type="range"
            min="0"
            max="100"
            value={x}
            onChange={(e) => onChange({ bannerPositionX: Number(e.target.value) })}
            className="block w-full accent-orange-500"
          />
        </label>
        <label className="text-[10px] font-bold text-slate-500">
          DİKEY KONUM %{y}
          <input
            type="range"
            min="0"
            max="100"
            value={y}
            onChange={(e) => onChange({ bannerPositionY: Number(e.target.value) })}
            className="block w-full accent-orange-500"
          />
        </label>
        <label className="text-[10px] font-bold text-slate-500">
          YAKINLAŞTIRMA %{Math.round(zoom * 100)}
          <input
            type="range"
            min="1"
            max="2.5"
            step="0.05"
            value={zoom}
            onChange={(e) => onChange({ bannerZoom: Number(e.target.value) })}
            className="block w-full accent-orange-500"
          />
        </label>
      </div>
    </div>
  );
}

function SideShowcaseManager({ products, notify }: { products: Product[]; notify: (message: string) => void }) {
  const ids = useCatalogStore((state) => state.sideProductIds);
  const add = useCatalogStore((state) => state.addSideProduct);
  const remove = useCatalogStore((state) => state.removeSideProduct);
  const move = useCatalogStore((state) => state.moveSideProduct);
  const [selectedId, setSelectedId] = useState('');
  const available = products.filter((product) => !ids.includes(product.id));

  return (
    <div className="mb-6 rounded-3xl border bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-black">Sağ Ürün Vitrini</h2>
          <p className="text-[11px] text-slate-500">Seçilen ürünler ana sayfanın sağında görseli ve fiyatıyla sırayla geçer.</p>
        </div>
        <div className="flex gap-2">
          <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} className="input min-w-56">
            <option value="">Ürün seçin...</option>
            {available.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name}
              </option>
            ))}
          </select>
          <button
            onClick={() => {
              if (!selectedId) return;
              add(selectedId);
              setSelectedId('');
              notify('Ürün yan vitrine eklendi');
            }}
            className="shrink-0 rounded-xl bg-[#f5b800] px-4 text-xs font-black"
          >
            + Ekle
          </button>
        </div>
      </div>
      <div className="mt-4 space-y-2">
        {ids.map((id, index) => {
          const product = products.find((item) => item.id === id);
          if (!product) return null;
          return (
            <div key={id} className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
              <ProductImage product={product} />
              <div className="min-w-0 flex-1">
                <b className="line-clamp-1 text-xs">{product.name}</b>
                <span className="text-[10px] text-orange-600">{money.format(discountedPrice(product))}</span>
              </div>
              <button disabled={index === 0} onClick={() => move(id, -1)} className="rounded-lg border bg-white px-3 py-2 text-xs disabled:opacity-30">
                ↑
              </button>
              <button disabled={index === ids.length - 1} onClick={() => move(id, 1)} className="rounded-lg border bg-white px-3 py-2 text-xs disabled:opacity-30">
                ↓
              </button>
              <button onClick={() => remove(id)} className="rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-600">
                Çıkar
              </button>
            </div>
          );
        })}
        {!ids.length && <p className="rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-500">Yan vitrinde ürün yok.</p>}
      </div>
    </div>
  );
}

function SideBannerManager({ notify }: { notify: (message: string) => void }) {
  const banners = useCatalogStore((state) => state.sideBanners);
  const add = useCatalogStore((state) => state.addSideBanner);
  const remove = useCatalogStore((state) => state.removeSideBanner);
  const move = useCatalogStore((state) => state.moveSideBanner);
  const [url, setUrl] = useState('');

  const addFiles = async (files?: FileList | null) => {
    if (!files?.length) return;
    try {
      for (const file of Array.from(files)) {
        const uploadedUrl = await uploadImageFile(file);
        add(uploadedUrl);
      }
      notify('Yan afişler yüklendi');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Yükleme başarısız');
    }
  };

  return (
    <div className="mb-6 rounded-3xl border bg-white p-5 shadow-sm">
      <div>
        <h2 className="text-lg font-black">Sağ Görsel/Afiş Slider</h2>
        <p className="text-[11px] text-slate-500">Birden fazla görsel ekleyebilirsiniz; ana sayfada sırayla otomatik geçer.</p>
      </div>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} className="input" placeholder="Görsel URL'si" />
        <button
          onClick={() => {
            if (!url) return;
            add(url);
            setUrl('');
            notify('Yan afiş eklendi');
          }}
          className="shrink-0 rounded-xl bg-[#f5b800] px-4 text-xs font-black"
        >
          URL Ekle
        </button>
        <label className="shrink-0 cursor-pointer rounded-xl bg-[#17213a] px-5 py-3 text-center text-xs font-black text-white">
          Bilgisayardan Seç
          <input type="file" multiple accept="image/png,image/jpeg,image/webp" onChange={(e) => void addFiles(e.target.files)} className="hidden" />
        </label>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {banners.map((banner, index) => (
          <div key={banner.id} className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
            <div className="relative h-16 w-28 shrink-0 overflow-hidden rounded-lg bg-white">
              <Image src={banner.imageUrl} alt={`Yan afiş ${index + 1}`} fill unoptimized className="object-cover" />
            </div>
            <b className="flex-1 text-xs">{index + 1}. Afiş</b>
            <button disabled={index === 0} onClick={() => move(banner.id, -1)} className="rounded-lg border bg-white px-2 py-2 text-xs disabled:opacity-30">
              ↑
            </button>
            <button disabled={index === banners.length - 1} onClick={() => move(banner.id, 1)} className="rounded-lg border bg-white px-2 py-2 text-xs disabled:opacity-30">
              ↓
            </button>
            <button onClick={() => remove(banner.id)} className="rounded-lg bg-red-50 px-2 py-2 text-xs font-bold text-red-600">
              Sil
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function StarProductManager({ products, notify }: { products: Product[]; notify: (message: string) => void }) {
  const ids = useCatalogStore((state) => state.starProductIds);
  const add = useCatalogStore((state) => state.addStarProduct);
  const remove = useCatalogStore((state) => state.removeStarProduct);
  const move = useCatalogStore((state) => state.moveStarProduct);
  const [selectedId, setSelectedId] = useState('');
  const available = products.filter((product) => !ids.includes(product.id));

  return (
    <section className="mb-7 rounded-3xl border bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-black">Bugünün Yıldız Ürünleri</h2>
          <p className="text-[11px] text-slate-500">Ana sayfada afişlerin altında gösterilecek ürünleri ve sıralarını yönetin.</p>
        </div>
        <div className="flex gap-2">
          <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} className="input min-w-56">
            <option value="">Ürün seçin...</option>
            {available.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name}
              </option>
            ))}
          </select>
          <button
            onClick={() => {
              if (!selectedId) return;
              add(selectedId);
              setSelectedId('');
              notify('Yıldız ürün eklendi');
            }}
            className="shrink-0 rounded-xl bg-[#f5b800] px-4 text-xs font-black"
          >
            + Ekle
          </button>
        </div>
      </div>
      <div className="mt-4 space-y-2">
        {ids.map((id, index) => {
          const product = products.find((item) => item.id === id);
          if (!product) return null;
          return (
            <div key={id} className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
              <ProductImage product={product} />
              <div className="min-w-0 flex-1">
                <b className="line-clamp-1 text-xs">{product.name}</b>
                <span className="text-[10px] text-emerald-600">{money.format(discountedPrice(product) / product.boxCount)} / Adet</span>
              </div>
              <button disabled={index === 0} onClick={() => move(id, -1)} className="rounded-lg border bg-white px-3 py-2 text-xs disabled:opacity-30">
                ↑
              </button>
              <button disabled={index === ids.length - 1} onClick={() => move(id, 1)} className="rounded-lg border bg-white px-3 py-2 text-xs disabled:opacity-30">
                ↓
              </button>
              <button onClick={() => remove(id)} className="rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-600">
                Çıkar
              </button>
            </div>
          );
        })}
        {!ids.length && <p className="rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-500">Henüz yıldız ürün seçilmedi.</p>}
      </div>
    </section>
  );
}

function HeroManager({ products, notify }: { products: Product[]; notify: (message: string) => void }) {
  const slides = useCatalogStore((state) => state.heroSlides);
  const addSlide = useCatalogStore((state) => state.addHeroSlide);
  const updateSlide = useCatalogStore((state) => state.updateHeroSlide);
  const removeSlide = useCatalogStore((state) => state.removeHeroSlide);
  const moveSlide = useCatalogStore((state) => state.moveHeroSlide);
  const [bannerSlideId, setBannerSlideId] = useState(slides[0]?.id ?? '');
  const campaignProducts = products.filter((product) => product.campaign);
  const bannerSlide = slides.find((slide) => slide.id === bannerSlideId) ?? slides[0];

  const uploadBanner = async (file?: File) => {
    if (!file || !bannerSlide) return;
    try {
      const uploadedUrl = await uploadImageFile(file);
      updateSlide(bannerSlide.id, { bannerImage: uploadedUrl, imageOnly: true });
      notify('Afiş görseli sunucuya yüklendi');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Afiş yüklenemedi');
    }
  };

  return (
    <section className="hero-manager mt-6">
      {bannerSlide?.bannerImage && (
        <div className="mb-3 flex justify-end">
          <button
            onClick={() => {
              updateSlide(bannerSlide.id, {
                bannerImage: '',
                imageOnly: false,
                bannerZoom: 1,
                bannerPositionX: 50,
                bannerPositionY: 50,
              });
              notify('Afiş kaldırıldı');
            }}
            className="rounded-xl bg-red-100 px-4 py-2.5 text-xs font-black text-red-600"
          >
            Afişi Tamamen Kaldır
          </button>
        </div>
      )}
      {bannerSlide && <BannerCropEditor slide={bannerSlide} onChange={(updates) => updateSlide(bannerSlide.id, updates)} />}
      {bannerSlide && (
        <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <b className="text-sm">Sadece fotoğraf/afiş kullan</b>
              <p className="mt-1 text-[11px] text-slate-500">Seçilen slaytta yazılar yerine yüklediğiniz afişin tamamı görünür.</p>
            </div>
            <label className="flex items-center gap-2 text-xs font-bold">
              <input
                type="checkbox"
                checked={Boolean(bannerSlide.imageOnly)}
                onChange={(e) => updateSlide(bannerSlide.id, { imageOnly: e.target.checked })}
                className="h-5 w-5 accent-amber-500"
              />{' '}
              Yalnızca afiş göster
            </label>
          </div>
          <div className="mt-4 grid gap-2 md:grid-cols-[180px_1fr_auto]">
            <select value={bannerSlide.id} onChange={(e) => setBannerSlideId(e.target.value)} className="input">
              {slides.map((slide, index) => (
                <option key={slide.id} value={slide.id}>
                  {index + 1}. Slayt
                </option>
              ))}
            </select>
            <input
              type="url"
              value={bannerSlide.bannerImage || ''}
              onChange={(e) => updateSlide(bannerSlide.id, { bannerImage: e.target.value, imageOnly: Boolean(e.target.value) })}
              className="input"
              placeholder="Afiş görsel URL'si"
            />
            <label className="cursor-pointer rounded-xl bg-[#17213a] px-5 py-3 text-center text-xs font-black text-white">
              Afiş Yükle
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => void uploadBanner(e.target.files?.[0])} className="hidden" />
            </label>
          </div>
          {bannerSlide.bannerImage && (
            <div className="relative mt-4 aspect-[16/5] overflow-hidden rounded-xl bg-slate-200">
              <Image src={withBasePath(bannerSlide.bannerImage)} alt="Afiş önizleme" fill unoptimized className="object-cover" />
            </div>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">Ana Vitrin Slider</h1>
          <p className="text-xs text-slate-500">
            Slaytlar ana sayfada bu sırayla otomatik geçer. Afiş ölçüsü: <b>1400 × 600 px (7:3)</b>.
          </p>
        </div>
        <button
          onClick={() => {
            addSlide();
            notify('Yeni slayt eklendi');
          }}
          className="rounded-xl bg-[#f5b800] px-5 py-3 text-xs font-black"
        >
          + Yeni Slayt
        </button>
      </div>
      <div className="mt-5 space-y-5">
        {slides.map((slide, index) => {
          const selected = products.find((product) => product.id === slide.featuredProductId);
          return (
            <article key={slide.id} className="overflow-hidden rounded-3xl border bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-slate-50 px-5 py-3">
                <b className="text-sm">{index + 1}. Slayt</b>
                <div className="flex gap-2">
                  <button disabled={index === 0} onClick={() => moveSlide(slide.id, -1)} className="rounded-lg border bg-white px-3 py-2 text-xs font-bold disabled:opacity-30">
                    ↑ Yukarı
                  </button>
                  <button
                    disabled={index === slides.length - 1}
                    onClick={() => moveSlide(slide.id, 1)}
                    className="rounded-lg border bg-white px-3 py-2 text-xs font-bold disabled:opacity-30"
                  >
                    ↓ Aşağı
                  </button>
                  <button
                    disabled={slides.length === 1}
                    onClick={() => {
                      removeSlide(slide.id);
                      notify('Slayt silindi');
                    }}
                    className="rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-600 disabled:opacity-30"
                  >
                    Sil
                  </button>
                </div>
              </div>
              <div className="grid gap-6 p-5 lg:grid-cols-[1fr_1.1fr]">
                <div className="grid content-start gap-4 sm:grid-cols-2">
                  <Field label="Üst rozet">
                    <input value={slide.badge} onChange={(e) => updateSlide(slide.id, { badge: e.target.value })} className="input" />
                  </Field>
                  <Field label="Buton yazısı">
                    <input value={slide.buttonText} onChange={(e) => updateSlide(slide.id, { buttonText: e.target.value })} className="input" />
                  </Field>
                  <Field label="Ana başlık">
                    <input value={slide.title} onChange={(e) => updateSlide(slide.id, { title: e.target.value })} className="input" />
                  </Field>
                  <Field label="Sarı vurgulu başlık">
                    <input value={slide.highlightedText} onChange={(e) => updateSlide(slide.id, { highlightedText: e.target.value })} className="input" />
                  </Field>
                  <div className="sm:col-span-2">
                    <Field label="Açıklama">
                      <textarea value={slide.description} onChange={(e) => updateSlide(slide.id, { description: e.target.value })} className="input min-h-20" />
                    </Field>
                  </div>
                  <div className="sm:col-span-2">
                    <Field label="Gösterilecek kampanyalı ürün">
                      <select
                        value={slide.featuredProductId}
                        onChange={(e) => updateSlide(slide.id, { featuredProductId: e.target.value })}
                        className="input"
                      >
                        <option value="">Ürün gösterme</option>
                        {campaignProducts.map((product) => (
                          <option key={product.id} value={product.id}>
                            {product.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                    {!campaignProducts.length && (
                      <p className="mt-1 text-[10px] text-red-500">Önce bir ürünü “Kampanyada” olarak işaretleyin.</p>
                    )}
                  </div>
                </div>
                <div className="relative min-h-72 overflow-hidden rounded-2xl bg-[#17213a] p-7 text-white">
                  <span className="rounded-full bg-[#f5b800] px-3 py-1 text-[9px] font-black text-[#17213a]">{slide.badge}</span>
                  <h2 className="mt-4 text-3xl font-black">
                    {slide.title}
                    <br />
                    <span className="text-[#f5b800]">{slide.highlightedText}</span>
                  </h2>
                  <p className="mt-3 max-w-sm text-xs text-slate-300">{slide.description}</p>
                  {selected && (
                    <div className="absolute bottom-5 right-5">
                      <ProductImage product={selected} size="large" />
                    </div>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function AdminLoginCard({ onAuthenticated }: { onAuthenticated: (role: 'admin' | 'customer') => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    if (IS_STATIC_DEMO) {
      const demoUser = loginDemoSession(username, password);
      if (!demoUser) {
        setError('Kullanıcı adı veya şifre hatalı');
        setSubmitting(false);
        return;
      }
      onAuthenticated(demoUser.role ?? 'customer');
      return;
    }
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = (await res.json().catch(() => ({}))) as { role?: 'admin' | 'customer'; error?: string };
      if (!res.ok) {
        setError(data.error || 'Giriş başarısız');
        setSubmitting(false);
        return;
      }
      onAuthenticated(data.role ?? 'customer');
    } catch {
      setError('Sunucuya bağlanılamadı');
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f4f6f8] px-4">
      <div className="w-full max-w-md rounded-3xl border bg-white p-8 shadow-xl">
        <div className="mb-6 flex items-center justify-between">
          <BrandLogo compact />
          <Link href="/" className="text-xs font-bold text-slate-500 hover:text-slate-900">
            ← Vitrine Dön
          </Link>
        </div>
        <h1 className="text-2xl font-black text-[#17213a]">Yönetim Paneli Girişi</h1>
        <p className="mt-1 text-xs text-slate-500">Bu alana yalnızca yönetici (admin) rolüne sahip hesaplar erişebilir.</p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <Field label="Kullanıcı Adı">
            <input
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="input"
              placeholder="Yönetici kullanıcı adı"
            />
          </Field>
          <Field label="Şifre">
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input"
              placeholder="••••••••"
            />
          </Field>
          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-600">{error}</p>}
          <button disabled={submitting} className="w-full rounded-xl bg-[#17213a] py-3.5 text-sm font-black text-white hover:bg-slate-800 disabled:opacity-60">
            {submitting ? 'Kontrol ediliyor...' : 'Giriş Yap'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function AdminPanel() {
  const products = useCatalogStore((state) => state.products);
  const hero = useCatalogStore((state) => state.hero);
  const settings = useCatalogStore((state) => state.settings);
  const loadCatalog = useCatalogStore((state) => state.loadCatalog);
  const addProduct = useCatalogStore((state) => state.addProduct);
  const removeProduct = useCatalogStore((state) => state.removeProduct);
  const updateHero = useCatalogStore((state) => state.updateHero);
  const updateSettings = useCatalogStore((state) => state.updateSettings);

  const [authState, setAuthState] = useState<'checking' | 'guest' | 'forbidden' | 'authenticated'>('checking');
  const [tab, setTab] = useState<'products' | 'add' | 'stars' | 'hero' | 'side' | 'settings'>('products');
  const [draft, setDraft] = useState<Omit<Product, 'id'>>(emptyProduct);
  const [heroDraft, setHeroDraft] = useState<HeroSettings>(hero);
  const [whatsappDraft, setWhatsappDraft] = useState(settings.whatsappNumber);
  const [storeNameDraft, setStoreNameDraft] = useState(settings.storeName);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (IS_STATIC_DEMO) {
      queueMicrotask(() => {
        const session = getDemoSession();
        if (!session.authenticated) setAuthState('guest');
        else if (session.role === 'admin') setAuthState('authenticated');
        else setAuthState('forbidden');
      });
      return;
    }
    void fetch('/api/auth')
      .then((res) => res.json())
      .then((data: { authenticated?: boolean; role?: 'admin' | 'customer' | null }) => {
        if (!data.authenticated) setAuthState('guest');
        else if (data.role === 'admin') setAuthState('authenticated');
        else setAuthState('forbidden');
      })
      .catch(() => setAuthState('guest'));
  }, []);

  useEffect(() => {
    if (authState === 'authenticated') {
      void loadCatalog();
    }
  }, [authState, loadCatalog]);

  const notify = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 2200);
  };

  const changeCategory = (category: Category) => setDraft({ ...draft, category, subCategory: CATEGORIES[category][0] });

  const selectImage = async (file?: File) => {
    if (!file) return;
    try {
      const uploadedUrl = await uploadImageFile(file);
      setDraft((current) => ({ ...current, imageUrl: uploadedUrl }));
      notify('Görsel sunucuya yüklendi');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Görsel yüklenemedi');
    }
  };

  const submitProduct = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.imageUrl) return notify('Lütfen ürün görseli ekleyin');
    addProduct({
      ...draft,
      price: Number(draft.price),
      boxCount: Number(draft.boxCount),
      discount: Number(draft.discount),
    });
    setDraft(emptyProduct);
    setTab('products');
    notify('Ürün kataloğa eklendi');
  };

  const saveHero = (event: FormEvent) => {
    event.preventDefault();
    updateHero(heroDraft);
    notify('Vitrin alanı güncellendi');
  };

  const saveSettings = (event: FormEvent) => {
    event.preventDefault();
    const cleanedPhone = whatsappDraft.replace(/\D/g, '');
    if (cleanedPhone.length < 10) {
      return notify('Geçerli bir WhatsApp numarası girin (örn. 905551234567)');
    }
    updateSettings({ whatsappNumber: cleanedPhone, storeName: storeNameDraft.trim() || 'Toptancım' });
    notify('Mağaza ayarları kaydedildi');
  };

  const deleteProduct = (product: Product) => {
    if (window.confirm(`“${product.name}” silinsin mi?`)) {
      removeProduct(product.id);
      notify('Ürün silindi');
    }
  };

  const logout = async () => {
    if (IS_STATIC_DEMO) {
      logoutDemoSession();
      setAuthState('guest');
      return;
    }
    await fetch('/api/auth', { method: 'DELETE' });
    setAuthState('guest');
  };

  if (authState === 'checking') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f6f8] text-sm font-bold text-slate-500">
        Oturum kontrol ediliyor...
      </div>
    );
  }

  if (authState === 'guest') {
    return (
      <AdminLoginCard
        onAuthenticated={(role) => setAuthState(role === 'admin' ? 'authenticated' : 'forbidden')}
      />
    );
  }

  if (authState === 'forbidden') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f6f8] px-4">
        <div className="w-full max-w-md rounded-3xl border bg-white p-8 text-center shadow-xl">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-2xl">🔒</div>
          <h1 className="text-xl font-black text-[#17213a]">Erişim Yetkiniz Yok</h1>
          <p className="mt-2 text-xs leading-5 text-slate-500">
            Müşteri hesabıyla giriş yaptınız. Yönetim paneline yalnızca <b>admin</b> rolündeki hesaplar erişebilir.
          </p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Link href="/" className="rounded-xl bg-[#f5b800] px-5 py-3 text-xs font-black text-[#17213a]">
              Alışverişe Dön
            </Link>
            <button
              onClick={() => void logout()}
              className="rounded-xl border border-slate-200 px-5 py-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              Admin Hesabıyla Giriş Yap
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f6f8]">
      <header className="sticky top-0 z-30 border-b bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <div className="flex items-center">
            <BrandLogo compact />
            <span className="ml-3 text-xs font-bold text-slate-400">YÖNETİM</span>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/" className="rounded-xl bg-[#f5b800] px-4 py-2 text-xs font-black">
              Siteyi Görüntüle →
            </Link>
            <button onClick={() => void logout()} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50">
              Çıkış
            </button>
          </div>
        </div>
      </header>

      <main data-tab={tab} className="mx-auto max-w-7xl px-4 py-8">
        <div className="grid gap-4 sm:grid-cols-3">
          <Stat title="Toplam ürün" value={products.length} color="bg-[#17213a]" />
          <Stat title="İndirimli ürün" value={products.filter((p) => p.discount > 0).length} color="bg-red-500" />
          <Stat title="Kampanyada" value={products.filter((p) => p.campaign).length} color="bg-emerald-600" />
        </div>

        <div className="mt-7 grid gap-2 rounded-2xl bg-white p-2 shadow-sm sm:grid-cols-3 lg:grid-cols-6">
          {(
            [
              ['products', '▦ Ürünler'],
              ['add', '+ Ürün Ekle'],
              ['stars', '★ Bugünün Yıldızları'],
              ['hero', '✦ Ana Vitrin'],
              ['side', '▣ Yan Vitrin'],
              ['settings', '⚙ Mağaza Ayarları'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => {
                setTab(id);
                if (id === 'hero') setHeroDraft(hero);
                if (id === 'settings') {
                  setWhatsappDraft(settings.whatsappNumber);
                  setStoreNameDraft(settings.storeName);
                }
              }}
              className={`rounded-xl px-4 py-3 text-xs font-black ${tab === id ? 'bg-[#17213a] text-white' : 'bg-slate-50 hover:bg-slate-100'}`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'stars' && <StarProductManager products={products} notify={notify} />}
        {tab === 'hero' && <HeroManager products={products} notify={notify} />}
        {tab === 'side' && (
          <section className="mt-6">
            <div className="mb-5">
              <h1 className="text-2xl font-black">Yan Vitrin Yönetimi</h1>
              <p className="text-xs text-slate-500">Ana sayfanın sağındaki görsel ve ürün sliderlarını buradan yönetin.</p>
            </div>
            <SideBannerManager notify={notify} />
            <SideShowcaseManager products={products} notify={notify} />
          </section>
        )}

        {tab === 'products' && (
          <section className="mt-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-black">Tüm Ürünler</h1>
                <p className="text-xs text-slate-500">Değeri silip yenisini yazabilir, Enter veya dışarı tıklayarak kaydedebilirsiniz.</p>
              </div>
              <button onClick={() => setTab('add')} className="rounded-xl bg-[#f5b800] px-4 py-3 text-xs font-black">
                + Yeni Ürün
              </button>
            </div>
            <div className="space-y-3">
              {products.map((product) => (
                <ProductRow key={product.id} product={product} onDelete={() => deleteProduct(product)} />
              ))}
            </div>
          </section>
        )}

        {tab === 'add' && (
          <section className="mt-6 rounded-3xl bg-white p-6 shadow-sm">
            <h1 className="text-2xl font-black">Yeni Ürün Ekle</h1>
            <div className="mt-6 grid gap-4 rounded-2xl border border-dashed border-amber-300 bg-amber-50 p-4 sm:grid-cols-[140px_1fr]">
              <ProductImage product={{ ...draft, id: 'preview' }} size="large" />
              <div>
                <b className="text-sm">Gerçek ürün görseli *</b>
                <p className="mt-1 text-[11px] text-slate-500">JPG, PNG veya WebP dosyası seçin (sunucuya kaydedilir) ya da görsel bağlantısı kullanın.</p>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <input
                    type="url"
                    value={draft.imageUrl || ''}
                    onChange={(e) => setDraft({ ...draft, imageUrl: e.target.value })}
                    className="input"
                    placeholder="https://.../urun.jpg"
                  />
                  <label className="shrink-0 cursor-pointer rounded-xl bg-[#17213a] px-4 py-3 text-center text-xs font-black text-white">
                    Dosya Seç
                    <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => void selectImage(e.target.files?.[0])} className="hidden" />
                  </label>
                  {draft.imageUrl && (
                    <button type="button" onClick={() => setDraft({ ...draft, imageUrl: '' })} className="rounded-xl bg-red-100 px-3 text-xs font-bold text-red-600">
                      Kaldır
                    </button>
                  )}
                </div>
              </div>
            </div>
            <form onSubmit={submitProduct} className="mt-6 grid gap-5 md:grid-cols-2">
              <Field label="Ürün adı">
                <input required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className="input" placeholder="Örn: Türk Kahvesi 100 gr" />
              </Field>
              <Field label="Ana kategori">
                <select value={draft.category} onChange={(e) => changeCategory(e.target.value as Category)} className="input">
                  {(Object.keys(CATEGORIES) as Category[]).map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </Field>
              <Field label="Alt kategori">
                <select value={draft.subCategory} onChange={(e) => setDraft({ ...draft, subCategory: e.target.value })} className="input">
                  {CATEGORIES[draft.category].map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </Field>
              <Field label="Koli fiyatı (TL)">
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={draft.price || ''}
                  onChange={(e) => setDraft({ ...draft, price: e.target.value === '' ? 0 : Number(e.target.value) })}
                  className="input"
                />
              </Field>
              <Field label="Koli içi adet">
                <input
                  required
                  type="number"
                  min="1"
                  value={draft.boxCount || ''}
                  onChange={(e) => setDraft({ ...draft, boxCount: e.target.value === '' ? 0 : Number(e.target.value) })}
                  className="input"
                />
              </Field>
              <Field label="İndirim oranı (%)">
                <input
                  type="number"
                  min="0"
                  max="99"
                  value={draft.discount || ''}
                  onChange={(e) => setDraft({ ...draft, discount: e.target.value === '' ? 0 : Number(e.target.value) })}
                  className="input"
                />
              </Field>
              <div className="rounded-xl bg-emerald-50 p-4 text-xs">
                <b className="block text-emerald-800">Kullanıcının göreceği fiyatlar</b>
                <span className="mt-2 block">
                  İndirimli koli: <b>{money.format(discountedPrice(draft))}</b>
                </span>
                <span className="mt-1 block">
                  Birim adet: <b>{draft.boxCount > 0 ? money.format(discountedPrice(draft) / draft.boxCount) : '—'}</b>
                </span>
              </div>
              <label className="flex items-center gap-3 rounded-xl bg-amber-50 p-4 text-sm font-bold">
                <input
                  type="checkbox"
                  checked={draft.campaign}
                  onChange={(e) => setDraft({ ...draft, campaign: e.target.checked })}
                  className="h-5 w-5 accent-amber-500"
                />{' '}
                Kampanyalı ürünlerde göster
              </label>
              <button className="rounded-xl bg-[#17213a] py-4 text-sm font-black text-white md:col-span-2">Ürünü Kataloğa Ekle</button>
            </form>
          </section>
        )}

        {tab === 'hero' && (
          <section className="mt-6 grid gap-6 lg:grid-cols-2">
            <form onSubmit={saveHero} className="rounded-3xl bg-white p-6 shadow-sm">
              <h1 className="text-2xl font-black">Ana Vitrin Ayarları</h1>
              <div className="mt-6 space-y-4">
                <Field label="Üst rozet">
                  <input value={heroDraft.badge} onChange={(e) => setHeroDraft({ ...heroDraft, badge: e.target.value })} className="input" />
                </Field>
                <Field label="Ana başlık">
                  <input value={heroDraft.title} onChange={(e) => setHeroDraft({ ...heroDraft, title: e.target.value })} className="input" />
                </Field>
                <Field label="Sarı vurgulu başlık">
                  <input value={heroDraft.highlightedText} onChange={(e) => setHeroDraft({ ...heroDraft, highlightedText: e.target.value })} className="input" />
                </Field>
                <Field label="Açıklama">
                  <textarea value={heroDraft.description} onChange={(e) => setHeroDraft({ ...heroDraft, description: e.target.value })} className="input min-h-24" />
                </Field>
                <Field label="Buton yazısı">
                  <input value={heroDraft.buttonText} onChange={(e) => setHeroDraft({ ...heroDraft, buttonText: e.target.value })} className="input" />
                </Field>
                <Field label="Vitrinde gösterilecek kampanyalı ürün">
                  <select
                    value={heroDraft.featuredProductId}
                    onChange={(e) => setHeroDraft({ ...heroDraft, featuredProductId: e.target.value })}
                    className="input"
                  >
                    <option value="">Ürün gösterme</option>
                    {products
                      .filter((p) => p.campaign)
                      .map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.name}
                        </option>
                      ))}
                  </select>
                </Field>
                <button className="w-full rounded-xl bg-[#f5b800] py-4 text-sm font-black">Vitrini Kaydet</button>
              </div>
            </form>
            <div className="relative min-h-[420px] overflow-hidden rounded-3xl bg-[#17213a] p-10 text-white">
              <span className="rounded-full bg-[#f5b800] px-3 py-1 text-[10px] font-black text-[#17213a]">{heroDraft.badge}</span>
              <h2 className="mt-5 text-4xl font-black">
                {heroDraft.title}
                <br />
                <span className="text-[#f5b800]">{heroDraft.highlightedText}</span>
              </h2>
              <p className="mt-5 max-w-md text-sm text-slate-300">{heroDraft.description}</p>
              <div className="absolute bottom-8 right-8">
                {products.find((p) => p.id === heroDraft.featuredProductId) && (
                  <ProductImage product={products.find((p) => p.id === heroDraft.featuredProductId)!} size="large" />
                )}
              </div>
            </div>
          </section>
        )}

        {tab === 'settings' && (
          <section className="mt-6 max-w-2xl rounded-3xl bg-white p-6 shadow-sm">
            <h1 className="text-2xl font-black">Mağaza Ayarları</h1>
            <p className="mt-1 text-xs text-slate-500">WhatsApp sipariş numarası ve mağaza adını buradan yönetebilirsiniz.</p>
            <form onSubmit={saveSettings} className="mt-6 space-y-4">
              <Field label="Mağaza Adı">
                <input value={storeNameDraft} onChange={(e) => setStoreNameDraft(e.target.value)} className="input" placeholder="Örn: Toptancım" />
              </Field>
              <Field label="WhatsApp Sipariş Numarası (Başında 90 olacak şekilde)">
                <input
                  value={whatsappDraft}
                  onChange={(e) => setWhatsappDraft(e.target.value)}
                  className="input"
                  placeholder="905551234567"
                />
              </Field>
              <button className="rounded-xl bg-[#17213a] px-6 py-3.5 text-sm font-black text-white">Ayarları Kaydet</button>
            </form>
          </section>
        )}
      </main>
      {notice && <div className="fixed bottom-5 right-5 rounded-xl bg-[#17213a] px-5 py-4 text-xs font-bold text-white shadow-xl">✓ {notice}</div>}
    </div>
  );
}

function Stat({ title, value, color }: { title: string; value: number; color: string }) {
  return (
    <div className={`rounded-2xl p-5 text-white ${color}`}>
      <span className="text-xs opacity-80">{title}</span>
      <b className="mt-2 block text-3xl">{value}</b>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-xs font-black text-slate-600">
      {label}
      <div className="mt-1">{children}</div>
    </label>
  );
}
