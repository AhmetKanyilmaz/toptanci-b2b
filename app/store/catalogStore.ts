import { create } from 'zustand';
import initialCatalog from '../../data/catalog.json';
import { IS_STATIC_DEMO } from '../lib/demoClient';
import {
  CATEGORIES,
  CatalogData,
  Category,
  defaultCatalogData,
  defaultHero,
  discountedPrice,
  HeroSettings,
  HeroSlide,
  money,
  Product,
  SideBanner,
  StoreSettings,
} from '../lib/catalogTypes';

export { CATEGORIES, discountedPrice, money };
export type { Category, HeroSettings, HeroSlide, Product, SideBanner, StoreSettings };

type CatalogState = CatalogData & {
  loaded: boolean;
  loading: boolean;
  loadCatalog: () => Promise<void>;
  addProduct: (product: Omit<Product, 'id'>) => void;
  updateProduct: (id: string, updates: Partial<Omit<Product, 'id'>>) => void;
  removeProduct: (id: string) => void;
  updateHero: (settings: Partial<HeroSettings>) => void;
  addHeroSlide: () => void;
  updateHeroSlide: (id: string, updates: Partial<Omit<HeroSlide, 'id'>>) => void;
  removeHeroSlide: (id: string) => void;
  moveHeroSlide: (id: string, direction: -1 | 1) => void;
  addSideProduct: (id: string) => void;
  removeSideProduct: (id: string) => void;
  moveSideProduct: (id: string, direction: -1 | 1) => void;
  addSideBanner: (imageUrl: string) => void;
  removeSideBanner: (id: string) => void;
  moveSideBanner: (id: string, direction: -1 | 1) => void;
  addStarProduct: (id: string) => void;
  removeStarProduct: (id: string) => void;
  moveStarProduct: (id: string, direction: -1 | 1) => void;
  updateSettings: (settings: Partial<StoreSettings>) => void;
};

const createProductId = () => `product-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

function extractCatalogPayload(state: CatalogState): CatalogData {
  return {
    products: state.products,
    hero: state.hero,
    heroSlides: state.heroSlides,
    sideProductIds: state.sideProductIds,
    sideBanners: state.sideBanners,
    starProductIds: state.starProductIds,
    settings: state.settings,
  };
}

const STATIC_CATALOG_KEY = 'toptancim-static-catalog-v1';

async function persistCatalogToServer(data: CatalogData) {
  if (IS_STATIC_DEMO) {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STATIC_CATALOG_KEY, JSON.stringify(data));
    }
    return;
  }
  try {
    await fetch('/api/catalog', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  } catch {
    // Network errors are handled gracefully; local UI state stays responsive.
  }
}

function moveItem<T>(items: T[], index: number, direction: -1 | 1): T[] | null {
  const nextIndex = index + direction;
  if (index < 0 || nextIndex < 0 || nextIndex >= items.length) return null;
  const copy = [...items];
  [copy[index], copy[nextIndex]] = [copy[nextIndex], copy[index]];
  return copy;
}

export const useCatalogStore = create<CatalogState>((set, get) => {
  const mutateAndSync = (updater: (state: CatalogState) => Partial<CatalogState>) => {
    set((state) => updater(state));
    void persistCatalogToServer(extractCatalogPayload(get()));
  };

  return {
    ...defaultCatalogData,
    loaded: false,
    loading: false,
    loadCatalog: async () => {
      if (get().loading) return;
      set({ loading: true });
      if (IS_STATIC_DEMO) {
        try {
          const raw = typeof window !== 'undefined' ? window.localStorage.getItem(STATIC_CATALOG_KEY) : null;
          const data = raw ? (JSON.parse(raw) as CatalogData) : (initialCatalog as CatalogData);
          set({ ...data, loaded: true, loading: false });
          return;
        } catch {
          set({ ...(initialCatalog as CatalogData), loaded: true, loading: false });
          return;
        }
      }
      try {
        const res = await fetch('/api/catalog', { cache: 'no-store' });
        if (res.ok) {
          const data = (await res.json()) as CatalogData;
          set({ ...data, loaded: true, loading: false });
          return;
        }
      } catch {
        // Fallback to default catalog data if API is temporarily unreachable.
      }
      set({ loaded: true, loading: false });
    },
    addProduct: (product) =>
      mutateAndSync((state) => ({
        products: [...state.products, { ...product, id: createProductId() }],
      })),
    updateProduct: (id, updates) =>
      mutateAndSync((state) => ({
        products: state.products.map((product) => (product.id === id ? { ...product, ...updates } : product)),
      })),
    removeProduct: (id) =>
      mutateAndSync((state) => ({
        products: state.products.filter((product) => product.id !== id),
        sideProductIds: state.sideProductIds.filter((productId) => productId !== id),
        starProductIds: state.starProductIds.filter((productId) => productId !== id),
        hero: state.hero.featuredProductId === id ? { ...state.hero, featuredProductId: '' } : state.hero,
        heroSlides: state.heroSlides.map((slide) =>
          slide.featuredProductId === id ? { ...slide, featuredProductId: '' } : slide
        ),
      })),
    updateHero: (settings) =>
      mutateAndSync((state) => ({
        hero: { ...state.hero, ...settings },
      })),
    addHeroSlide: () =>
      mutateAndSync((state) => ({
        heroSlides: [
          ...state.heroSlides,
          {
            ...defaultHero,
            id: createProductId(),
            badge: 'YENİ KAMPANYA',
            featuredProductId: '',
            imageOnly: false,
            bannerImage: '',
            bannerPositionX: 50,
            bannerPositionY: 50,
            bannerZoom: 1,
          },
        ],
      })),
    updateHeroSlide: (id, updates) =>
      mutateAndSync((state) => ({
        heroSlides: state.heroSlides.map((slide) => (slide.id === id ? { ...slide, ...updates } : slide)),
      })),
    removeHeroSlide: (id) =>
      mutateAndSync((state) => ({
        heroSlides: state.heroSlides.length > 1 ? state.heroSlides.filter((slide) => slide.id !== id) : state.heroSlides,
      })),
    moveHeroSlide: (id, direction) =>
      mutateAndSync((state) => {
        const next = moveItem(
          state.heroSlides,
          state.heroSlides.findIndex((slide) => slide.id === id),
          direction
        );
        return next ? { heroSlides: next } : {};
      }),
    addSideProduct: (id) =>
      mutateAndSync((state) => ({
        sideProductIds: state.sideProductIds.includes(id) ? state.sideProductIds : [...state.sideProductIds, id],
      })),
    removeSideProduct: (id) =>
      mutateAndSync((state) => ({
        sideProductIds: state.sideProductIds.filter((productId) => productId !== id),
      })),
    moveSideProduct: (id, direction) =>
      mutateAndSync((state) => {
        const next = moveItem(state.sideProductIds, state.sideProductIds.indexOf(id), direction);
        return next ? { sideProductIds: next } : {};
      }),
    addSideBanner: (imageUrl) =>
      mutateAndSync((state) => ({
        sideBanners: [...state.sideBanners, { id: createProductId(), imageUrl }],
      })),
    removeSideBanner: (id) =>
      mutateAndSync((state) => ({
        sideBanners: state.sideBanners.filter((banner) => banner.id !== id),
      })),
    moveSideBanner: (id, direction) =>
      mutateAndSync((state) => {
        const next = moveItem(
          state.sideBanners,
          state.sideBanners.findIndex((banner) => banner.id === id),
          direction
        );
        return next ? { sideBanners: next } : {};
      }),
    addStarProduct: (id) =>
      mutateAndSync((state) => ({
        starProductIds: state.starProductIds.includes(id) ? state.starProductIds : [...state.starProductIds, id],
      })),
    removeStarProduct: (id) =>
      mutateAndSync((state) => ({
        starProductIds: state.starProductIds.filter((productId) => productId !== id),
      })),
    moveStarProduct: (id, direction) =>
      mutateAndSync((state) => {
        const next = moveItem(state.starProductIds, state.starProductIds.indexOf(id), direction);
        return next ? { starProductIds: next } : {};
      }),
    updateSettings: (settings) =>
      mutateAndSync((state) => ({
        settings: { ...state.settings, ...settings },
      })),
  };
});
