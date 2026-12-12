'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import BrandLogo from '../components/BrandLogo';
import { useCartStore } from '../store/cartStore';
import { money, useCatalogStore } from '../store/catalogStore';

export default function CartPage() {
  const { items, updateQuantity, removeItem, clearCart, totalPrice } = useCartStore();
  const settings = useCatalogStore((state) => state.settings);
  const loadCatalog = useCatalogStore((state) => state.loadCatalog);

  const [companyName, setCompanyName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [orderNote, setOrderNote] = useState('');

  useEffect(() => {
    void useCartStore.persist.rehydrate();
    void loadCatalog();
  }, [loadCatalog]);

  const sendToWhatsApp = () => {
    if (items.length === 0) return;

    const phoneNumber = (settings.whatsappNumber || '905555555555').replace(/\D/g, '');
    let message = `Merhaba ${settings.storeName}, toptan sitenizden yeni bir sipariş oluşturmak istiyorum:\n\n`;

    if (companyName.trim() || contactPhone.trim()) {
      message += `*Müşteri Bilgileri*\n`;
      if (companyName.trim()) message += `Firma / İşletme: ${companyName.trim()}\n`;
      if (contactPhone.trim()) message += `İletişim: ${contactPhone.trim()}\n`;
      message += `\n`;
    }

    items.forEach((item, index) => {
      message += `${index + 1}. ${item.name}\n`;
      message += `Miktar: ${item.quantity} koli\n`;
      message += `Ara Toplam: ${money.format(item.price * item.quantity)}\n\n`;
    });

    message += `-------------------\n`;
    message += `*Genel Toplam: ${money.format(totalPrice())}*\n`;
    if (orderNote.trim()) {
      message += `Not: ${orderNote.trim()}\n`;
    }
    message += `\nTeyit için dönüş yapmanızı rica ederim.`;

    const encodedMessage = encodeURIComponent(message);
    const whatsappUrl = `https://wa.me/${phoneNumber}?text=${encodedMessage}`;

    clearCart();
    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_#fff8e8_0%,_#f8fafc_45%,_#f1f5f9_100%)] text-slate-800">
      <header className="sticky top-0 z-50 border-b border-slate-200/70 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" aria-label="Toptancım ana sayfa">
            <BrandLogo compact />
          </Link>
          <Link
            href="/"
            className="rounded-full border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-700 transition hover:bg-amber-100"
          >
            ← Alışverişe Dön
          </Link>
        </div>
      </header>

      <main className="mx-auto flex max-w-7xl flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-amber-600">Özel Teklif</p>
            <h1 className="text-3xl font-black text-slate-900 sm:text-4xl">Sepetim</h1>
            <p className="mt-2 text-sm text-slate-500 sm:text-base">
              Siparişlerini hızlıca gözden geçir, WhatsApp üzerinden tamamla.
            </p>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
            {items.length} ürün • Toplam {money.format(totalPrice())}
          </div>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 items-center justify-center">
            <div className="w-full max-w-xl rounded-[28px] border border-slate-200 bg-white p-8 text-center shadow-[0_20px_60px_-20px_rgba(15,23,42,0.25)]">
              <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-3xl">🛒</div>
              <h2 className="text-xl font-black text-slate-900">Sepetiniz şu anda boş</h2>
              <p className="mt-3 text-sm leading-6 text-slate-500">
                İster ürünleri inceleyip, isterseniz ana sayfadan devam ederek siparişe başlayabilirsiniz.
              </p>
              <Link
                href="/"
                className="mt-6 inline-flex rounded-full bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                Alışverişe Başla
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 xl:grid-cols-[1.4fr_0.7fr]">
            <section className="rounded-[28px] border border-slate-200 bg-white p-3 shadow-[0_20px_60px_-20px_rgba(15,23,42,0.2)] sm:p-4">
              <div className="mb-3 flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3">
                <div>
                  <h2 className="text-base font-black text-slate-900">Sepet İçeriği</h2>
                  <p className="text-xs text-slate-500">Ürünleri inceleyip istediğin koli adedini değiştirebilirsin.</p>
                </div>
                <button
                  onClick={clearCart}
                  className="rounded-full border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                >
                  Sepeti Temizle
                </button>
              </div>

              <ul className="space-y-3">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-amber-300 hover:bg-white"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <h3 className="text-base font-black text-slate-900">{item.name}</h3>
                        <p className="mt-1 text-sm text-slate-500">
                          Koli fiyatı: <span className="font-semibold text-slate-700">{money.format(item.price)}</span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                        <div className="flex items-center rounded-full bg-white p-1 text-sm font-semibold text-slate-700 shadow-sm">
                          <button
                            aria-label={`${item.name} adedini azalt`}
                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                            className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-slate-100"
                          >
                            −
                          </button>
                          <span className="min-w-16 px-2 text-center">{item.quantity} koli</span>
                          <button
                            aria-label={`${item.name} adedini artır`}
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                            className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-slate-100"
                          >
                            +
                          </button>
                        </div>
                        <div className="min-w-[100px] text-right">
                          <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Ara toplam</p>
                          <p className="text-lg font-black text-slate-900">{money.format(item.price * item.quantity)}</p>
                        </div>
                        <button
                          onClick={() => removeItem(item.id)}
                          className="rounded-full bg-red-50 px-3 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-100"
                          title="Ürünü Sil"
                        >
                          Kaldır
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <aside className="rounded-[28px] border border-amber-200 bg-white p-5 shadow-[0_20px_60px_-20px_rgba(15,23,42,0.2)] sm:p-6">
              <div className="rounded-2xl bg-slate-900 p-5 text-white">
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-amber-300">Sipariş Özeti</p>
                <div className="mt-4 flex items-end justify-between">
                  <div>
                    <p className="text-sm text-slate-300">Toplam tutar</p>
                    <p className="text-3xl font-black">{money.format(totalPrice())}</p>
                  </div>
                  <div className="rounded-full bg-white/10 px-3 py-2 text-xs font-semibold">Hızlı sipariş</div>
                </div>
              </div>

              <div className="mt-4 space-y-3">
                <input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="input"
                  placeholder="İşletme / Firma Adı (Opsiyonel)"
                />
                <input
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="input"
                  placeholder="İletişim Telefonu (Opsiyonel)"
                />
                <textarea
                  value={orderNote}
                  onChange={(e) => setOrderNote(e.target.value)}
                  className="input min-h-20"
                  placeholder="Teslimat veya sipariş notunuz (Opsiyonel)"
                />
              </div>

              <button
                onClick={sendToWhatsApp}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-4 text-sm font-black text-white transition hover:bg-emerald-600"
              >
                <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                </svg>
                WhatsApp&apos;tan Sipariş Ver
              </button>

              <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-600">
                <p className="font-semibold text-slate-800">Nasıl çalışır?</p>
                <p className="mt-2">Seçtiğin ürünler WhatsApp üzerinden bize iletilir. Sipariş onayı sonrası sizlere dönüş yapılır.</p>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
