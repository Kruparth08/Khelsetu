import { useMemo, useState } from 'react';
import { Alert, EmptyState, Modal } from '../components/UI.jsx';
import { DUMMY_PRODUCTS, STORE_CATEGORIES } from '../data/dummyProducts.js';

export default function StorePage({
  cart,
  setCart,
  wishlist,
  setWishlist,
  cartOpen,
  setCartOpen,
  wishlistOpen,
  setWishlistOpen,
}) {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('featured');
  const [detailProduct, setDetailProduct] = useState(null);
  const [promoCode, setPromoCode] = useState('');
  const [appliedPromo, setAppliedPromo] = useState(false);
  const [orderNotice, setOrderNotice] = useState('');

  const filteredProducts = useMemo(() => {
    const list = DUMMY_PRODUCTS.filter((p) => {
      const matchCat = selectedCategory === 'All' || p.category === selectedCategory;
      const matchSearch =
        !searchQuery.trim() ||
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.brand.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.category.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCat && matchSearch;
    });

    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [selectedCategory, searchQuery, sortBy]);

  function addToCart(product, qty = 1) {
    setCart((prev) => {
      const existing = prev.find((item) => item.product_id === product.product_id);
      if (existing) {
        return prev.map((item) =>
          item.product_id === product.product_id
            ? { ...item, quantity: Math.min(product.stock, item.quantity + qty) }
            : item
        );
      }
      return [...prev, { ...product, quantity: qty }];
    });
    setOrderNotice(`Added "${product.name}" to cart.`);
  }

  function updateCartQty(productId, delta) {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product_id === productId ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  }

  function removeFromCart(productId) {
    setCart((prev) => prev.filter((item) => item.product_id !== productId));
  }

  function toggleWishlist(product) {
    setWishlist((prev) => {
      const exists = prev.some((w) => w.product_id === product.product_id);
      if (exists) return prev.filter((w) => w.product_id !== product.product_id);
      return [...prev, product];
    });
  }

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const discount = appliedPromo ? Math.round(subtotal * 0.1) : 0;
  const shipping = subtotal === 0 || subtotal >= 2000 ? 0 : 99;
  const total = Math.max(0, subtotal - discount + shipping);

  function handleApplyPromo(e) {
    e.preventDefault();
    if (promoCode.trim().toUpperCase() === 'KHEL10') {
      setAppliedPromo(true);
      setOrderNotice('Promo code KHEL10 applied (10% off)!');
    } else {
      setAppliedPromo(false);
      setOrderNotice('Invalid promo code. Try KHEL10 for 10% off.');
    }
  }

  function handleCheckout() {
    if (cart.length === 0) return;
    setCart([]);
    setAppliedPromo(false);
    setPromoCode('');
    setCartOpen(false);
    setOrderNotice(`Demo order placed successfully! Total paid: ₹${total.toLocaleString()}.`);
  }

  function scrollTo(id) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <div className="space-y-10 pb-12">
      {orderNotice && (
        <Alert type="success" message={orderNotice} onClose={() => setOrderNotice('')} />
      )}

      {/* Store Hero */}
      <section
        id="store-hero"
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-orange-600 px-6 py-12 text-white shadow-xl md:px-12 md:py-14"
      >
        <div className="max-w-3xl space-y-4">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-orange-200 backdrop-blur">
            KhelSetu Official Sports E-Store • Demo Preview
          </span>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">
            Pro-Grade Gear for Every Athlete &amp; Tournament
          </h1>
          <p className="max-w-2xl text-sm text-indigo-100 sm:text-base">
            Shop running shoes, English willow bats, turf footballs, carbon badminton rackets, and hydration gear. Use code <span className="font-mono font-bold text-orange-300">KHEL10</span> for 10% off!
          </p>

          <div className="mt-5 grid grid-cols-1 gap-2.5 rounded-2xl bg-white p-2.5 text-slate-900 shadow-lg sm:grid-cols-4">
            <input
              placeholder="Search shoes, bat, football, racket..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-orange-500 focus:outline-none sm:col-span-3"
            />
            <button
              onClick={() => scrollTo('store-products')}
              className="rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-orange-500"
            >
              Shop Gear
            </button>
          </div>
        </div>
      </section>

      {/* Store Categories */}
      <section id="store-categories" className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-orange-600">Shop by Category</p>
            <h2 className="text-2xl font-extrabold text-slate-900">Sports Equipment &amp; Apparel</h2>
          </div>
          {selectedCategory !== 'All' && (
            <button
              onClick={() => setSelectedCategory('All')}
              className="text-xs font-bold text-orange-600 hover:underline"
            >
              Show All Products
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {STORE_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.name;
            return (
              <button
                key={cat.name}
                onClick={() => {
                  setSelectedCategory(active ? 'All' : cat.name);
                  scrollTo('store-products');
                }}
                className={`rounded-2xl border p-4 text-left transition ${
                  active
                    ? 'border-orange-500 bg-orange-50 shadow-md'
                    : 'border-slate-200 bg-white shadow-sm hover:border-orange-300'
                }`}
              >
                <h3 className="text-sm font-extrabold text-slate-900">{cat.name}</h3>
                <p className="mt-1 text-xs text-slate-500">{cat.tagline}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Products Grid */}
      <section id="store-products" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {['All', ...STORE_CATEGORIES.map((c) => c.name)].map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  selectedCategory === cat
                    ? 'bg-orange-600 text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
        </div>

        {filteredProducts.length === 0 ? (
          <EmptyState title="No products found" description="Try clearing your search or selecting another category." />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {filteredProducts.map((p) => {
              const wished = wishlist.some((w) => w.product_id === p.product_id);
              const discountPct = Math.round(((p.mrp - p.price) / p.mrp) * 100);
              return (
                <div
                  key={p.product_id}
                  className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg"
                >
                  <div className="relative flex h-36 flex-col justify-between bg-gradient-to-br from-slate-100 to-orange-50 p-4">
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-orange-600 px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                        {p.badge}
                      </span>
                      <button
                        onClick={() => toggleWishlist(p)}
                        title={wished ? 'Remove from Wishlist' : 'Add to Wishlist'}
                        className={`rounded-full px-2.5 py-1 text-xs font-bold transition ${
                          wished ? 'bg-rose-100 text-rose-600' : 'bg-white text-slate-500 hover:text-rose-600'
                        }`}
                      >
                        {wished ? '♥ Saved' : '♡ Save'}
                      </button>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-indigo-700">{p.brand}</span>
                      <span className="rounded bg-white px-2 py-0.5 font-semibold text-amber-600">
                        ★ {p.rating}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{p.category}</p>
                      <h3 className="mt-0.5 text-sm font-bold text-slate-900">{p.name}</h3>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-500">{p.description}</p>
                    </div>

                    <div className="space-y-2 border-t border-slate-100 pt-3">
                      <div className="flex items-baseline justify-between">
                        <div>
                          <span className="text-base font-extrabold text-slate-900">₹{p.price.toLocaleString()}</span>
                          <span className="ml-1.5 text-xs text-slate-400 line-through">₹{p.mrp.toLocaleString()}</span>
                        </div>
                        <span className="text-xs font-bold text-emerald-600">{discountPct}% off</span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => setDetailProduct(p)}
                          className="rounded-xl border border-slate-300 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          Details
                        </button>
                        <button
                          onClick={() => addToCart(p, 1)}
                          className="rounded-xl bg-orange-600 py-2 text-xs font-bold text-white hover:bg-orange-500"
                        >
                          Add to Cart
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Deals Banner */}
      <section
        id="store-deals"
        className="flex flex-col items-center justify-between gap-4 rounded-3xl border border-indigo-200 bg-gradient-to-r from-indigo-50 to-orange-50 p-7 md:flex-row"
      >
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">Limited Store Offer</span>
          <h3 className="mt-1 text-xl font-extrabold text-slate-900">
            Free Shipping on Orders Above ₹2,000 + Extra 10% Off
          </h3>
          <p className="text-xs text-slate-600">
            Apply coupon <span className="font-mono font-bold text-orange-600">KHEL10</span> inside your shopping cart.
          </p>
        </div>
        <button
          onClick={() => setCartOpen(true)}
          className="rounded-xl bg-indigo-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-indigo-600"
        >
          Open Cart ({cart.reduce((s, i) => s + i.quantity, 0)})
        </button>
      </section>

      {/* Product Details Modal */}
      <Modal open={Boolean(detailProduct)} title={detailProduct?.name || ''} onClose={() => setDetailProduct(null)}>
        {detailProduct && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700">
                {detailProduct.brand} • {detailProduct.category}
              </span>
              <span className="text-xs font-semibold text-emerald-700">
                In Stock ({detailProduct.stock} units)
              </span>
            </div>
            <p className="text-slate-700">{detailProduct.description}</p>
            <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-3">
              {Object.entries(detailProduct.specs).map(([k, v]) => (
                <div key={k}>
                  <span className="block text-slate-500">{k}</span>
                  <span className="font-bold text-slate-900">{v}</span>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 pt-4">
              <div>
                <span className="text-2xl font-extrabold text-slate-900">₹{detailProduct.price.toLocaleString()}</span>
                <span className="ml-2 text-sm text-slate-400 line-through">₹{detailProduct.mrp.toLocaleString()}</span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => toggleWishlist(detailProduct)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  {wishlist.some((w) => w.product_id === detailProduct.product_id) ? 'Saved in Wishlist' : 'Save to Wishlist'}
                </button>
                <button
                  onClick={() => {
                    addToCart(detailProduct, 1);
                    setDetailProduct(null);
                  }}
                  className="rounded-xl bg-orange-600 px-5 py-2 text-xs font-bold text-white hover:bg-orange-500"
                >
                  Add to Cart
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Shopping Cart Modal */}
      <Modal open={cartOpen} title={`Shopping Cart (${cart.reduce((s, i) => s + i.quantity, 0)} items)`} onClose={() => setCartOpen(false)}>
        {cart.length === 0 ? (
          <EmptyState title="Your cart is empty" description="Add sports gear from the store to get started." />
        ) : (
          <div className="space-y-4">
            <div className="space-y-2.5">
              {cart.map((item) => (
                <div key={item.product_id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-slate-900">{item.name}</p>
                    <p className="text-slate-500">₹{item.price.toLocaleString()} each</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => updateCartQty(item.product_id, -1)} className="h-7 w-7 rounded-lg border border-slate-300 bg-white font-bold">
                      -
                    </button>
                    <span className="w-5 text-center font-bold">{item.quantity}</span>
                    <button onClick={() => updateCartQty(item.product_id, 1)} className="h-7 w-7 rounded-lg border border-slate-300 bg-white font-bold">
                      +
                    </button>
                    <button onClick={() => removeFromCart(item.product_id)} className="ml-2 font-semibold text-rose-600 hover:underline">
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handleApplyPromo} className="flex gap-2">
              <input
                placeholder="Promo code (try KHEL10)"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value)}
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-orange-500 focus:outline-none"
              />
              <button type="submit" className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white">
                Apply
              </button>
            </form>

            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>₹{subtotal.toLocaleString()}</span>
              </div>
              {appliedPromo && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Promo (KHEL10 - 10%)</span>
                  <span>-₹{discount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Shipping</span>
                <span>{shipping === 0 ? 'Free' : `₹${shipping}`}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-extrabold text-slate-900">
                <span>Total</span>
                <span>₹{total.toLocaleString()}</span>
              </div>
            </div>

            <button
              onClick={handleCheckout}
              className="w-full rounded-xl bg-orange-600 py-3 text-sm font-bold text-white hover:bg-orange-500"
            >
              Place Demo Order (₹{total.toLocaleString()})
            </button>
          </div>
        )}
      </Modal>

      {/* Wishlist Modal */}
      <Modal open={wishlistOpen} title={`Saved Wishlist (${wishlist.length})`} onClose={() => setWishlistOpen(false)}>
        {wishlist.length === 0 ? (
          <EmptyState title="No saved items" description="Click 'Save' on any sports product to add it here." />
        ) : (
          <div className="space-y-2.5">
            {wishlist.map((item) => (
              <div key={item.product_id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                <div>
                  <p className="font-bold text-slate-900">{item.name}</p>
                  <p className="font-semibold text-orange-600">₹{item.price.toLocaleString()}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => addToCart(item, 1)}
                    className="rounded-lg bg-orange-600 px-3 py-1.5 font-bold text-white"
                  >
                    Move to Cart
                  </button>
                  <button
                    onClick={() => toggleWishlist(item)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-600"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
