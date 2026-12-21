export type PricedItem = {
  id: string;
  name: string;
  price: number;
  quantity: number;
};

export const money = new Intl.NumberFormat('tr-TR', {
  style: 'currency',
  currency: 'TRY',
});

export function toKurus(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round(amount * 100);
}

export function fromKurus(kurus: number): number {
  if (!Number.isFinite(kurus)) return 0;
  return Math.round(kurus) / 100;
}

export function calculateDiscountedPrice(price: number, discount = 0): number {
  if (!Number.isFinite(price) || price <= 0) return 0;
  const safeDiscount = Number.isFinite(discount) ? Math.min(99, Math.max(0, discount)) : 0;
  const priceKurus = toKurus(price);
  const discountedKurus = Math.round((priceKurus * (100 - safeDiscount)) / 100);
  return fromKurus(discountedKurus);
}

export function calculateLineTotal(price: number, quantity: number): number {
  if (!Number.isFinite(price) || price < 0 || !Number.isInteger(quantity) || quantity <= 0) {
    return 0;
  }
  return fromKurus(toKurus(price) * quantity);
}

export function calculateCartTotal(items: Array<Pick<PricedItem, 'price' | 'quantity'>>): number {
  const totalKurus = items.reduce((sum, item) => {
    if (!Number.isFinite(item.price) || item.price < 0 || !Number.isInteger(item.quantity) || item.quantity <= 0) {
      return sum;
    }
    return sum + toKurus(item.price) * item.quantity;
  }, 0);
  return fromKurus(totalKurus);
}

export type CatalogPriceSource = {
  id: string;
  name: string;
  price: number;
  discount: number;
};

export function resolveAuthoritativeCartItems(
  items: PricedItem[],
  catalogProducts: CatalogPriceSource[]
): PricedItem[] {
  const catalogMap = new Map(catalogProducts.map((p) => [p.id, p]));
  return items.map((item) => {
    const authoritative = catalogMap.get(item.id);
    if (!authoritative) return item;
    return {
      ...item,
      name: authoritative.name,
      price: calculateDiscountedPrice(authoritative.price, authoritative.discount),
    };
  });
}

export function buildWhatsAppOrderMessage(params: {
  storeName: string;
  items: PricedItem[];
  catalogProducts?: CatalogPriceSource[];
  companyName?: string;
  contactPhone?: string;
  orderNote?: string;
}): string {
  const { storeName, items, catalogProducts, companyName = '', contactPhone = '', orderNote = '' } = params;
  const resolvedItems = catalogProducts?.length
    ? resolveAuthoritativeCartItems(items, catalogProducts)
    : items;

  let message = `Merhaba ${storeName}, toptan sitenizden yeni bir sipariş oluşturmak istiyorum:\n\n`;

  if (companyName.trim() || contactPhone.trim()) {
    message += `*Müşteri Bilgileri*\n`;
    if (companyName.trim()) message += `Firma / İşletme: ${companyName.trim()}\n`;
    if (contactPhone.trim()) message += `İletişim: ${contactPhone.trim()}\n`;
    message += `\n`;
  }

  resolvedItems.forEach((item, index) => {
    const lineTotal = calculateLineTotal(item.price, item.quantity);
    message += `${index + 1}. ${item.name}\n`;
    message += `Miktar: ${item.quantity} koli\n`;
    message += `Ara Toplam: ${money.format(lineTotal)}\n\n`;
  });

  message += `-------------------\n`;
  message += `*Genel Toplam: ${money.format(calculateCartTotal(resolvedItems))}*\n`;
  if (orderNote.trim()) {
    message += `Not: ${orderNote.trim()}\n`;
  }
  message += `\nTeyit için dönüş yapmanızı rica ederim.`;

  return message;
}
