import { useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Minus,
  Plus,
  ShoppingBag,
  Star,
  Store,
  X,
} from 'lucide-react';
import {
  HARDWARE_STORES,
  STORE_CATEGORIES,
  STORE_PRODUCTS,
} from '../../siyanati/mockData.ts';
import {
  TAX_LABEL,
  TAX_RATE,
  formatSar,
  type CartItem,
  type StoreCategoryId,
  type StoreProduct,
} from '../../siyanati/types.ts';
import { STORE_CATEGORY_ICONS } from './ServiceIcons.tsx';

interface StoresMarketplaceViewProps {
  initialCategory?: StoreCategoryId | 'all';
  cart: CartItem[];
  onAddToCart: (product: StoreProduct) => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onCheckout: () => void;
  onBack: () => void;
  onToast: (msg: string) => void;
}

export function StoresMarketplaceView({
  initialCategory = 'all',
  cart,
  onAddToCart,
  onUpdateQty,
  onCheckout,
  onBack,
  onToast,
}: StoresMarketplaceViewProps) {
  const [selectedCat, setSelectedCat] = useState<StoreCategoryId | 'all'>(initialCategory);
  const [cartOpen, setCartOpen] = useState(false);

  const filteredStores =
    selectedCat === 'all'
      ? HARDWARE_STORES
      : HARDWARE_STORES.filter((s) => s.categoryId === selectedCat);
  const filteredProducts =
    selectedCat === 'all'
      ? STORE_PRODUCTS
      : STORE_PRODUCTS.filter((p) => p.categoryId === selectedCat);

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const vat = Number((subtotal * TAX_RATE).toFixed(2));
  const total = Number((subtotal + vat).toFixed(2));

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-28 space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1A365D] hover:text-[#800020] cursor-pointer"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>العودة للرئيسية</span>
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#241016]">
            المحلات والمعارض
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="h-11 px-5 rounded-xl bg-[#1A365D] hover:bg-[#132947] text-white font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer tabular-nums"
        >
          <ShoppingBag className="h-4 w-4" />
          <span>سلة المواد ({cartCount})</span>
        </button>
      </div>

      {/* Category Filters */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => setSelectedCat('all')}
          className={`h-10 px-4 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
            selectedCat === 'all'
              ? 'bg-[#800020] text-white border-[#800020]'
              : 'bg-white text-[#241016] border-[#EFE3E6] hover:border-[#800020]/40'
          }`}
        >
          جميع الأقسام
        </button>
        {STORE_CATEGORIES.map((cat) => {
          const Icon = STORE_CATEGORY_ICONS[cat.id];
          const active = selectedCat === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCat(cat.id)}
              className={`h-10 px-4 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#800020] text-white border-[#800020]'
                  : 'bg-white text-[#241016] border-[#EFE3E6] hover:border-[#800020]/40'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{cat.nameAr}</span>
            </button>
          );
        })}
      </div>

      {/* Featured Stores */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-extrabold text-[#241016]">
          المعارض المعتمدة ({filteredStores.length})
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredStores.map((st) => (
            <div
              key={st.id}
              className="bg-white rounded-2xl border border-[#EFE3E6] p-4 flex items-center gap-3.5"
            >
              <span className="h-12 w-12 rounded-xl bg-[#1A365D] text-white flex items-center justify-center shrink-0">
                <Store className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <h3 className="font-display text-sm font-extrabold text-[#241016] truncate">
                    {st.nameAr}
                  </h3>
                  {st.verified && <BadgeCheck className="h-4 w-4 text-[#1A365D] shrink-0" />}
                </div>
                <p className="text-xs text-[#6E565D] truncate">
                  {st.district} · توصيل {st.deliveryTime}
                </p>
                <p className="text-xs text-[#241016] font-bold inline-flex items-center gap-1 tabular-nums">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  <span>{st.rating.toFixed(1)}</span>
                  <span className="text-[#6E565D] font-normal">({st.reviewsCount})</span>
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Products */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-extrabold text-[#241016]">
          المنتجات ومستلزمات الصيانة ({filteredProducts.length})
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredProducts.map((product) => {
            const Icon = STORE_CATEGORY_ICONS[product.categoryId];
            return (
              <div
                key={product.id}
                className="bg-white rounded-2xl border border-[#EFE3E6] p-4 flex flex-col justify-between gap-4 hover:border-[#800020]/35 transition-colors"
              >
                <div className="space-y-3">
                  <div className="h-24 rounded-xl bg-gradient-to-br from-[#F5E6E8] to-[#FBF8F9] flex items-center justify-center text-[#800020]">
                    <Icon className="h-9 w-9" strokeWidth={1.6} />
                  </div>
                  <div className="space-y-1">
                    <p className="text-[11px] font-bold text-[#800020]">
                      {product.brand} · {product.unit}
                    </p>
                    <h3 className="font-display text-sm font-extrabold text-[#241016] leading-snug">
                      {product.nameAr}
                    </h3>
                    <p className="text-[11px] text-[#6E565D]">{product.storeName}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EFE3E6]">
                  <span className="font-display text-base font-extrabold text-[#4A0714] tabular-nums">
                    {formatSar(product.price)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onAddToCart(product);
                      onToast(`تمت إضافة "${product.nameAr}" إلى السلة`);
                    }}
                    className="h-9 px-3.5 rounded-lg bg-[#800020] hover:bg-[#6B0E23] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>إضافة</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Cart Drawer */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#241016]/55 flex justify-end animate-fade-in"
          onClick={() => setCartOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl animate-slide-in-right"
          >
            <div className="px-5 py-4 border-b border-[#EFE3E6] flex items-center justify-between">
              <h2 className="font-display text-lg font-extrabold text-[#241016]">
                سلة المواد ({cartCount})
              </h2>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="h-9 w-9 rounded-lg text-[#6E565D] hover:bg-[#F5E6E8] flex items-center justify-center cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {cart.length === 0 ? (
                <p className="py-12 text-center text-sm text-[#6E565D]">
                  سلة المواد فارغة حالياً. أضف مستلزمات الصيانة من القائمة.
                </p>
              ) : (
                cart.map((item) => (
                  <div
                    key={item.productId}
                    className="rounded-xl border border-[#EFE3E6] p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#241016] truncate">{item.nameAr}</p>
                      <p className="text-xs text-[#6E565D] tabular-nums">
                        {formatSar(item.price)} / {item.unit}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.productId, -1)}
                        className="h-8 w-8 rounded-lg bg-[#F5E6E8] text-[#4A0714] flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="text-sm font-bold w-5 text-center tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.productId, 1)}
                        className="h-8 w-8 rounded-lg bg-[#800020] text-white flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && (
              <div className="p-5 border-t border-[#EFE3E6] space-y-3 bg-[#FBF8F9]">
                <div className="space-y-1 text-xs sm:text-sm tabular-nums">
                  <div className="flex justify-between text-[#6E565D]">
                    <span>المجموع</span>
                    <span>{formatSar(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-[#6E565D]">
                    <span>{TAX_LABEL}</span>
                    <span>{formatSar(vat)}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[#EFE3E6] font-display text-base font-extrabold text-[#4A0714]">
                    <span>الإجمالي</span>
                    <span>{formatSar(total)}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onCheckout();
                    setCartOpen(false);
                    onToast('تم إرسال طلب المواد بنجاح وإضافته إلى الطلبات');
                  }}
                  className="w-full h-12 rounded-xl bg-[#800020] hover:bg-[#6B0E23] text-white font-display font-bold text-sm cursor-pointer"
                >
                  تأكيد طلب المواد
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
