'use client';
/* eslint-disable @next/next/no-img-element */

import { CSSProperties, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import BrandLogo from './components/BrandLogo';
import CategoryMenuModal from './components/CategoryMenuModal';
import ProductVisual from './components/ProductVisual';
import SearchBox from './components/SearchBox';
import { getDemoSession, IS_STATIC_DEMO, logoutDemoSession, withBasePath } from './lib/demoClient';
import { useCartStore } from './store/cartStore';
import { CATEGORIES, Category, discountedPrice, money, Product, useCatalogStore } from './store/catalogStore';

export default function Home() {
  const products = useCatalogStore((state) => state.products);
  const heroSlides = useCatalogStore((state) => state.heroSlides);
  const sideProductIds = useCatalogStore((state) => state.sideProductIds);
  const sideBanners = useCatalogStore((state) => state.sideBanners);
  const starProductIds = useCatalogStore((state) => state.starProductIds);
  const loadCatalog = useCatalogStore((state) => state.loadCatalog);
  const addItem = useCartStore((state) => state.addItem);
  const cartItems = useCartStore((state) => state.items);

  const [category, setCategory] = useState<Category | 'Tümü'>('Tümü');
  const [search, setSearch] = useState('');
  const [subCategory, setSubCategory] = useState('');
  const [menuCategory, setMenuCategory] = useState<Category | null>(null);
  const [menuSubCategory, setMenuSubCategory] = useState('');
  const [toast, setToast] = useState('');
  const [session, setSession] = useState<{ authenticated: boolean; role: 'admin' | 'customer' | null; username: string | null }>({
    authenticated: false,
    role: null,
    username: null,
  });
  const [activeSlide, setActiveSlide] = useState(0);
  const [activeSideProduct, setActiveSideProduct] = useState(0);
  const [activeSideBanner, setActiveSideBanner] = useState(0);

  useEffect(() => {
    void loadCatalog();
    void useCartStore.persist.rehydrate();
    if (IS_STATIC_DEMO) {
      queueMicrotask(() => setSession(getDemoSession()));
      return;
    }
    void fetch('/api/auth')
      .then((res) => res.json())
      .then((data: { authenticated?: boolean; role?: 'admin' | 'customer' | null; username?: string | null }) =>
        setSession({
          authenticated: Boolean(data.authenticated),
          role: data.role ?? null,
          username: data.username ?? null,
        })
      )
      .catch(() => {});
  }, [loadCatalog]);

  const handleLogout = async () => {
    if (IS_STATIC_DEMO) {
      logoutDemoSession();
      setSession({ authenticated: false, role: null, username: null });
      return;
    }
    await fetch('/api/auth', { method: 'DELETE' });
    setSession({ authenticated: false, role: null, username: null });
  };

  const safeActiveSlide = heroSlides.length ? activeSlide % heroSlides.length : 0;
  const slide = heroSlides[safeActiveSlide] ?? heroSlides[0];
  const featured = products.find((product) => product.id === slide?.featuredProductId);
  const sideProducts = sideProductIds
    .map((id) => products.find((product) => product.id === id))
    .filter((product): product is Product => Boolean(product));
  const safeSideIndex = sideProducts.length ? activeSideProduct % sideProducts.length : 0;
  const sideProduct = sideProducts[safeSideIndex];
  const safeBannerIndex = sideBanners.length ? activeSideBanner % sideBanners.length : 0;
  const sideBanner = sideBanners[safeBannerIndex];
  const starProducts = starProductIds
    .map((id) => products.find((product) => product.id === id))
    .filter((product): product is Product => Boolean(product));
  const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  const filtered = useMemo(
    () =>
      products.filter((product) => {
        const categoryMatch = category === 'Tümü' || product.category === category;
        const subMatch = !subCategory || product.subCategory === subCategory;
        return (
          categoryMatch &&
          subMatch &&
          `${product.name} ${product.category} ${product.subCategory}`.toLocaleLowerCase('tr').includes(search.toLocaleLowerCase('tr'))
        );
      }),
    [category, products, search, subCategory]
  );

  useEffect(() => {
    if (heroSlides.length < 2) return;
    const timer = window.setInterval(() => setActiveSlide((current) => (current + 1) % heroSlides.length), 6000);
    return () => window.clearInterval(timer);
  }, [heroSlides.length]);

  useEffect(() => {
    if (sideProducts.length < 2) return;
    const timer = window.setInterval(() => setActiveSideProduct((current) => (current + 1) % sideProducts.length), 5000);
    return () => window.clearInterval(timer);
  }, [sideProducts.length]);

  useEffect(() => {
    if (sideBanners.length < 2) return;
    const timer = window.setInterval(() => setActiveSideBanner((current) => (current + 1) % sideBanners.length), 4500);
    return () => window.clearInterval(timer);
  }, [sideBanners.length]);

  const addToCart = (product: Product) => {
    addItem({ id: product.id, name: product.name, price: discountedPrice(product), quantity: 1 });
    setToast(product.name);
    window.setTimeout(() => setToast(''), 2200);
  };

  const scrollToProducts = () =>
    window.setTimeout(() => document.getElementById('kampanyalar')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);

  const showCampaigns = () => {
    setCategory('Tümü');
    setSubCategory('');
    document.getElementById('kampanyalar')?.scrollIntoView({ behavior: 'smooth' });
  };

  const showAllProducts = () => {
    setCategory('Tümü');
    setSubCategory('');
    setSearch('');
    setMenuCategory(null);
    scrollToProducts();
  };

  const openCategory = (item: Category) => {
    setCategory(item);
    setSubCategory('');
    setSearch('');
    setMenuCategory(item);
    setMenuSubCategory(CATEGORIES[item][0]);
  };

  const chooseCategory = (item: Category) => {
    setCategory(item);
    setSubCategory('');
    setSearch('');
    setMenuCategory(null);
    scrollToProducts();
  };

  const chooseProduct = (product: Product) => {
    setCategory('Tümü');
    setSubCategory('');
    setSearch(product.name);
    window.setTimeout(() => document.getElementById(`product-${product.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
  };

  return (
    <div className="min-h-screen bg-[#f4f6f8] text-slate-800">
      <div className="bg-[#17213a] text-white">
        <div className="mx-auto flex max-w-7xl justify-between px-4 py-2 text-[11px]">
          <span>🚚 Türkiye&apos;nin her yerine hızlı gönderim</span>
          <div className="flex items-center gap-4">
            <span className="hidden md:inline">WhatsApp Destek</span>
            <span className="hidden md:inline">Müşteri Hizmetleri</span>
            {session.role === 'admin' && (
              <Link href="/admin" className="font-bold text-amber-300">
                Yönetim Paneli
              </Link>
            )}
            {session.authenticated ? (
              <button onClick={() => void handleLogout()} className="font-semibold text-slate-200 hover:text-white">
                Çıkış ({session.username})
              </button>
            ) : (
              <Link href="/giris" className="font-semibold text-amber-300 hover:text-amber-200">
                Giriş Yap
              </Link>
            )}
          </div>
        </div>
      </div>

      <header className="sticky top-0 z-40 border-b bg-white/95 shadow-sm backdrop-blur">
        <div className="mx-auto flex h-20 max-w-7xl items-center gap-5 px-4">
          <Link href="/" aria-label="Toptancım ana sayfa" className="shrink-0">
            <BrandLogo compact />
          </Link>
          <div className="hidden flex-1 md:block">
            <SearchBox value={search} onChange={setSearch} products={products} onProduct={chooseProduct} onCategory={chooseCategory} />
          </div>
          <Link href="/sepet" className="ml-auto flex items-center gap-2 rounded-xl bg-[#f5b800] px-4 py-3 text-sm font-black text-[#17213a]">
            🛒 <span className="hidden sm:inline">Sepetim</span>
            <span className="rounded-full bg-[#17213a] px-2 py-0.5 text-[10px] text-white">{totalItems}</span>
          </Link>
        </div>
        <div className="px-4 pb-3 md:hidden">
          <SearchBox value={search} onChange={setSearch} products={products} onProduct={chooseProduct} onCategory={chooseCategory} />
        </div>

        <nav className="border-t bg-white">
          <div className="mx-auto flex max-w-7xl items-stretch overflow-x-auto px-4 [scrollbar-width:none] lg:overflow-visible">
            <button
              onClick={showAllProducts}
              className={`shrink-0 border-b-2 px-5 py-4 text-[13px] font-semibold tracking-wide transition ${
                category === 'Tümü' ? 'border-orange-500 text-orange-600' : 'border-transparent text-slate-700 hover:text-orange-600'
              }`}
            >
              TÜM ÜRÜNLER
            </button>
            {(Object.keys(CATEGORIES) as Category[]).map((item) => (
              <button
                key={item}
                onClick={() => openCategory(item)}
                className={`shrink-0 border-b-2 px-5 py-4 text-[13px] font-semibold tracking-wide transition ${
                  category === item ? 'border-orange-500 text-orange-600' : 'border-transparent text-slate-700 hover:text-orange-600'
                }`}
              >
                {item.toLocaleUpperCase('tr')} <span className="ml-1 text-[10px]">⌄</span>
              </button>
            ))}
            <button
              onClick={showCampaigns}
              className="ml-auto shrink-0 border-b-2 border-transparent px-5 py-4 text-[13px] font-semibold text-orange-600 hover:border-orange-500"
            >
              KAMPANYALAR
            </button>
          </div>
        </nav>
      </header>

      {menuCategory && (
        <CategoryMenuModal
          menuCategory={menuCategory}
          menuSubCategory={menuSubCategory}
          products={products}
          onHoverSubCategory={setMenuSubCategory}
          onSelectSubCategory={(cat, sub) => {
            setCategory(cat);
            setSubCategory(sub);
            setSearch('');
            setMenuCategory(null);
            scrollToProducts();
          }}
          onSelectCategory={chooseCategory}
          onSelectProduct={(product) => {
            setMenuCategory(null);
            chooseProduct(product);
          }}
          onClose={() => setMenuCategory(null)}
        />
      )}

      <main>
        <section className="mx-auto grid max-w-7xl gap-4 px-4 py-5 lg:grid-cols-[1.8fr_1fr]">
          <div
            style={
              {
                '--banner-x': `${slide?.bannerPositionX ?? 50}%`,
                '--banner-y': `${slide?.bannerPositionY ?? 50}%`,
                '--banner-zoom': slide?.bannerZoom ?? 1,
              } as CSSProperties
            }
            className="relative min-h-[350px] overflow-hidden rounded-3xl bg-[#17213a] p-8 text-white sm:p-12 lg:aspect-[7/3] lg:min-h-0"
          >
            {slide?.imageOnly && slide.bannerImage ? (
              <img key={slide.id} src={withBasePath(slide.bannerImage)} alt="Kampanya afişi" className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <>
                {slide && (
                  <div key={slide.id} className="animate-[fadeIn_.35s_ease-out] relative z-10 max-w-xl">
                    <span className="rounded-full bg-[#f5b800] px-3 py-1 text-[11px] font-black text-[#17213a]">{slide.badge}</span>
                    <h1 className="mt-5 text-4xl font-black leading-tight sm:text-5xl">
                      {slide.title}
                      <br />
                      <span className="text-[#f5b800]">{slide.highlightedText}</span>
                    </h1>
                    <p className="mt-5 max-w-md text-sm leading-6 text-slate-300">{slide.description}</p>
                    <button onClick={showCampaigns} className="mt-7 rounded-xl bg-white px-6 py-3 text-sm font-black text-[#17213a]">
                      {slide.buttonText} →
                    </button>
                  </div>
                )}
                <div className="absolute -bottom-28 -right-20 h-96 w-96 rounded-full bg-[#f5b800]" />
                {featured && (
                  <div className="absolute bottom-7 right-8 hidden w-52 text-center sm:block">
                    <div className="relative mx-auto h-36 w-36">
                      <ProductVisual product={featured} />
                    </div>
                    <div className="mt-2 rounded-xl bg-white/95 p-3 text-xs font-black text-[#17213a] shadow-xl">
                      {featured.name}
                      {featured.discount > 0 && <span className="mt-1 block text-red-600">%{featured.discount} indirim</span>}
                    </div>
                  </div>
                )}
              </>
            )}

            {heroSlides.length > 1 && (
              <>
                <button
                  aria-label="Önceki slayt"
                  onClick={() => setActiveSlide((safeActiveSlide - 1 + heroSlides.length) % heroSlides.length)}
                  className="absolute left-3 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-xl backdrop-blur hover:bg-white/25"
                >
                  ‹
                </button>
                <button
                  aria-label="Sonraki slayt"
                  onClick={() => setActiveSlide((safeActiveSlide + 1) % heroSlides.length)}
                  className="absolute right-3 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-xl backdrop-blur hover:bg-white/25"
                >
                  ›
                </button>
                <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 gap-2">
                  {heroSlides.map((item, index) => (
                    <button
                      key={item.id}
                      aria-label={`${index + 1}. slayta git`}
                      onClick={() => setActiveSlide(index)}
                      className={`h-2 rounded-full transition-all ${index === safeActiveSlide ? 'w-7 bg-[#f5b800]' : 'w-2 bg-white/50'}`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="grid min-h-[350px] gap-3 lg:min-h-0 lg:grid-rows-[1fr_1fr]">
            {sideBanner ? (
              <div className="relative min-h-40 overflow-hidden rounded-2xl border bg-white">
                <img src={withBasePath(sideBanner.imageUrl)} alt="Yan vitrin afişi" className="h-full w-full object-cover" />
                {sideBanners.length > 1 && (
                  <>
                    <button
                      onClick={() => setActiveSideBanner((safeBannerIndex - 1 + sideBanners.length) % sideBanners.length)}
                      className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl bg-white/90 text-xl text-orange-500 shadow"
                    >
                      ‹
                    </button>
                    <button
                      onClick={() => setActiveSideBanner((safeBannerIndex + 1) % sideBanners.length)}
                      className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl bg-white/90 text-xl text-orange-500 shadow"
                    >
                      ›
                    </button>
                  </>
                )}
              </div>
            ) : (
              <div className="flex min-h-40 items-center justify-center rounded-2xl border border-dashed bg-white p-5 text-center text-xs text-slate-400">
                Admin panelinden yan afiş ekleyin
              </div>
            )}

            {sideProduct ? (
              <div className="relative grid min-h-40 grid-cols-[110px_1fr] overflow-hidden rounded-2xl border-2 border-orange-200 bg-white">
                <div className="relative bg-slate-50">
                  <ProductVisual product={sideProduct} />
                </div>
                <div className="flex min-w-0 flex-col justify-center p-4">
                  <h3 className="line-clamp-2 text-sm font-semibold">{sideProduct.name}</h3>
                  <div className="mt-2">
                    {sideProduct.discount > 0 && (
                      <span className="block text-xs text-slate-400 line-through">{money.format(sideProduct.price / sideProduct.boxCount)}</span>
                    )}
                    <b className="text-xl text-orange-600">
                      {money.format(discountedPrice(sideProduct) / sideProduct.boxCount)} <small className="text-[9px]">/ Adet</small>
                    </b>
                    <span className="block text-[10px] font-semibold text-emerald-600">Koli: {money.format(discountedPrice(sideProduct))}</span>
                  </div>
                  <button onClick={() => addToCart(sideProduct)} className="mt-2 w-fit rounded-lg border border-orange-500 px-3 py-2 text-[10px] font-black text-orange-600">
                    SEPETE EKLE
                  </button>
                </div>
                {sideProducts.length > 1 && (
                  <>
                    <button
                      onClick={() => setActiveSideProduct((safeSideIndex - 1 + sideProducts.length) % sideProducts.length)}
                      className="absolute left-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg bg-white text-xl text-orange-500 shadow"
                    >
                      ‹
                    </button>
                    <button
                      onClick={() => setActiveSideProduct((safeSideIndex + 1) % sideProducts.length)}
                      className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg bg-white text-xl text-orange-500 shadow"
                    >
                      ›
                    </button>
                  </>
                )}
              </div>
            ) : (
              <div className="flex min-h-40 items-center justify-center rounded-2xl border border-dashed bg-white p-5 text-center text-xs text-slate-400">
                Admin panelinden yan ürün ekleyin
              </div>
            )}
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-8">
          <div className="flex items-end justify-between">
            <h2 className="border-b-2 border-orange-500 pb-2 text-2xl font-semibold">Bugünün Yıldız Ürünleri</h2>
            <button onClick={showAllProducts} className="text-sm text-slate-500 hover:text-orange-600">
              Tümünü Gör →
            </button>
          </div>
          {starProducts.length ? (
            <div className="mt-6 flex gap-4 overflow-x-auto pb-4 [scrollbar-width:thin]">
              {starProducts.map((product) => {
                const boxPrice = discountedPrice(product);
                const unitPrice = boxPrice / product.boxCount;
                return (
                  <article key={product.id} className="relative flex w-56 shrink-0 flex-col overflow-hidden rounded-2xl border bg-white shadow-sm">
                    {product.discount > 0 && (
                      <span className="absolute left-0 top-4 z-10 rounded-r-xl bg-orange-500 px-3 py-1.5 text-xs font-black text-white">
                        %{product.discount} İndirim
                      </span>
                    )}
                    <div className="relative mx-3 mt-3 aspect-square rounded-xl bg-slate-50">
                      <ProductVisual product={product} />
                    </div>
                    <div className="flex flex-1 flex-col p-4">
                      <span className="mb-2 rounded bg-amber-50 py-1 text-center text-[10px] font-bold text-amber-700">★ Bugünün Yıldızı</span>
                      <h3 className="line-clamp-2 min-h-10 text-sm font-semibold">{product.name}</h3>
                      <div className="mt-auto pt-3">
                        {product.discount > 0 && (
                          <span className="block text-xs text-slate-400 line-through">{money.format(product.price / product.boxCount)}</span>
                        )}
                        <b className="text-xl text-emerald-600">{money.format(unitPrice)}</b>
                        <span className="text-[10px]"> / Adet</span>
                        <span className="block text-[10px] text-slate-500">Koli: {money.format(boxPrice)}</span>
                        <button
                          onClick={() => addToCart(product)}
                          className="mt-3 w-full rounded-xl border-2 border-orange-500 py-2 text-xs font-black text-orange-600 hover:bg-orange-500 hover:text-white"
                        >
                          + SEPETE EKLE
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="mt-5 rounded-2xl border border-dashed bg-white p-8 text-center text-sm text-slate-500">
              Yönetim panelinden yıldız ürün ekleyin.
            </div>
          )}
        </section>

        <section id="kampanyalar" className="mx-auto max-w-7xl scroll-mt-40 px-4 py-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-black uppercase tracking-widest text-amber-600">Avantajlı koli fiyatları</p>
              <h2 className="mt-1 text-2xl font-black">{category === 'Tümü' ? 'Tüm Ürünler' : `${category} Ürünleri`}</h2>
            </div>
            <span className="text-xs text-slate-500">{filtered.length} ürün gösteriliyor</span>
          </div>

          {products.some((product) => product.campaign) && category === 'Tümü' && (
            <div className="mt-6 rounded-2xl border border-red-100 bg-red-50 p-4">
              <h3 className="font-black text-red-700">🔥 Kampanyadaki Ürünler</h3>
              <div className="mt-3 flex gap-3 overflow-x-auto">
                {products
                  .filter((product) => product.campaign)
                  .map((product) => (
                    <button
                      key={product.id}
                      onClick={() => document.getElementById(`product-${product.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                      className="flex shrink-0 items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-bold shadow-sm"
                    >
                      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center text-2xl">
                        <ProductVisual product={product} compact />
                      </span>
                      {product.name}
                    </button>
                  ))}
              </div>
            </div>
          )}

          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {filtered.map((product) => {
              const boxPrice = discountedPrice(product);
              const unitPrice = boxPrice / product.boxCount;
              return (
                <article
                  id={`product-${product.id}`}
                  key={product.id}
                  className="relative flex scroll-mt-44 flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition hover:shadow-xl"
                >
                  {product.discount > 0 && (
                    <span className="absolute left-2 top-2 z-10 rounded-lg bg-red-500 px-2.5 py-1.5 text-[10px] font-black text-white">
                      %{product.discount} İNDİRİM
                    </span>
                  )}
                  {product.campaign && (
                    <span className="absolute right-2 top-2 z-10 rounded-lg bg-[#17213a] px-2 py-1 text-[9px] font-black text-white">
                      KAMPANYA
                    </span>
                  )}
                  <div className="relative m-3 flex aspect-square items-center justify-center rounded-2xl bg-slate-50 text-6xl sm:text-7xl">
                    <ProductVisual product={product} />
                  </div>
                  <div className="flex flex-1 flex-col px-4 pb-4">
                    <span className="text-[10px] font-black uppercase text-slate-400">
                      {product.category} · {product.subCategory}
                    </span>
                    <h3 className="mt-1 min-h-10 text-xs font-bold leading-5 sm:text-sm">{product.name}</h3>
                    <div className="mt-auto border-t pt-3">
                      <div className="flex items-center justify-between text-[10px] text-slate-500">
                        <span>Koli içi {product.boxCount} adet</span>
                        {product.discount > 0 && <span className="line-through">{money.format(product.price / product.boxCount)}</span>}
                      </div>
                      <div className="mt-1 text-lg font-black text-[#17213a] sm:text-xl">
                        {money.format(unitPrice)} <small className="text-[10px] font-semibold">/ Adet</small>
                      </div>
                      <div className="text-[10px] font-bold text-emerald-600">Koli fiyatı: {money.format(boxPrice)}</div>
                    </div>
                    <button onClick={() => addToCart(product)} className="mt-4 rounded-xl bg-[#f5b800] py-3 text-xs font-black hover:bg-amber-400">
                      SEPETE EKLE
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
          {!filtered.length && (
            <div className="mt-6 rounded-2xl border bg-white p-12 text-center text-sm text-slate-500">
              Aramanızla eşleşen ürün bulunamadı.
            </div>
          )}
        </section>
      </main>

      <footer className="mt-12 bg-[#17213a] text-slate-300">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-3">
          <div>
            <div className="inline-flex rounded-xl bg-white p-3">
              <BrandLogo />
            </div>
            <p className="mt-3 text-xs">İşletmelerin online tedarik noktası.</p>
          </div>
          <div>
            <b className="text-sm text-white">Müşteri Hizmetleri</b>
            <p className="mt-3 text-xs leading-6">
              Siparişlerim
              <br />
              İade İşlemleri
              <br />
              Sıkça Sorulan Sorular
            </p>
          </div>
          <div>
            <b className="text-sm text-white">Güvenli ve hızlı alışveriş</b>
            <p className="mt-3 text-xs leading-6">
              Koli bazlı avantajlar
              <br />
              Hızlı gönderim
              <br />
              Canlı destek
            </p>
          </div>
        </div>
      </footer>

      <div
        className={`fixed bottom-5 right-5 z-50 rounded-xl bg-[#17213a] p-4 text-xs font-bold text-white shadow-2xl transition ${
          toast ? 'opacity-100' : 'pointer-events-none translate-y-3 opacity-0'
        }`}
      >
        ✓ Sepete eklendi
        <br />
        <span className="text-[10px] font-normal text-slate-300">{toast}</span>
      </div>
    </div>
  );
}
