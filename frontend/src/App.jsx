import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { api, formatVND } from './api';
import {
  EASE_OUT_EXPO,
  SPRING_SNAPPY,
  pageVariants,
} from './animations';
import Navbar from './components/Navbar';
import BookCard from './components/BookCard';
import BookCoverArt from './components/BookCoverArt';
import BookDetailPage from './components/BookDetailPage';
import CartPage from './components/CartPage';
import CheckoutPage from './components/CheckoutPage';
import OrderSuccessPage from './components/OrderSuccessPage';
import OrdersView from './components/OrdersView';
import ProfilePage from './components/ProfilePage';
import NotificationsDrawer from './components/NotificationsDrawer';
import AuthModal from './components/AuthModal';
import AdminView from './components/AdminView';
import {
  IconArrowRight,
  IconCheck,
  IconClose,
  IconGift,
  IconHeart,
  IconRefresh,
  IconShield,
  IconStar,
  IconTag,
  IconTruck,
} from './components/Icons';

const HERO_SLIDES = [
  {
    id: 'slide-1',
    eyebrow: 'Tuần lễ Sách Công Nghệ 2026',
    title: 'Nâng tầm tư duy kỹ sư phần mềm',
    desc: 'Bộ sưu tập kinh điển về Kiến trúc, Microservices & Design Patterns giảm đến 15% kèm bản Ebook.',
    cta: 'Xem sách Công nghệ',
    category: 'Công nghệ',
    gradient: 'linear-gradient(135deg, #132238 0%, #1e3a5f 55%, #0f172a 100%)',
  },
  {
    id: 'slide-2',
    eyebrow: 'Ưu đãi Độc quyền BookVerse',
    title: 'Đọc sâu hơn, sống trọn vẹn hơn',
    desc: 'Tuyển chọn Văn học, Tâm lý học và Kỹ năng sống bán chạy nhất. Miễn phí vận chuyển cho đơn từ 300.000đ.',
    cta: 'Khám phá Kỹ năng sống',
    category: 'Kỹ năng sống',
    gradient: 'linear-gradient(135deg, #3b1f14 0%, #7c2d12 58%, #29150e 100%)',
  },
  {
    id: 'slide-3',
    eyebrow: 'Dịch vụ Gói quà Thủ công',
    title: 'Món quà tri thức gửi người trân quý',
    desc: 'Tùy chọn bọc quà cao cấp kèm thiệp viết tay và ấn bản chữ ký tác giả trực tiếp ngay khi đặt sách.',
    cta: 'Khám phá Văn học',
    category: 'Văn học',
    gradient: 'linear-gradient(135deg, #14332d 0%, #115e59 58%, #0f172a 100%)',
  },
];

const PRICE_RANGES = [
  { key: 'all', label: 'Tất cả mức giá', min: null, max: null },
  { key: 'under150', label: 'Dưới 150.000đ', min: null, max: 150000 },
  { key: '150to300', label: '150.000đ – 300.000đ', min: 150000, max: 300000 },
  { key: 'over300', label: 'Trên 300.000đ', min: 300000, max: null },
];

const SORT_TABS = [
  { key: 'rating_desc', label: 'Phổ biến' },
  { key: 'newest', label: 'Mới nhất' },
  { key: 'price_asc', label: 'Giá thấp → cao' },
  { key: 'price_desc', label: 'Giá cao → thấp' },
];

function parseRoute(pathname) {
  const bookMatch = pathname.match(/^\/books\/(\d+)$/);
  if (bookMatch) {
    return { tab: 'book-detail', bookId: Number(bookMatch[1]) };
  }
  const map = {
    '/': 'store',
    '/cart': 'cart',
    '/checkout': 'checkout',
    '/order-success': 'order-success',
    '/orders': 'orders',
    '/profile': 'profile',
    '/admin': 'admin',
  };
  return { tab: map[pathname] || 'store', bookId: null };
}

export default function App() {
  const initialRoute = parseRoute(window.location.pathname);
  const [activeTab, setActiveTabState] = useState(initialRoute.tab);
  const [activeBookId, setActiveBookId] = useState(initialRoute.bookId);

  const [books, setBooks] = useState([]);
  const [loadingBooks, setLoadingBooks] = useState(true);
  const [allCatalogBooks, setAllCatalogBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [addons, setAddons] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);

  // Storefront Filters
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [priceRange, setPriceRange] = useState('all');
  const [minRating, setMinRating] = useState(0);
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [onlyWishlist, setOnlyWishlist] = useState(false);
  const [sort, setSort] = useState('rating_desc');
  const [heroIndex, setHeroIndex] = useState(0);

  const shelfRef = useRef(null);

  const [wishlist, setWishlist] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('bv_wishlist') || '[]');
    } catch {
      return [];
    }
  });

  const [cart, setCart] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('bv_cart') || '[]');
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('bv_cart', JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  const [user, setUser] = useState(null);
  const [selectedCoupon, setSelectedCoupon] = useState('');
  const [completedOrderResult, setCompletedOrderResult] = useState(null);
  const [orders, setOrders] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifs, setUnreadNotifs] = useState(0);

  const [showNotifs, setShowNotifs] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [toast, setToast] = useState('');
  const [showScrollTop, setShowScrollTop] = useState(false);

  const navigate = useCallback((tab, bookId = null) => {
    setActiveTabState(tab);
    setActiveBookId(bookId);
    const path =
      tab === 'book-detail' && bookId
        ? `/books/${bookId}`
        : {
            store: '/',
            cart: '/cart',
            checkout: '/checkout',
            'order-success': '/order-success',
            orders: '/orders',
            profile: '/profile',
            admin: '/admin',
          }[tab] || '/';
    if (window.location.pathname !== path) {
      window.history.pushState({ tab, bookId }, '', path);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openBookDetail = useCallback(
    (book) => {
      navigate('book-detail', book.id);
    },
    [navigate]
  );

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseRoute(window.location.pathname);
      setActiveTabState(parsed.tab);
      setActiveBookId(parsed.bookId);
    };
    const onScroll = () => setShowScrollTop(window.scrollY > 420);
    window.addEventListener('popstate', onPopState);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  // Hero auto-rotate
  useEffect(() => {
    if (activeTab !== 'store') return;
    const timer = setInterval(() => {
      setHeroIndex((i) => (i + 1) % HERO_SLIDES.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [activeTab]);

  const notify = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? '' : prev)), 3200);
  }, []);

  const loadBootstrap = useCallback(async () => {
    setLoadingBooks(true);
    try {
      const data = await api.bootstrap();
      const allBooks = data.books || [];
      setBooks(allBooks);
      setAllCatalogBooks(allBooks);
      setCategories(data.categories || []);
      setAddons(data.addons || []);
      setCoupons(data.coupons || []);
      setPaymentMethods(data.payment_methods || []);
    } catch {
      notify('Không thể kết nối tới máy chủ cửa hàng.');
    } finally {
      setLoadingBooks(false);
    }
  }, [notify]);

  const loadFilteredBooks = useCallback(async () => {
    const range = PRICE_RANGES.find((r) => r.key === priceRange) || PRICE_RANGES[0];
    try {
      const data = await api.listBooks({
        search,
        category,
        min_price: range.min,
        max_price: range.max,
        in_stock: onlyInStock ? 'true' : undefined,
        sort,
      });
      setBooks(data.books || []);
      if (data.categories) setCategories(data.categories);
    } catch {
      // ignore
    }
  }, [search, category, priceRange, onlyInStock, sort]);

  const loadUserScopedData = useCallback(async () => {
    if (!localStorage.getItem('bv_token')) return;
    try {
      const [ordRes, notifRes] = await Promise.all([api.listOrders(), api.listNotifications()]);
      setOrders(ordRes.orders || []);
      setNotifications(notifRes.notifications || []);
      setUnreadNotifs(notifRes.unread_count || 0);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadBootstrap();
    if (localStorage.getItem('bv_token')) {
      api
        .getMe()
        .then((u) => {
          setUser(u);
          loadUserScopedData();
        })
        .catch(() => localStorage.removeItem('bv_token'));
    }
  }, [loadBootstrap, loadUserScopedData]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadFilteredBooks();
    }, 150);
    return () => clearTimeout(t);
  }, [search, category, priceRange, onlyInStock, sort, loadFilteredBooks]);

  const toggleWishlist = (bookId) => {
    setWishlist((prev) => {
      const next = prev.includes(bookId) ? prev.filter((id) => id !== bookId) : [...prev, bookId];
      localStorage.setItem('bv_wishlist', JSON.stringify(next));
      return next;
    });
  };

  const resetFilters = () => {
    setSearch('');
    setCategory('all');
    setPriceRange('all');
    setMinRating(0);
    setOnlyInStock(false);
    setOnlyWishlist(false);
  };

  const handleAuthSuccess = (res) => {
    localStorage.setItem('bv_token', res.access_token);
    setUser(res.user);
    notify(`Chào mừng ${res.user.full_name} trở lại!`);
    loadUserScopedData();
  };

  const handleProfileUpdated = (res) => {
    if (res.access_token) localStorage.setItem('bv_token', res.access_token);
    setUser(res.user);
  };

  const handleLogout = () => {
    localStorage.removeItem('bv_token');
    setUser(null);
    setOrders([]);
    setNotifications([]);
    setUnreadNotifs(0);
    if (activeTab === 'admin' || activeTab === 'profile') navigate('store');
    notify('Bạn đã đăng xuất.');
  };

  const addToCart = ({ book, quantity, addons: chosenAddons, unit_price, decorated_description }, silent = false) => {
    const sortedAddons = [...chosenAddons].sort();
    const key = `${book.id}::${sortedAddons.join(',')}`;
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.key === key);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + quantity };
        return copy;
      }
      return [
        ...prev,
        {
          key,
          book,
          quantity,
          addons: sortedAddons,
          unit_price,
          decorated_description,
        },
      ];
    });
    if (!silent) {
      notify(`Đã thêm "${book.title}" vào giỏ hàng`);
    }
  };

  const handleBuyNow = (payload) => {
    addToCart(payload, true);
    navigate('checkout');
  };

  const quickAdd = (book) => {
    addToCart({
      book,
      quantity: 1,
      addons: [],
      unit_price: book.price,
      decorated_description: book.title,
    });
  };

  const updateCartQty = (key, newQty) => {
    if (newQty <= 0) {
      setCart((prev) => prev.filter((i) => i.key !== key));
      return;
    }
    setCart((prev) => prev.map((i) => (i.key === key ? { ...i, quantity: newQty } : i)));
  };

  const removeFromCart = (key) => {
    setCart((prev) => prev.filter((i) => i.key !== key));
  };

  const handleOrderCompleted = async (result) => {
    setCompletedOrderResult(result);
    setCart([]);
    setSelectedCoupon('');
    navigate('order-success');
    await Promise.all([loadBootstrap(), loadFilteredBooks(), loadUserScopedData()]);
  };

  const handleTransitionOrder = async (orderId, targetStatus) => {
    try {
      await api.transitionOrder(orderId, targetStatus);
      notify(`Đã cập nhật trạng thái đơn hàng #${orderId}`);
      await Promise.all([loadUserScopedData(), loadBootstrap(), loadFilteredBooks()]);
    } catch (err) {
      notify(err.message);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      await loadUserScopedData();
    } catch {
      // ignore
    }
  };

  const categoryCounts = useMemo(() => {
    const counts = {};
    allCatalogBooks.forEach((b) => {
      counts[b.category] = (counts[b.category] || 0) + 1;
    });
    return counts;
  }, [allCatalogBooks]);

  const bestsellers = useMemo(() => {
    return [...allCatalogBooks].sort((a, b) => (b.rating || 0) - (a.rating || 0)).slice(0, 6);
  }, [allCatalogBooks]);

  const displayedBooks = useMemo(() => {
    return books.filter((b) => {
      if (minRating > 0 && (b.rating || 0) < minRating) return false;
      if (onlyWishlist && !wishlist.includes(b.id)) return false;
      return true;
    });
  }, [books, minRating, onlyWishlist, wishlist]);

  const activeFilterChips = [];
  if (search.trim()) activeFilterChips.push({ key: 'search', label: `Từ khóa: "${search.trim()}"`, clear: () => setSearch('') });
  if (category !== 'all') activeFilterChips.push({ key: 'cat', label: category, clear: () => setCategory('all') });
  if (priceRange !== 'all') {
    const label = PRICE_RANGES.find((r) => r.key === priceRange)?.label;
    activeFilterChips.push({ key: 'price', label, clear: () => setPriceRange('all') });
  }
  if (minRating > 0) activeFilterChips.push({ key: 'rating', label: `Từ ${minRating}★`, clear: () => setMinRating(0) });
  if (onlyInStock) activeFilterChips.push({ key: 'stock', label: 'Còn hàng', clear: () => setOnlyInStock(false) });
  if (onlyWishlist) activeFilterChips.push({ key: 'wish', label: 'Yêu thích', clear: () => setOnlyWishlist(false) });

  const totalCartItems = cart.reduce((acc, i) => acc + i.quantity, 0);
  const cartBookIds = new Set(cart.map((c) => c.book.id));
  const suggestedBooks = allCatalogBooks.filter((b) => !cartBookIds.has(b.id) && b.stock > 0);
  const activeBook = allCatalogBooks.find((b) => b.id === activeBookId) || books.find((b) => b.id === activeBookId);
  const currentSlide = HERO_SLIDES[heroIndex];

  const scrollShelf = (dir) => {
    if (shelfRef.current) {
      shelfRef.current.scrollBy({ left: dir * 320, behavior: 'smooth' });
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        <Navbar
          activeTab={activeTab}
          setActiveTab={(tab) => navigate(tab)}
          search={search}
          setSearch={setSearch}
          allBooks={allCatalogBooks}
          onSelectBook={openBookDetail}
          user={user}
          cartCount={totalCartItems}
          unreadNotifs={unreadNotifs}
          onOpenNotifs={() => {
            loadUserScopedData();
            setShowNotifs(true);
          }}
          onOpenAuth={() => setShowAuth(true)}
          onLogout={handleLogout}
        />

        <main className="container" style={{ flex: 1, width: '100%' }}>
          <AnimatePresence mode="wait">
            {activeTab === 'store' && (
              <motion.div
                key="page-store"
                variants={pageVariants}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                {/* Compact Bento Hero (Carousel + 2 Promo Side Cards) */}
                <section className="bento-hero">
                  <div className="bento-slider" style={{ background: currentSlide.gradient }}>
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={currentSlide.id}
                        initial={{ opacity: 0, x: 18 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -18 }}
                        transition={{ duration: 0.32, ease: EASE_OUT_EXPO }}
                        className="bento-slide-inner"
                      >
                        <div className="bento-slide-text">
                          <span className="hero-eyebrow">{currentSlide.eyebrow}</span>
                          <h1>{currentSlide.title}</h1>
                          <p>{currentSlide.desc}</p>
                          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                            <motion.button
                              whileHover={{ scale: 1.03 }}
                              whileTap={{ scale: 0.96 }}
                              className="btn btn-accent"
                              onClick={() => {
                                setCategory(currentSlide.category);
                                document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
                              }}
                            >
                              <span>{currentSlide.cta}</span>
                              <IconArrowRight size={16} />
                            </motion.button>
                            <a
                              href="#catalog"
                              className="btn"
                              style={{
                                background: 'rgba(255,255,255,0.12)',
                                color: '#fff',
                                border: '1px solid rgba(255,255,255,0.22)',
                                textDecoration: 'none',
                              }}
                            >
                              Xem tất cả sách
                            </a>
                          </div>
                        </div>

                        <div className="bento-slide-books">
                          {bestsellers[heroIndex] && (
                            <motion.div
                              whileHover={{ y: -10, rotate: 0 }}
                              style={{ cursor: 'pointer', transform: 'rotate(-6deg)' }}
                              onClick={() => openBookDetail(bestsellers[heroIndex])}
                            >
                              <BookCoverArt book={bestsellers[heroIndex]} size="md" />
                            </motion.div>
                          )}
                          {bestsellers[(heroIndex + 1) % Math.max(1, bestsellers.length)] && (
                            <motion.div
                              whileHover={{ y: -10, rotate: 0 }}
                              style={{ cursor: 'pointer', transform: 'rotate(7deg) translateY(14px)' }}
                              onClick={() =>
                                openBookDetail(bestsellers[(heroIndex + 1) % bestsellers.length])
                              }
                            >
                              <BookCoverArt
                                book={bestsellers[(heroIndex + 1) % bestsellers.length]}
                                size="sm"
                              />
                            </motion.div>
                          )}
                        </div>
                      </motion.div>
                    </AnimatePresence>

                    <div className="slider-dots">
                      {HERO_SLIDES.map((s, idx) => (
                        <button
                          key={s.id}
                          type="button"
                          className={`slider-dot ${idx === heroIndex ? 'active' : ''}`}
                          onClick={() => setHeroIndex(idx)}
                          aria-label={`Slide ${idx + 1}`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* 2 Quick Promo Side Cards */}
                  <div className="bento-side">
                    <motion.div
                      whileHover={{ y: -3 }}
                      className="promo-card promo-warm"
                      onClick={() => {
                        setSelectedCoupon('BOOK10');
                        notify('Đã lưu mã giảm 10% BOOK10 vào giỏ hàng!');
                      }}
                    >
                      <span className="promo-pill">
                        <IconTag size={12} /> MÃ ƯU ĐÃI
                      </span>
                      <h3>Giảm ngay 10% đơn sách đầu tiên</h3>
                      <p>Nhấn để lưu mã <strong>BOOK10</strong> áp dụng trực tiếp khi thanh toán.</p>
                    </motion.div>

                    <motion.div
                      whileHover={{ y: -3 }}
                      className="promo-card promo-cool"
                      onClick={() => {
                        setSelectedCoupon('SAVE50K');
                        notify('Đã lưu mã giảm 50.000đ SAVE50K vào giỏ hàng!');
                      }}
                    >
                      <span className="promo-pill cool">
                        <IconTruck size={12} /> FREESHIP + 50K
                      </span>
                      <h3>Giảm 50.000đ cho đơn từ 200K</h3>
                      <p>Nhấn để lưu mã <strong>SAVE50K</strong> &amp; Freeship toàn quốc từ 300K.</p>
                    </motion.div>
                  </div>
                </section>

                {/* Horizontal Bestsellers Shelf (like Fahasa / Tiki / Barnes & Noble) */}
                {bestsellers.length > 0 && (
                  <section className="bestseller-section">
                    <div className="section-head" style={{ marginBottom: 14 }}>
                      <div>
                        <h2 className="section-title">Sách bán chạy nhất</h2>
                        <p className="section-sub">Những tựa sách được độc giả đánh giá cao nhất tuần này</p>
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button className="shelf-arrow-btn" onClick={() => scrollShelf(-1)} aria-label="Cuộn trái">
                          ←
                        </button>
                        <button className="shelf-arrow-btn" onClick={() => scrollShelf(1)} aria-label="Cuộn phải">
                          →
                        </button>
                      </div>
                    </div>

                    <div className="bestseller-shelf" ref={shelfRef}>
                      {bestsellers.map((book, idx) => (
                        <motion.div
                          key={book.id}
                          whileHover={{ y: -4 }}
                          className="shelf-book-card"
                          onClick={() => openBookDetail(book)}
                        >
                          <span className="shelf-rank">#{idx + 1}</span>
                          <BookCoverArt book={book} size="sm" />
                          <div className="shelf-book-info">
                            <span className="book-cat-label">{book.category}</span>
                            <h4>{book.title}</h4>
                            <div className="shelf-book-author">{book.author}</div>
                            <div className="shelf-book-bottom">
                              <strong>{formatVND(book.price)}</strong>
                              <span className="rating-pill">
                                <IconStar size={12} /> {book.rating?.toFixed(1)}
                              </span>
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Main Catalog: Left Faceted Filter Sidebar + Right Product Grid */}
                <section id="catalog" className="catalog-layout">
                  {/* Left Sticky Filter Sidebar */}
                  <aside className="filter-sidebar">
                    <div className="filter-panel">
                      <div className="filter-panel-head">
                        <h3>Bộ lọc tìm kiếm</h3>
                        {activeFilterChips.length > 0 && (
                          <button type="button" className="filter-reset-btn" onClick={resetFilters}>
                            Xóa lọc
                          </button>
                        )}
                      </div>

                      {/* Genre Tree */}
                      <div className="filter-group">
                        <div className="filter-group-title">Thể loại sách</div>
                        <button
                          type="button"
                          className={`filter-cat-row ${category === 'all' ? 'active' : ''}`}
                          onClick={() => setCategory('all')}
                        >
                          <span>Tất cả thể loại</span>
                          <span className="filter-count">{allCatalogBooks.length}</span>
                        </button>
                        {categories.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            className={`filter-cat-row ${category === cat ? 'active' : ''}`}
                            onClick={() => setCategory(cat)}
                          >
                            <span>{cat}</span>
                            <span className="filter-count">{categoryCounts[cat] || 0}</span>
                          </button>
                        ))}
                      </div>

                      {/* Price Range */}
                      <div className="filter-group">
                        <div className="filter-group-title">Khoảng giá</div>
                        {PRICE_RANGES.map((r) => (
                          <label key={r.key} className="filter-check-row">
                            <input
                              type="radio"
                              name="priceRange"
                              checked={priceRange === r.key}
                              onChange={() => setPriceRange(r.key)}
                            />
                            <span>{r.label}</span>
                          </label>
                        ))}
                      </div>

                      {/* Minimum Rating */}
                      <div className="filter-group">
                        <div className="filter-group-title">Đánh giá độc giả</div>
                        {[
                          { val: 0, label: 'Tất cả đánh giá' },
                          { val: 4.8, label: 'Từ 4.8 sao trở lên' },
                          { val: 4.5, label: 'Từ 4.5 sao trở lên' },
                        ].map((opt) => (
                          <label key={opt.val} className="filter-check-row">
                            <input
                              type="radio"
                              name="minRating"
                              checked={minRating === opt.val}
                              onChange={() => setMinRating(opt.val)}
                            />
                            <span>{opt.label}</span>
                          </label>
                        ))}
                      </div>

                      {/* Quick Toggles */}
                      <div className="filter-group" style={{ borderBottom: 'none', paddingBottom: 0 }}>
                        <div className="filter-group-title">Tùy chọn nhanh</div>
                        <label className="filter-check-row">
                          <input
                            type="checkbox"
                            checked={onlyInStock}
                            onChange={(e) => setOnlyInStock(e.target.checked)}
                          />
                          <span>Chỉ hiện sách còn hàng</span>
                        </label>
                        <label className="filter-check-row">
                          <input
                            type="checkbox"
                            checked={onlyWishlist}
                            onChange={(e) => setOnlyWishlist(e.target.checked)}
                          />
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            <IconHeart size={13} filled={onlyWishlist} /> Sách yêu thích ({wishlist.length})
                          </span>
                        </label>
                      </div>
                    </div>
                  </aside>

                  {/* Right Product Catalog Area */}
                  <div className="catalog-main">
                    {/* Sort Bar (Tabs like Tiki / Shopee / Fahasa) */}
                    <div className="catalog-toolbar">
                      <div className="catalog-count">
                        <strong>{displayedBooks.length}</strong> cuốn sách
                      </div>

                      <div className="sort-tabs">
                        <span style={{ fontSize: 12.5, color: 'var(--muted)', marginRight: 4 }}>
                          Sắp xếp:
                        </span>
                        {SORT_TABS.map((t) => {
                          const active = sort === t.key;
                          return (
                            <button
                              key={t.key}
                              type="button"
                              className={`sort-tab-btn ${active ? 'active' : ''}`}
                              onClick={() => setSort(t.key)}
                            >
                              {active && (
                                <motion.span
                                  layoutId="activeSortPill"
                                  className="sort-tab-bg"
                                  transition={SPRING_SNAPPY}
                                />
                              )}
                              {t.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Active Filter Chips */}
                    <AnimatePresence>
                      {activeFilterChips.length > 0 && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="active-chips-bar"
                        >
                          {activeFilterChips.map((chip) => (
                            <span key={chip.key} className="active-chip">
                              {chip.label}
                              <button type="button" onClick={chip.clear} aria-label="Xóa lọc">
                                <IconClose size={12} />
                              </button>
                            </span>
                          ))}
                          <button type="button" className="filter-reset-btn" onClick={resetFilters}>
                            Xóa tất cả
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {loadingBooks ? (
                      <div className="catalog-grid">
                        {Array.from({ length: 6 }).map((_, i) => (
                          <div className="skeleton-card" key={i}>
                            <div className="skeleton-box" style={{ height: 225 }} />
                            <div style={{ padding: 16 }}>
                              <div className="skeleton-box" style={{ height: 14, width: '40%', borderRadius: 6, marginBottom: 10 }} />
                              <div className="skeleton-box" style={{ height: 20, width: '90%', borderRadius: 6, marginBottom: 8 }} />
                              <div className="skeleton-box" style={{ height: 32, width: '100%', borderRadius: 999, marginTop: 16 }} />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : displayedBooks.length === 0 ? (
                      <div className="panel" style={{ textAlign: 'center', padding: 52 }}>
                        <p style={{ fontWeight: 700, marginBottom: 6 }}>Không tìm thấy sách phù hợp</p>
                        <p style={{ fontSize: 13.5, color: 'var(--muted)', marginBottom: 16 }}>
                          Thử thay đổi từ khóa hoặc đặt lại bộ lọc để xem toàn bộ tủ sách.
                        </p>
                        <button className="btn btn-outline btn-sm" onClick={resetFilters}>
                          Đặt lại bộ lọc
                        </button>
                      </div>
                    ) : (
                      <motion.div layout className="catalog-grid">
                        <AnimatePresence mode="popLayout">
                          {displayedBooks.map((book, idx) => (
                            <BookCard
                              key={book.id}
                              book={book}
                              index={idx}
                              isLiked={wishlist.includes(book.id)}
                              onToggleLike={toggleWishlist}
                              onInspect={openBookDetail}
                              onQuickAdd={quickAdd}
                            />
                          ))}
                        </AnimatePresence>
                      </motion.div>
                    )}
                  </div>
                </section>

                {/* Trust Strip above Footer */}
                <section className="trust-strip" style={{ marginTop: 12 }}>
                  <div className="trust-item">
                    <div className="trust-icon"><IconShield /></div>
                    <div>
                      <strong>Sách bản quyền 100%</strong>
                      <span>Cam kết ấn bản chính hãng</span>
                    </div>
                  </div>
                  <div className="trust-item">
                    <div className="trust-icon"><IconTruck /></div>
                    <div>
                      <strong>Miễn phí vận chuyển</strong>
                      <span>Cho mọi đơn hàng từ 300.000đ</span>
                    </div>
                  </div>
                  <div className="trust-item">
                    <div className="trust-icon"><IconGift /></div>
                    <div>
                      <strong>Gói quà &amp; Ebook kèm theo</strong>
                      <span>Tùy chọn tinh tế cho từng cuốn</span>
                    </div>
                  </div>
                  <div className="trust-item">
                    <div className="trust-icon"><IconRefresh /></div>
                    <div>
                      <strong>Đổi trả trong 30 ngày</strong>
                      <span>Hỗ trợ nhanh chóng, miễn phí</span>
                    </div>
                  </div>
                </section>
              </motion.div>
            )}

            {activeTab === 'book-detail' && (
              <motion.div
                key={`page-book-${activeBookId}`}
                variants={pageVariants}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                <BookDetailPage
                  book={activeBook}
                  allBooks={allCatalogBooks}
                  addons={addons}
                  user={user}
                  wishlist={wishlist}
                  onToggleLike={toggleWishlist}
                  onAddToCart={addToCart}
                  onBuyNow={handleBuyNow}
                  onSelectBook={openBookDetail}
                  onFilterByCategory={(cat) => {
                    setCategory(cat);
                    navigate('store');
                  }}
                  onFilterByAuthor={(author) => {
                    setSearch(author);
                    navigate('store');
                  }}
                  onBackToStore={() => navigate('store')}
                  notify={notify}
                />
              </motion.div>
            )}

            {activeTab === 'cart' && (
              <motion.div
                key="page-cart"
                variants={pageVariants}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                <CartPage
                  cart={cart}
                  coupons={coupons}
                  selectedCoupon={selectedCoupon}
                  setSelectedCoupon={setSelectedCoupon}
                  suggestedBooks={suggestedBooks}
                  onUpdateQty={updateCartQty}
                  onRemove={removeFromCart}
                  onClearCart={() => setCart([])}
                  onQuickAdd={quickAdd}
                  onInspectBook={openBookDetail}
                  onBackToStore={() => navigate('store')}
                  onProceedToCheckout={() => navigate('checkout')}
                />
              </motion.div>
            )}

            {activeTab === 'checkout' && (
              <motion.div
                key="page-checkout"
                variants={pageVariants}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                <CheckoutPage
                  cart={cart}
                  user={user}
                  coupons={coupons}
                  paymentMethods={paymentMethods}
                  initialCoupon={selectedCoupon}
                  onBackToStore={() => navigate('cart')}
                  onRequireLogin={() => setShowAuth(true)}
                  onOrderCompleted={handleOrderCompleted}
                />
              </motion.div>
            )}

            {activeTab === 'order-success' && (
              <motion.div
                key="page-success"
                variants={pageVariants}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                <OrderSuccessPage
                  completedResult={completedOrderResult}
                  onViewOrders={() => navigate('orders')}
                  onContinueShopping={() => navigate('store')}
                />
              </motion.div>
            )}

            {activeTab === 'orders' && (
              <motion.div
                key="page-orders"
                variants={pageVariants}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                <OrdersView
                  orders={orders}
                  user={user}
                  onRefresh={loadUserScopedData}
                  onTransition={handleTransitionOrder}
                  onOpenAuth={() => setShowAuth(true)}
                />
              </motion.div>
            )}

            {activeTab === 'profile' && (
              <motion.div
                key="page-profile"
                variants={pageVariants}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                <ProfilePage
                  user={user}
                  ordersCount={orders.length}
                  wishlistCount={wishlist.length}
                  onProfileUpdated={handleProfileUpdated}
                  onOpenAuth={() => setShowAuth(true)}
                  onViewOrders={() => navigate('orders')}
                  onLogout={handleLogout}
                  notify={notify}
                />
              </motion.div>
            )}

            {activeTab === 'admin' && user?.role === 'admin' && (
              <motion.div
                key="page-admin"
                variants={pageVariants}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                <AdminView
                  books={allCatalogBooks}
                  onChanged={() => {
                    loadBootstrap();
                    loadFilteredBooks();
                  }}
                  notify={notify}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        <footer className="site-footer">
          <div className="container">
            <div className="footer-grid">
              <div>
                <div
                  style={{
                    fontFamily: "'Lora', Georgia, serif",
                    fontSize: 22,
                    fontWeight: 700,
                    color: '#fff',
                    marginBottom: 10,
                  }}
                >
                  BookVerse
                </div>
                <p style={{ fontSize: 13.5, color: '#a8a29e', maxWidth: 320 }}>
                  Không gian dành cho những người yêu đọc sách. Tuyển chọn kỹ lưỡng từng ấn bản hay
                  nhất về công nghệ, kinh doanh, văn học và phát triển bản thân.
                </p>
              </div>
              <div>
                <div className="footer-title">Danh mục nổi bật</div>
                <ul className="footer-links">
                  <li>Công nghệ &amp; Lập trình</li>
                  <li>Văn học kinh điển</li>
                  <li>Kinh tế &amp; Khởi nghiệp</li>
                  <li>Tâm lý &amp; Kỹ năng sống</li>
                </ul>
              </div>
              <div>
                <div className="footer-title">Hỗ trợ khách hàng</div>
                <ul className="footer-links">
                  <li>Chính sách vận chuyển</li>
                  <li>Đổi trả trong 30 ngày</li>
                  <li>Hướng dẫn thanh toán</li>
                  <li>Dịch vụ gói quà cao cấp</li>
                </ul>
              </div>
              <div>
                <div className="footer-title">Liên hệ</div>
                <ul className="footer-links">
                  <li>Hotline: 1900 6868</li>
                  <li>Email: cskh@bookverse.vn</li>
                  <li>123 Nguyễn Huệ, Quận 1, TP.HCM</li>
                  <li>Giờ làm việc: 8:00 – 21:00</li>
                </ul>
              </div>
            </div>
            <div className="footer-bottom">
              <span>© 2026 BookVerse Bookstore. All rights reserved.</span>
              <span>Thanh toán an toàn qua VNPay • MoMo • Visa/MasterCard • COD</span>
            </div>
          </div>
        </footer>

        <AnimatePresence>
          {showNotifs && (
            <NotificationsDrawer
              key="notifs-drawer"
              notifications={notifications}
              onClose={() => setShowNotifs(false)}
              onMarkAllRead={handleMarkAllRead}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {showAuth && (
            <AuthModal
              key="auth-modal"
              onClose={() => setShowAuth(false)}
              onAuthSuccess={handleAuthSuccess}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {showScrollTop && (
            <motion.button
              key="scroll-top"
              initial={{ opacity: 0, scale: 0.7, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.7, y: 12 }}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.92 }}
              className="scroll-top-btn"
              title="Lên đầu trang"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            >
              ↑
            </motion.button>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast}
              initial={{ opacity: 0, y: 24, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.96 }}
              transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
              className="toast"
            >
              <span
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 999,
                  background: 'var(--accent)',
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                }}
              >
                <IconCheck size={13} />
              </span>
              <span>{toast}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
