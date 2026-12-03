import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { formatVND } from '../api';
import { SPRING_SNAPPY } from '../animations';
import BookCoverArt from './BookCoverArt';
import {
  IconBag,
  IconBell,
  IconBook,
  IconClose,
  IconLogout,
  IconSearch,
  IconUser,
} from './Icons';

export default function Navbar({
  activeTab,
  setActiveTab,
  search,
  setSearch,
  allBooks = [],
  onSelectBook,
  user,
  cartCount,
  unreadNotifs,
  onOpenNotifs,
  onOpenAuth,
  onLogout,
}) {
  const [searchFocused, setSearchFocused] = useState(false);
  const searchRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const navItems = [
    { key: 'store', label: 'Cửa hàng' },
    { key: 'orders', label: 'Đơn hàng' },
    ...(user ? [{ key: 'profile', label: 'Tài khoản' }] : []),
    ...(user?.role === 'admin' ? [{ key: 'admin', label: 'Quản trị' }] : []),
  ];

  const trimmed = search.trim().toLowerCase();
  const suggestions =
    trimmed.length > 0
      ? allBooks
          .filter(
            (b) =>
              b.title.toLowerCase().includes(trimmed) ||
              b.author.toLowerCase().includes(trimmed) ||
              b.category.toLowerCase().includes(trimmed)
          )
          .slice(0, 5)
      : [];

  return (
    <>
      <div className="announcement-bar">
        Miễn phí vận chuyển toàn quốc cho đơn từ <strong>300.000đ</strong> &nbsp;•&nbsp; Nhập mã{' '}
        <strong>BOOK10</strong> giảm ngay 10% &nbsp;•&nbsp; Mã <strong>SAVE50K</strong> giảm 50.000đ
      </div>
      <header className="navbar">
        <div className="container navbar-inner">
          <motion.div
            className="brand"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setActiveTab('store')}
          >
            <div className="brand-mark">
              <IconBook size={20} />
            </div>
            <div>
              <div className="brand-title">BookVerse</div>
              <div className="brand-sub">Nhà sách trực tuyến</div>
            </div>
          </motion.div>

          {/* Instant Live Search Bar with Suggestions Popover */}
          <div className="nav-search" ref={searchRef}>
            <span className="nav-search-icon">
              <IconSearch size={16} />
            </span>
            <input
              placeholder="Tìm tên sách, tác giả, thể loại..."
              value={search}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setSearch(e.target.value);
                setSearchFocused(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  setSearchFocused(false);
                  if (activeTab !== 'store') setActiveTab('store');
                }
              }}
            />
            {search && (
              <button
                type="button"
                className="nav-search-clear"
                onClick={() => setSearch('')}
                title="Xóa từ khóa"
              >
                <IconClose size={14} />
              </button>
            )}

            <AnimatePresence>
              {searchFocused && trimmed.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  transition={{ duration: 0.16 }}
                  className="search-dropdown"
                >
                  {suggestions.length === 0 ? (
                    <div className="search-dropdown-empty">
                      Không tìm thấy sách khớp với “{search}”
                    </div>
                  ) : (
                    <>
                      <div className="search-dropdown-label">Gợi ý nhanh</div>
                      {suggestions.map((book) => (
                        <button
                          key={book.id}
                          type="button"
                          className="search-suggestion-item"
                          onClick={() => {
                            setSearchFocused(false);
                            onSelectBook(book);
                          }}
                        >
                          <div className="checkout-mini-book">
                            <BookCoverArt book={book} size="xs" />
                          </div>
                          <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                            <div className="search-sug-title">{book.title}</div>
                            <div className="search-sug-meta">
                              {book.author} • {book.category}
                            </div>
                          </div>
                          <strong style={{ color: 'var(--accent)', fontSize: 13 }}>
                            {formatVND(book.price)}
                          </strong>
                        </button>
                      ))}
                    </>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <nav className="nav-links">
            {navItems.map((item) => {
              const isActive = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  className={`nav-tab ${isActive ? 'active' : ''}`}
                  onClick={() => setActiveTab(item.key)}
                >
                  {isActive && (
                    <motion.span
                      layoutId="activeNavPill"
                      className="nav-tab-pill-bg"
                      transition={SPRING_SNAPPY}
                    />
                  )}
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="nav-actions">
            {user && (
              <motion.button
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.92 }}
                className="icon-btn icon-only"
                onClick={onOpenNotifs}
                title="Thông báo"
              >
                <IconBell size={18} />
                {unreadNotifs > 0 && (
                  <motion.span
                    key={unreadNotifs}
                    initial={{ scale: 0.4 }}
                    animate={{ scale: 1 }}
                    transition={SPRING_SNAPPY}
                    className="badge-dot"
                  >
                    {unreadNotifs}
                  </motion.span>
                )}
              </motion.button>
            )}

            <motion.button
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.95 }}
              className={`icon-btn ${activeTab === 'cart' ? 'active-btn' : ''}`}
              onClick={() => setActiveTab('cart')}
            >
              <IconBag size={17} />
              <span>Giỏ hàng</span>
              <motion.span
                key={cartCount}
                initial={{ scale: 0.6 }}
                animate={{ scale: 1 }}
                transition={SPRING_SNAPPY}
                className="badge-count"
              >
                {cartCount}
              </motion.span>
            </motion.button>

            {user ? (
              <div className="user-chip">
                <button
                  type="button"
                  className="user-chip-link"
                  title="Chỉnh sửa thông tin cá nhân"
                  onClick={() => setActiveTab('profile')}
                >
                  <span className="user-avatar">
                    {user.full_name?.trim().charAt(0).toUpperCase() || 'U'}
                  </span>
                  <span>{user.full_name}</span>
                </button>
                <button className="btn-ghost" onClick={onLogout} title="Đăng xuất">
                  <IconLogout size={15} />
                </button>
              </div>
            ) : (
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.95 }}
                className="btn btn-primary btn-sm"
                onClick={onOpenAuth}
              >
                <IconUser size={15} />
                <span>Đăng nhập</span>
              </motion.button>
            )}
          </div>
        </div>
      </header>
    </>
  );
}
