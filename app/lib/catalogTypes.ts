export const CATEGORIES = {
  Gıda: ['Atıştırmalık', 'İçecekler', 'Kahvaltılık', 'Kuru Gıda', 'Konserve & Sos'],
  Temizlik: ['Çamaşır Yıkama', 'Bulaşık Yıkama', 'Ev Temizliği', 'Kağıt Ürünler', 'Haşere Kovucu'],
  Kozmetik: ['Parfüm', 'Makyaj', 'Cilt Bakımı', 'Güneş Bakımı', 'Kolonya'],
  'Kişisel Bakım': ['Saç Bakımı', 'Ağız & Diş Bakımı', 'Duş & Banyo', 'Deodorant', 'Tıraş Ürünleri'],
} as const;

export type Category = keyof typeof CATEGORIES;

export type Product = {
  id: string;
  name: string;
  price: number;
  category: Category;
  subCategory: string;
  boxCount: number;
  icon: string;
  imageUrl?: string;
  discount: number;
  campaign: boolean;
};

export type HeroSettings = {
  badge: string;
  title: string;
  highlightedText: string;
  description: string;
  buttonText: string;
  featuredProductId: string;
};

export type HeroSlide = HeroSettings & {
  id: string;
  imageOnly?: boolean;
  bannerImage?: string;
  bannerPositionX?: number;
  bannerPositionY?: number;
  bannerZoom?: number;
};

export type SideBanner = {
  id: string;
  imageUrl: string;
};

export type StoreSettings = {
  whatsappNumber: string;
  storeName: string;
};

export type CatalogData = {
  products: Product[];
  hero: HeroSettings;
  heroSlides: HeroSlide[];
  sideProductIds: string[];
  sideBanners: SideBanner[];
  starProductIds: string[];
  settings: StoreSettings;
};

export const money = new Intl.NumberFormat('tr-TR', {
  style: 'currency',
  currency: 'TRY',
});

export const discountedPrice = (product: Pick<Product, 'price' | 'discount'>) =>
  product.price * (1 - product.discount / 100);

export const defaultProducts: Product[] = [
  { id: '1', name: 'Filiz Burgu Makarna 500 gr', price: 329.9, category: 'Gıda', subCategory: 'Kuru Gıda', boxCount: 12, icon: '🍝', imageUrl: '', discount: 14, campaign: true },
  { id: '2', name: 'Çaykur Tiryaki Siyah Çay 1 kg', price: 1249, category: 'Gıda', subCategory: 'İçecekler', boxCount: 5, icon: '🍵', discount: 0, campaign: true },
  { id: '3', name: 'Fairy Limon Bulaşık Deterjanı 650 ml', price: 600, category: 'Temizlik', subCategory: 'Bulaşık Yıkama', boxCount: 12, icon: '🍋', discount: 10, campaign: true },
  { id: '4', name: 'Miss Arap Sabunlu Sıvı Deterjan 1.5 L', price: 482.4, category: 'Temizlik', subCategory: 'Çamaşır Yıkama', boxCount: 6, icon: '🧴', discount: 0, campaign: false },
  { id: '5', name: 'Madame Coco Eau de Parfum 50 ml', price: 1794, category: 'Kozmetik', subCategory: 'Parfüm', boxCount: 6, icon: '🌸', discount: 17, campaign: true },
  { id: '6', name: 'Nivea Soft Nemlendirici Krem 200 ml', price: 1074, category: 'Kozmetik', subCategory: 'Cilt Bakımı', boxCount: 6, icon: '✨', discount: 0, campaign: false },
  { id: '7', name: 'Duru Duş Jeli Deniz Mineralleri 450 ml', price: 840, category: 'Kişisel Bakım', subCategory: 'Duş & Banyo', boxCount: 12, icon: '🫧', discount: 15, campaign: true },
  { id: '8', name: 'Colgate Üçlü Etki Diş Macunu 100 ml', price: 1188, category: 'Kişisel Bakım', subCategory: 'Ağız & Diş Bakımı', boxCount: 12, icon: '🦷', discount: 0, campaign: false },
];

export const defaultHero: HeroSettings = {
  badge: 'İŞLETMELERE ÖZEL',
  title: 'Toptan alışverişin',
  highlightedText: 'yeni ve kolay yolu',
  description: 'Gıda, temizlik, kozmetik ve kişisel bakım ürünlerinde koli bazlı avantajlı fiyatlar.',
  buttonText: 'Kampanyaları İncele',
  featuredProductId: '1',
};

export const defaultHeroSlides: HeroSlide[] = [
  { ...defaultHero, id: 'slide-1', imageOnly: false, bannerImage: '', bannerPositionX: 50, bannerPositionY: 50, bannerZoom: 1 },
  {
    id: 'slide-2',
    badge: 'HAFTANIN FIRSATI',
    title: 'Kampanyalı ürünlerde',
    highlightedText: 'işletmelere özel fiyat',
    description: 'Seçili ürünlerde avantajlı koli fiyatlarını ve güncel indirimleri kaçırmayın.',
    buttonText: 'Fırsatları Gör',
    featuredProductId: '5',
    imageOnly: false,
    bannerImage: '',
    bannerPositionX: 50,
    bannerPositionY: 50,
    bannerZoom: 1,
  },
];

export const defaultSettings: StoreSettings = {
  whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '905555555555',
  storeName: 'Toptancım',
};

export const defaultCatalogData: CatalogData = {
  products: defaultProducts,
  hero: defaultHero,
  heroSlides: defaultHeroSlides,
  sideProductIds: ['3', '5', '7'],
  sideBanners: [],
  starProductIds: ['1', '3', '5', '7'],
  settings: defaultSettings,
};
