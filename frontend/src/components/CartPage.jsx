import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { api, formatVND } from '../api';
import { SPRING_SMOOTH } from '../animations';
import BookCoverArt from './BookCoverArt';
import { IconArrowRight, IconBag, IconTag, IconTrash, IconTruck } from './Icons';

export default function CartPage({
  cart,
  coupons,
  selectedCoupon,
  setSelectedCoupon,
  suggestedBooks,
  onUpdateQty,
  onRemove,
  onClearCart,
  onQuickAdd,
  onInspectBook,
  onBackToStore,
  onProceedToCheckout,
}) {
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const subtotal = cart.reduce((acc, item) => acc + item.unit_price * item.quantity, 0);
  const totalCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const freeShipThreshold = 300000;
  const freeShipProgress = Math.min(100, Math.round((subtotal / freeShipThreshold) * 100));

  useEffect(() => {
    if (subtotal <= 0) {
      setPreview(null);
      return;
    }
    let active = true;
    api
      .previewDiscount(subtotal, selectedCoupon)
      .then((res) => active && setPreview(res))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [subtotal, selectedCoupon]);

  return (
    <div className="checkout-page">
      <div className="checkout-topbar">
        <button type="button" className="btn btn-outline btn-sm" onClick={onBackToStore}>
          ← Tiếp tục mua sắm
        </button>

        <div className="checkout-stepper">
          <div className="cstep active">
            <span className="cstep-num">1</span>
            <span>Giỏ hàng</span>
          </div>
          <span className="cstep-line" />
          <div className="cstep">
            <span className="cstep-num">2</span>
            <span>Thanh toán</span>
          </div>
          <span className="cstep-line" />
          <div className="cstep">
            <span className="cstep-num">3</span>
            <span>Hoàn tất</span>
          </div>
        </div>
      </div>

      <div className="section-head" style={{ marginBottom: 22 }}>
        <div>
          <h1 className="section-title">Giỏ hàng của bạn ({totalCount} sản phẩm)</h1>
          <p className="section-sub">
            Kiểm tra lại danh sách sách, dịch vụ kèm theo và mã giảm giá trước khi thanh toán.
          </p>
        </div>
        {cart.length > 0 && (
          <button className="btn btn-danger btn-sm" onClick={onClearCart}>
            <IconTrash size={14} />
            <span>Xóa toàn bộ</span>
          </button>
        )}
      </div>

      {cart.length === 0 ? (
        <div className="checkout-empty panel">
          <div style={{ marginBottom: 14, opacity: 0.35 }}>
            <IconBag size={52} />
          </div>
          <h2 style={{ fontFamily: "'Lora', Georgia, serif", fontSize: 22, marginBottom: 8 }}>
            Giỏ hàng của bạn đang trống
          </h2>
          <p style={{ color: 'var(--muted)', fontSize: 14, marginBottom: 22 }}>
            Hãy chọn cho mình những cuốn sách hay từ tủ sách tuyển chọn của BookVerse nhé!
          </p>
          <button className="btn btn-accent" onClick={onBackToStore}>
            Khám phá cửa hàng sách
          </button>
        </div>
      ) : (
        <div className="checkout-grid">
          <div className="checkout-main">
            {/* Free Shipping Progress Bar */}
            <div className="panel" style={{ padding: '16px 20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, marginBottom: 10 }}>
                <IconTruck size={18} />
                {subtotal >= freeShipThreshold ? (
                  <strong style={{ color: 'var(--success)' }}>
                    Chúc mừng! Đơn hàng của bạn đã được Miễn phí vận chuyển toàn quốc.
                  </strong>
                ) : (
                  <span>
                    Mua thêm{' '}
                    <strong style={{ color: 'var(--accent)' }}>
                      {formatVND(freeShipThreshold - subtotal)}
                    </strong>{' '}
                    để được <strong>Miễn phí vận chuyển</strong>.
                  </span>
                )}
              </div>
              <div className="progress-track">
                <motion.div
                  className={`progress-fill ${subtotal >= freeShipThreshold ? 'complete' : ''}`}
                  initial={{ width: 0 }}
                  animate={{ width: `${freeShipProgress}%` }}
                  transition={SPRING_SMOOTH}
                />
              </div>
            </div>

            {/* Cart Items List */}
            <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
              <AnimatePresence initial={false}>
                {cart.map((item, idx) => (
                  <motion.div
                    layout
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -30, height: 0, paddingTop: 0, paddingBottom: 0 }}
                    transition={{ duration: 0.26 }}
                    key={item.key}
                    className="cart-page-item"
                    style={{ borderBottom: idx < cart.length - 1 ? '1px solid var(--border)' : 'none' }}
                  >
                    <div
                      style={{ cursor: 'pointer', flexShrink: 0 }}
                      onClick={() => onInspectBook(item.book)}
                    >
                      <BookCoverArt book={item.book} size="sm" />
                    </div>

                    <div className="cart-page-item-info">
                      <span className="book-cat-label">{item.book.category}</span>
                      <h3
                        className="cart-page-item-title"
                        onClick={() => onInspectBook(item.book)}
                      >
                        {item.book.title}
                      </h3>
                      <div style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 8 }}>
                        Tác giả: {item.book.author}
                      </div>

                      {item.addons.length > 0 && (
                        <div className="cart-addon-badge">
                          Dịch vụ kèm thêm:{' '}
                          {item.decorated_description.replace(item.book.title, '').trim()}
                        </div>
                      )}

                      <div className="cart-page-item-controls">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                          <div className="qty-stepper">
                            <button onClick={() => onUpdateQty(item.key, item.quantity - 1)}>−</button>
                            <span>{item.quantity}</span>
                            <button onClick={() => onUpdateQty(item.key, item.quantity + 1)}>+</button>
                          </div>
                          <span style={{ fontSize: 13, color: 'var(--muted)' }}>
                            Đơn giá: {formatVND(item.unit_price)}
                          </span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                          <strong style={{ fontSize: 18, color: 'var(--ink)' }}>
                            {formatVND(item.unit_price * item.quantity)}
                          </strong>
                          <motion.button
                            whileTap={{ scale: 0.85 }}
                            className="btn-ghost"
                            style={{ color: 'var(--danger)' }}
                            title="Xóa khỏi giỏ"
                            onClick={() => onRemove(item.key)}
                          >
                            <IconTrash size={17} />
                          </motion.button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>

          {/* Sticky Summary Sidebar */}
          <aside className="checkout-sidebar">
            <div className="panel" style={{ position: 'sticky', top: 96 }}>
              <h3 style={{ fontFamily: "'Lora', Georgia, serif", fontSize: 20, marginBottom: 14 }}>
                Tổng đơn hàng
              </h3>

              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>
                  Chọn nhanh mã giảm giá
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                  {coupons.map((c) => {
                    const active = selectedCoupon === c.code;
                    return (
                      <button
                        key={c.code}
                        type="button"
                        className={`coupon-select-pill ${active ? 'active' : ''}`}
                        onClick={() => setSelectedCoupon(active ? '' : c.code)}
                      >
                        <IconTag size={12} />
                        <span>{c.code}</span>
                      </button>
                    );
                  })}
                </div>
                {preview?.coupon_code && (
                  <div
                    style={{
                      fontSize: 12,
                      color: preview.discount_amount > 0 ? 'var(--success)' : 'var(--gold)',
                    }}
                  >
                    {preview.description}
                  </div>
                )}
              </div>

              <div className="quote-box" style={{ marginTop: 0 }}>
                <div className="quote-line">
                  <span style={{ color: 'var(--muted)' }}>Tạm tính ({totalCount} cuốn)</span>
                  <span>{formatVND(subtotal)}</span>
                </div>
                {preview && preview.discount_amount > 0 && (
                  <div className="quote-line" style={{ color: 'var(--success)', fontWeight: 600 }}>
                    <span>Giảm giá ({preview.coupon_code})</span>
                    <span>−{formatVND(preview.discount_amount)}</span>
                  </div>
                )}
                <div className="quote-line">
                  <span style={{ color: 'var(--muted)' }}>Phí vận chuyển dự kiến</span>
                  <span>
                    {!preview || preview.shipping_fee === 0
                      ? 'Miễn phí'
                      : formatVND(preview.shipping_fee)}
                  </span>
                </div>
                <div
                  className="quote-line"
                  style={{
                    borderTop: '1px solid var(--border-strong)',
                    marginTop: 8,
                    paddingTop: 10,
                    fontSize: 19,
                    fontWeight: 800,
                  }}
                >
                  <span>Tổng tạm tính</span>
                  <span style={{ color: 'var(--accent)' }}>
                    {formatVND(preview ? preview.total_amount : subtotal)}
                  </span>
                </div>
              </div>

              <button
                className="btn btn-accent"
                style={{ width: '100%', marginTop: 16, padding: '13px 20px', fontSize: 14.5 }}
                onClick={onProceedToCheckout}
              >
                <span>Tiến hành thanh toán</span>
                <IconArrowRight size={16} />
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Suggested Books */}
      {suggestedBooks.length > 0 && (
        <section style={{ marginTop: 36 }}>
          <h3 style={{ fontFamily: "'Lora', Georgia, serif", fontSize: 22, marginBottom: 16 }}>
            Có thể bạn cũng thích
          </h3>
          <div className="suggested-grid">
            {suggestedBooks.slice(0, 4).map((b) => (
              <div key={b.id} className="suggested-card">
                <div style={{ cursor: 'pointer' }} onClick={() => onInspectBook(b)}>
                  <BookCoverArt book={b} size="xs" />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    className="checkout-item-title"
                    style={{ cursor: 'pointer' }}
                    onClick={() => onInspectBook(b)}
                  >
                    {b.title}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--muted)', margin: '2px 0 8px' }}>
                    {formatVND(b.price)}
                  </div>
                  <button
                    className="btn btn-outline btn-sm"
                    disabled={b.stock <= 0}
                    onClick={() => onQuickAdd(b)}
                  >
                    + Thêm giỏ
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
