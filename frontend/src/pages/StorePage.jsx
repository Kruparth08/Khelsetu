import { useMemo, useState } from 'react';
import {
  CheckIcon,
  EyeIcon,
  HeartIcon,
  SearchIcon,
  ShieldIcon,
  ShoppingBagIcon,
  ShoppingCartIcon,
  TruckIcon,
} from '../components/Icons.jsx';
import { Alert, EmptyState, Modal } from '../components/UI.jsx';
import { DUMMY_PRODUCTS, STORE_CATEGORIES } from '../data/dummyProducts.js';

export default function StorePage({
  dbOnly = false,
  externalSearch = '',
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
  const [orderNotice, setOrderNotice] = useState({ type: '', message: '' });
  const [justAddedId, setJustAddedId] = useState(null);

  const sourceCategories = dbOnly ? [] : STORE_CATEGORIES;
  const sourceProducts = dbOnly ? [] : DUMMY_PRODUCTS;
  const activeSearch = (searchQuery || externalSearch).trim().toLowerCase();

  const filteredProducts = useMemo(() => {
    const list = sourceProducts.filter((p) => {
      const matchCat = selectedCategory === 'All' || p.category === selectedCategory;
      const matchSearch =
        !activeSearch ||
        p.name.toLowerCase().includes(activeSearch) ||
        p.brand.toLowerCase().includes(activeSearch) ||
        p.category.toLowerCase().includes(activeSearch);
      return matchCat && matchSearch;
    });

    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [sourceProducts, selectedCategory, activeSearch, sortBy]);

  function addToCart(product, qty = 1) {
    const existing = cart.find((item) => item.product_id === product.product_id);
    if (existing && existing.quantity >= product.stock) {
      setOrderNotice({ type: 'error', message: `Only ${product.stock} unit(s) of "${product.name}" available in stock.` });
      return;
    }
    setCart((prev) => {
      const found = prev.find((item) => item.product_id === product.product_id);
      if (found) {
        return prev.map((item) =>
          item.product_id === product.product_id
            ? { ...item, quantity: Math.min(product.stock, item.quantity + qty) }
            : item
        );
      }
      return [...prev, { ...product, quantity: Math.min(product.stock, qty) }];
    });
    setJustAddedId(product.product_id);
    setTimeout(() => setJustAddedId((curr) => (curr === product.product_id ? null : curr)), 1600);
    setOrderNotice({ type: 'success', message: `Added "${product.name}" to cart.` });
  }

  function updateCartQty(productId, delta) {
    const target = cart.find((item) => item.product_id === productId);
    if (target && delta > 0 && target.quantity >= target.stock) {
      setOrderNotice({ type: 'error', message: `Maximum available stock (${target.stock}) reached for "${target.name}".` });
      return;
    }
    setCart((prev) =>
      prev
        .map((item) =>
          item.product_id === productId
            ? { ...item, quantity: Math.min(item.stock, item.quantity + delta) }
            : item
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
    const code = promoCode.trim().toUpperCase();
    if (!code) {
      setOrderNotice({ type: 'error', message: 'Please enter a promo code before applying.' });
      return;
    }
    if (code === 'KHEL10') {
      setAppliedPromo(true);
      setOrderNotice({ type: 'success', message: 'Promo code KHEL10 applied (10% off)!' });
    } else {
      setAppliedPromo(false);
      setOrderNotice({ type: 'error', message: 'Invalid promo code. Try KHEL10 for 10% off.' });
    }
  }

  function handleCheckout() {
    if (cart.length === 0) {
      setOrderNotice({ type: 'error', message: 'Your cart is empty.' });
      return;
    }
    const overStock = cart.find((item) => item.quantity > item.stock || item.quantity < 1);
    if (overStock) {
      setOrderNotice({ type: 'error', message: `Invalid quantity for "${overStock.name}".` });
      return;
    }
    setCart([]);
    setAppliedPromo(false);
    setPromoCode('');
    setCartOpen(false);
    setOrderNotice({ type: 'success', message: `Demo order placed successfully! Total paid: ₹${total.toLocaleString()}.` });
  }

  function scrollTo(id) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <div className="space-y-14 pb-12">
      {orderNotice.message && (
        <Alert type={orderNotice.type} message={orderNotice.message} onClose={() => setOrderNotice({ type: '', message: '' })} />
      )}

      {/* Bloom-styled Editorial Store Hero */}
      <section
        id="store-hero"
        className="rounded-3xl border border-border bg-muted/60 px-6 py-12 text-center shadow-sm md:px-12 md:py-16"
      >
        <div className="mx-auto max-w-3xl space-y-4">
          <span className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-accent px-3.5 py-1 text-xs font-semibold text-accent-foreground">
            {dbOnly ? 'KhelSetu Official Sports E-Store • Live Database Only' : 'KhelSetu Official Sports E-Store • Demo Preview'}
          </span>
          <h1 className="text-4xl font-semibold tracking-tight text-primary text-balance lg:leading-[1.1] xl:text-5xl xl:tracking-tighter">
            Step Into Style &amp; Performance
          </h1>
          <p className="mx-auto max-w-2xl text-base text-foreground/80 text-balance sm:text-lg">
            Discover our curated collection of running shoes, English willow bats, turf footballs, and carbon rackets. Use code <span className="font-mono font-bold text-accent-foreground">KHEL10</span> for 10% off.
          </p>

          <div className="mx-auto mt-6 grid max-w-xl grid-cols-1 gap-2 rounded-2xl border border-border bg-card p-2 shadow-md sm:grid-cols-4">
            <div className="relative sm:col-span-3">
              <SearchIcon className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                placeholder="Search shoes, bat, football, racket..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-border bg-background py-2.5 pl-10 pr-3 text-sm text-foreground placeholder-muted-foreground focus:border-primary focus:outline-none"
              />
            </div>
            <button
              onClick={() => scrollTo('store-products')}
              className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-xs transition hover:opacity-90"
            >
              Shop Gear
            </button>
          </div>
        </div>
      </section>

      {/* Store Categories */}
      <section id="store-categories" className="space-y-5">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-accent-foreground">Shop by Category</p>
            <h2 className="text-2xl font-bold text-foreground">Sports Equipment &amp; Apparel</h2>
          </div>
          {selectedCategory !== 'All' && (
            <button
              onClick={() => setSelectedCategory('All')}
              className="text-xs font-semibold text-accent-foreground hover:underline"
            >
              Show All Products
            </button>
          )}
        </div>

        {sourceCategories.length === 0 ? (
          <EmptyState
            title="No store categories in database"
            description="E-commerce store tables are not populated in PostgreSQL yet. Turn off 'DB Only' to preview sample categories."
          />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {sourceCategories.map((cat) => {
              const active = selectedCategory === cat.name;
              return (
                <button
                  key={cat.name}
                  onClick={() => {
                    setSelectedCategory(active ? 'All' : cat.name);
                    scrollTo('store-products');
                  }}
                  className={`rounded-2xl border p-4 text-left transition-all duration-300 hover:-translate-y-1 hover:shadow-md ${
                    active ? 'border-primary bg-accent shadow-sm' : 'border-border bg-card shadow-sm'
                  }`}
                >
                  <h3 className="text-sm font-semibold text-card-foreground">{cat.name}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">{cat.tagline}</p>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Products Grid (Bloom ProductList / ProductCard pattern) */}
      <section id="store-products" className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {['All', ...sourceCategories.map((c) => c.name)].map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  selectedCategory === cat
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'border border-border bg-card text-foreground/80 hover:bg-muted'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-medium text-foreground focus:border-primary focus:outline-none"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
        </div>

        {filteredProducts.length === 0 ? (
          <EmptyState
            title={dbOnly ? 'No store products in database' : 'No products found'}
            description={
              dbOnly
                ? "No store products exist in PostgreSQL yet. Turn off 'DB Only' to preview sample products."
                : 'Try adjusting your filters or search terms.'
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {filteredProducts.map((p) => {
              const wished = wishlist.some((w) => w.product_id === p.product_id);
              const justAdded = justAddedId === p.product_id;
              const discountPct = Math.round(((p.mrp - p.price) / p.mrp) * 100);
              return (
                <div
                  key={p.product_id}
                  className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
                >
                  <div className="relative overflow-hidden bg-muted">
                    <button
                      onClick={() => toggleWishlist(p)}
                      title={wished ? 'Remove from Wishlist' : 'Add to Wishlist'}
                      aria-label={wished ? 'Remove from Wishlist' : 'Add to Wishlist'}
                      className={`absolute right-3 top-3 z-10 rounded-full p-2 backdrop-blur-sm transition-all duration-200 ${
                        wished
                          ? 'bg-background/95 text-rose-600 opacity-100 shadow-xs'
                          : 'bg-background/80 text-foreground/70 opacity-0 group-hover:opacity-100 hover:bg-background hover:text-rose-600'
                      }`}
                    >
                      <HeartIcon className="h-4 w-4" filled={wished} />
                    </button>

                    <div
                      onClick={() => setDetailProduct(p)}
                      className="flex h-44 cursor-pointer flex-col justify-between bg-gradient-to-br from-muted via-background to-accent p-4 transition-transform duration-300 group-hover:scale-[1.02]"
                    >
                      <div className="flex items-center justify-between pr-9">
                        <span className="rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-semibold uppercase text-primary-foreground">
                          {p.badge}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-foreground/80">{p.brand}</span>
                        <span className="rounded-full border border-border bg-card px-2.5 py-0.5 font-semibold text-accent-foreground">
                          ★ {p.rating}
                        </span>
                      </div>
                    </div>

                    <div
                      onClick={() => setDetailProduct(p)}
                      className="absolute inset-0 flex cursor-pointer items-center justify-center bg-background/60 opacity-0 backdrop-blur-[1px] transition-opacity duration-300 group-hover:opacity-100"
                    >
                      <span className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-md">
                        <EyeIcon className="h-4 w-4" />
                        Quick View
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col justify-between space-y-3 p-4">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{p.category}</p>
                      <h3
                        onClick={() => setDetailProduct(p)}
                        className="mt-0.5 cursor-pointer text-sm font-semibold text-card-foreground transition-colors hover:text-accent-foreground"
                      >
                        {p.name}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{p.description}</p>
                    </div>

                    <div className="space-y-3 border-t border-border pt-3">
                      <div className="flex items-baseline justify-between">
                        <div>
                          <span className="text-lg font-bold text-foreground">₹{p.price.toLocaleString()}</span>
                          <span className="ml-1.5 text-xs text-muted-foreground line-through">₹{p.mrp.toLocaleString()}</span>
                        </div>
                        <span className="text-xs font-semibold text-emerald-600">{discountPct}% off</span>
                      </div>

                      <button
                        onClick={() => addToCart(p, 1)}
                        className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition-all duration-300 ${
                          justAdded
                            ? 'bg-emerald-600 text-white'
                            : 'bg-primary text-primary-foreground hover:opacity-90'
                        }`}
                      >
                        {justAdded ? (
                          <>
                            <CheckIcon className="h-4 w-4" />
                            Added to Cart!
                          </>
                        ) : (
                          <>
                            <ShoppingCartIcon className="h-4 w-4" />
                            Add to Cart
                          </>
                        )}
                      </button>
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
        className="flex flex-col items-center justify-between gap-4 rounded-3xl border border-amber-200 bg-accent p-7 md:flex-row"
      >
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-accent-foreground">Limited Store Offer</span>
          <h3 className="mt-1 text-xl font-bold text-foreground">
            Free Shipping on Orders Above ₹2,000 + Extra 10% Off
          </h3>
          <p className="text-xs text-muted-foreground">
            Apply coupon <span className="font-mono font-bold text-accent-foreground">KHEL10</span> inside your shopping cart.
          </p>
        </div>
        <button
          onClick={() => setCartOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground shadow-xs transition hover:opacity-90"
        >
          <ShoppingCartIcon className="h-4 w-4" />
          Open Cart ({cart.reduce((s, i) => s + i.quantity, 0)})
        </button>
      </section>

      {/* Product Details Modal */}
      <Modal open={Boolean(detailProduct)} title={detailProduct?.name || ''} onClose={() => setDetailProduct(null)}>
        {detailProduct && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full border border-amber-200 bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">
                {detailProduct.brand} • {detailProduct.category}
              </span>
              <span className="text-xs font-semibold text-emerald-700">
                In Stock ({detailProduct.stock} units)
              </span>
            </div>
            <p className="text-foreground/80">{detailProduct.description}</p>
            <div className="grid grid-cols-1 gap-2 rounded-xl border border-border bg-muted p-4 text-xs sm:grid-cols-3">
              {Object.entries(detailProduct.specs).map(([k, v]) => (
                <div key={k}>
                  <span className="block text-muted-foreground">{k}</span>
                  <span className="font-semibold text-foreground">{v}</span>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between border-t border-border pt-4">
              <div>
                <span className="text-2xl font-bold text-foreground">₹{detailProduct.price.toLocaleString()}</span>
                <span className="ml-2 text-sm text-muted-foreground line-through">₹{detailProduct.mrp.toLocaleString()}</span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => toggleWishlist(detailProduct)}
                  className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted"
                >
                  {wishlist.some((w) => w.product_id === detailProduct.product_id) ? 'Saved in Wishlist' : 'Save to Wishlist'}
                </button>
                <button
                  onClick={() => {
                    addToCart(detailProduct, 1);
                    setDetailProduct(null);
                  }}
                  className="rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90"
                >
                  Add to Cart
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Bloom-styled Shopping Cart & Order Summary Modal */}
      <Modal
        open={cartOpen}
        title={`Shopping Cart (${cart.reduce((s, i) => s + i.quantity, 0)} items)`}
        onClose={() => setCartOpen(false)}
        maxWidth="max-w-3xl"
      >
        {cart.length === 0 ? (
          <div className="py-10 text-center space-y-4">
            <ShoppingBagIcon className="mx-auto h-16 w-16 text-muted-foreground" />
            <div>
              <h4 className="text-xl font-bold text-foreground">Your cart is empty</h4>
              <p className="mt-1 text-sm text-muted-foreground">
                Looks like you haven&apos;t added anything to your cart yet.
              </p>
            </div>
            <button
              onClick={() => setCartOpen(false)}
              className="rounded-xl bg-primary px-6 py-2.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
            >
              Continue Shopping
            </button>
            <div className="flex items-center justify-center gap-6 pt-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <TruckIcon className="h-4 w-4" /> Free shipping over ₹2,000
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldIcon className="h-4 w-4" /> Secure checkout
              </span>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-5">
            <div className="space-y-3 md:col-span-3">
              {cart.map((item) => (
                <div key={item.product_id} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/60 p-3 text-xs">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-foreground">{item.name}</p>
                    <p className="text-muted-foreground">₹{item.price.toLocaleString()} each</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => updateCartQty(item.product_id, -1)} className="h-7 w-7 rounded-lg border border-border bg-card font-bold">
                      -
                    </button>
                    <span className="w-5 text-center font-bold">{item.quantity}</span>
                    <button onClick={() => updateCartQty(item.product_id, 1)} className="h-7 w-7 rounded-lg border border-border bg-card font-bold">
                      +
                    </button>
                    <button onClick={() => removeFromCart(item.product_id)} className="ml-2 font-semibold text-rose-600 hover:underline">
                      Remove
                    </button>
                  </div>
                </div>
              ))}

              <form onSubmit={handleApplyPromo} className="flex gap-2 pt-2">
                <input
                  placeholder="Promo code (try KHEL10)"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs focus:border-primary focus:outline-none"
                />
                <button type="submit" className="rounded-xl bg-foreground px-4 py-2 text-xs font-semibold text-background">
                  Apply
                </button>
              </form>
            </div>

            <div className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-sm md:col-span-2">
              <h4 className="text-sm font-semibold text-foreground">Order Summary</h4>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span className="font-medium text-foreground">₹{subtotal.toLocaleString()}</span>
                </div>
                {appliedPromo && (
                  <div className="flex justify-between font-semibold text-emerald-700">
                    <span>Promo (KHEL10 - 10%)</span>
                    <span>-₹{discount.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between text-muted-foreground">
                  <span>Shipping</span>
                  <span className="font-medium text-foreground">{shipping === 0 ? 'Free' : `₹${shipping}`}</span>
                </div>
                <div className="flex justify-between border-t border-border pt-2 text-sm font-bold text-foreground">
                  <span>Total</span>
                  <span className="text-accent-foreground">₹{total.toLocaleString()}</span>
                </div>
              </div>

              {shipping > 0 && (
                <div className="rounded-xl border border-amber-200 bg-accent p-3 text-xs">
                  <div className="flex items-center gap-1.5 font-medium text-accent-foreground">
                    <TruckIcon className="h-3.5 w-3.5" />
                    <span>Free shipping over ₹2,000</span>
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Add ₹{(2000 - subtotal).toLocaleString()} more to qualify!
                  </p>
                </div>
              )}

              <button
                onClick={handleCheckout}
                className="w-full rounded-xl bg-primary py-2.5 text-xs font-semibold text-primary-foreground shadow-xs transition hover:opacity-90"
              >
                Place Demo Order (₹{total.toLocaleString()})
              </button>

              <div className="space-y-2 border-t border-border pt-3 text-[11px] text-muted-foreground">
                <div className="flex items-center gap-2">
                  <ShieldIcon className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Secure checkout</span>
                </div>
                <div className="flex items-center gap-2">
                  <TruckIcon className="h-3.5 w-3.5 text-primary" />
                  <span>Free returns within 30 days</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Wishlist Modal */}
      <Modal open={wishlistOpen} title={`Saved Wishlist (${wishlist.length})`} onClose={() => setWishlistOpen(false)}>
        {wishlist.length === 0 ? (
          <EmptyState title="No saved items" description="Click the heart icon on any sports product to save it here." />
        ) : (
          <div className="space-y-2.5">
            {wishlist.map((item) => (
              <div key={item.product_id} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/60 p-3 text-xs">
                <div>
                  <p className="font-semibold text-foreground">{item.name}</p>
                  <p className="font-semibold text-accent-foreground">₹{item.price.toLocaleString()}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => addToCart(item, 1)}
                    className="rounded-lg bg-primary px-3 py-1.5 font-semibold text-primary-foreground"
                  >
                    Move to Cart
                  </button>
                  <button
                    onClick={() => toggleWishlist(item)}
                    className="rounded-lg border border-border px-3 py-1.5 font-medium text-muted-foreground hover:text-foreground"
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
