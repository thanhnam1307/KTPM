import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { api, formatVND } from '../api';
import BookCoverArt from './BookCoverArt';
import { IconArrowRight, IconCheck, IconShield, IconTag, IconTruck } from './Icons';

const METHOD_META = {
  vnpay: {
    desc: 'Quét mã QR qua ứng dụng ngân hàng, xác nhận tức thì.',
    badge: 'Phổ biến',
  },
  momo: {
    desc: 'Thanh toán nhanh chóng bằng Ví điện tử MoMo.',
    badge: 'Nhanh 1 chạm',
  },
  credit_card: {
    desc: 'Hỗ trợ Visa, MasterCard, JCB (phí xử lý 1.5%).',
    badge: 'Quốc tế',
  },
  bank_transfer: {
    desc: 'Chuyển khoản trực tiếp vào tài khoản ngân hàng BookVerse.',
    badge: 'An toàn',
  },
  cod: {
    desc: 'Kiểm tra sách và thanh toán tiền mặt khi giao hàng.',
    badge: 'Tiện lợi',
  },
};

export default function CheckoutPage({
  cart,
  user,
  coupons,
  paymentMethods,
  initialCoupon = '',
  onBackToStore,
  onRequireLogin,
  onOrderCompleted,
}) {
  const [customerName, setCustomerName] = useState(user?.full_name || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '0901234567');
  const [address, setAddress] = useState(
    user?.address || '123 Nguyễn Huệ, Phường Bến Nghé, Quận 1, TP.HCM'
  );
  const [note, setNote] = useState('');
  const [coupon, setCoupon] = useState(initialCoupon);
  const [method, setMethod] = useState('vnpay');
  const [cardNumber, setCardNumber] = useState('4242 •••• •••• 4242');
  const [cardExpiry, setCardExpiry] = useState('12/28');
  const [cardCvv, setCardCvv] = useState('888');
  const [preview, setPreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.full_name || '');
      setCustomerEmail((prev) => prev || user.email || '');
      setCustomerPhone((prev) => prev || user.phone || '0901234567');
      if (user.address) setAddress(user.address);
    }
  }, [user]);

  const subtotal = cart.reduce((acc, item) => acc + item.unit_price * item.quantity, 0);

  useEffect(() => {
    if (subtotal <= 0) {
      setPreview(null);
      return;
    }
    let active = true;
    api
      .previewDiscount(subtotal, coupon)
      .then((res) => active && setPreview(res))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [subtotal, coupon]);

  if (cart.length === 0) {
    return (
      <div className="checkout-empty panel">
        <h2 className="section-title">Giỏ hàng của bạn đang trống</h2>
        <p style={{ color: 'var(--muted)', margin: '8px 0 22px' }}>
          Vui lòng chọn ít nhất một cuốn sách trước khi tiến hành thanh toán.
        </p>
        <button className="btn btn-accent" onClick={onBackToStore}>
          Quay lại cửa hàng sách
        </button>
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      onRequireLogin();
      return;
    }
    if (!address.trim() || address.trim().length < 5) {
      setError('Vui lòng nhập địa chỉ giao hàng đầy đủ.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const res = await api.checkout({
        user_id: user.id,
        customer_name: customerName.trim() || user.full_name,
        customer_email: customerEmail.trim() || user.email,
        customer_phone: customerPhone.trim() || '0901234567',
        shipping_address: note.trim() ? `${address.trim()} (${note.trim()})` : address.trim(),
        payment_method: method,
        coupon_code: coupon || null,
        simulate_payment_failure: false,
        items: cart.map((c) => ({
          book_id: c.book.id,
          quantity: c.quantity,
          addons: c.addons,
        })),
      });
      onOrderCompleted(res);
    } catch (err) {
      setError(err.message || 'Không thể xử lý đơn hàng. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="checkout-page">
      <div className="checkout-topbar">
        <button type="button" className="btn btn-outline btn-sm" onClick={onBackToStore}>
          ← Tiếp tục chọn sách
        </button>

        <div className="checkout-stepper">
          <div className="cstep done">
            <span className="cstep-num">
              <IconCheck size={12} />
            </span>
            <span>Giỏ hàng</span>
          </div>
          <span className="cstep-line" />
          <div className="cstep active">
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

      <h1 className="section-title" style={{ marginBottom: 6 }}>
        Thanh toán đơn hàng
      </h1>
      <p className="section-sub" style={{ marginBottom: 24 }}>
        Kiểm tra thông tin giao hàng và chọn phương thức thanh toán phù hợp.
      </p>

      {!user && (
        <div
          className="panel"
          style={{
            background: '#fffbeb',
            borderColor: '#fde68a',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div>
            <strong>Bạn chưa đăng nhập</strong>
            <p style={{ fontSize: 13, color: 'var(--ink-soft)' }}>
              Vui lòng đăng nhập để lưu đơn hàng và nhận thông báo giao hàng.
            </p>
          </div>
          <button type="button" className="btn btn-accent btn-sm" onClick={onRequireLogin}>
            Đăng nhập ngay
          </button>
        </div>
      )}

      {error && (
        <div
          className="panel"
          style={{ background: 'var(--danger-bg)', borderColor: '#fca5a5', color: 'var(--danger)' }}
        >
          <strong>Lỗi đặt hàng:</strong> {error}
        </div>
      )}

      <form className="checkout-grid" onSubmit={handleSubmit}>
        <div className="checkout-main">
          {/* Shipping info */}
          <section className="panel">
            <div className="checkout-section-head">
              <span className="checkout-section-num">1</span>
              <div>
                <h3>Thông tin người nhận &amp; Địa chỉ giao hàng</h3>
                <p>Sách sẽ được đóng gói chống sốc và giao tận nơi trong 2–3 ngày.</p>
              </div>
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label>Họ và tên người nhận *</label>
                <input
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Nguyễn Minh Anh"
                />
              </div>
              <div className="field">
                <label>Số điện thoại *</label>
                <input
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="0909123456"
                />
              </div>
            </div>

            <div className="field">
              <label>Email nhận hóa đơn *</label>
              <input
                type="email"
                required
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="email@example.com"
              />
            </div>

            <div className="field">
              <label>Địa chỉ giao hàng chi tiết *</label>
              <input
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Số nhà, tên đường, phường/xã, quận/huyện, tỉnh/thành phố"
              />
            </div>

            <div className="field" style={{ marginBottom: 0 }}>
              <label>Ghi chú cho đơn vị vận chuyển (tùy chọn)</label>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ví dụ: Giao giờ hành chính, gọi trước 15 phút..."
              />
            </div>
          </section>

          {/* Payment Method */}
          <section className="panel">
            <div className="checkout-section-head">
              <span className="checkout-section-num">2</span>
              <div>
                <h3>Phương thức thanh toán</h3>
                <p>Mọi giao dịch đều được mã hóa và bảo vệ an toàn.</p>
              </div>
            </div>

            <div className="payment-methods-list">
              {paymentMethods.map((m) => {
                const selected = method === m.code;
                const meta = METHOD_META[m.code] || { desc: 'Thanh toán trực tuyến an toàn.', badge: '' };
                return (
                  <label
                    key={m.code}
                    className={`payment-card ${selected ? 'selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="payment_method"
                      value={m.code}
                      checked={selected}
                      onChange={() => setMethod(m.code)}
                    />
                    <div className="payment-card-body">
                      <div className="payment-card-top">
                        <strong>{m.name}</strong>
                        {meta.badge && <span className="payment-tag">{meta.badge}</span>}
                      </div>
                      <span>{meta.desc}</span>
                    </div>
                  </label>
                );
              })}
            </div>

            {/* Extra method-specific detail box with smooth AnimatePresence */}
            <AnimatePresence mode="wait">
              {method === 'credit_card' && (
                <motion.div
                  key="credit_card"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="payment-detail-box"
                >
                  <div className="field">
                    <label>Số thẻ (Visa / MasterCard)</label>
                    <input value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} />
                  </div>
                  <div className="form-grid-2">
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label>Ngày hết hạn (MM/YY)</label>
                      <input value={cardExpiry} onChange={(e) => setCardExpiry(e.target.value)} />
                    </div>
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label>Mã CVV</label>
                      <input value={cardCvv} onChange={(e) => setCardCvv(e.target.value)} />
                    </div>
                  </div>
                </motion.div>
              )}

              {method === 'bank_transfer' && (
                <motion.div
                  key="bank_transfer"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="payment-detail-box"
                >
                  <div style={{ fontSize: 13, lineHeight: 1.7 }}>
                    <div><strong>Ngân hàng:</strong> Vietcombank — Chi nhánh TP.HCM</div>
                    <div><strong>Số tài khoản:</strong> <code>0071 0012 88999</code></div>
                    <div><strong>Chủ tài khoản:</strong> CÔNG TY TNHH SÁCH BOOKVERSE</div>
                    <div><strong>Nội dung CK:</strong> Hệ thống tự động đối soát sau khi bấm xác nhận.</div>
                  </div>
                </motion.div>
              )}

              {(method === 'vnpay' || method === 'momo') && (
                <motion.div
                  key={method}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="payment-detail-box"
                  style={{ display: 'flex', alignItems: 'center', gap: 16 }}
                >
                  <div className="mini-qr">
                    <svg viewBox="0 0 64 64" width="64" height="64">
                      <rect width="64" height="64" rx="6" fill="#fff" />
                      <rect x="6" y="6" width="16" height="16" fill="#1c1917" />
                      <rect x="9" y="9" width="10" height="10" fill="#fff" />
                      <rect x="11" y="11" width="6" height="6" fill="#1c1917" />
                      <rect x="42" y="6" width="16" height="16" fill="#1c1917" />
                      <rect x="45" y="9" width="10" height="10" fill="#fff" />
                      <rect x="47" y="11" width="6" height="6" fill="#1c1917" />
                      <rect x="6" y="42" width="16" height="16" fill="#1c1917" />
                      <rect x="9" y="45" width="10" height="10" fill="#fff" />
                      <rect x="11" y="47" width="6" height="6" fill="#1c1917" />
                      <rect x="27" y="10" width="5" height="5" fill="#1c1917" />
                      <rect x="27" y="20" width="10" height="5" fill="#1c1917" />
                      <rect x="27" y="30" width="5" height="10" fill="#1c1917" />
                      <rect x="37" y="28" width="10" height="5" fill="#1c1917" />
                      <rect x="42" y="38" width="14" height="6" fill="#1c1917" />
                      <rect x="28" y="46" width="8" height="10" fill="#1c1917" />
                      <rect x="42" y="48" width="6" height="8" fill="#1c1917" />
                      <rect x="52" y="48" width="6" height="8" fill="#c2410c" />
                    </svg>
                  </div>
                  <div style={{ fontSize: 13 }}>
                    <strong>
                      {method === 'vnpay' ? 'Cổng thanh toán VNPay QR' : 'Ví điện tử MoMo'}
                    </strong>
                    <p style={{ color: 'var(--muted)', marginTop: 4 }}>
                      Nhấn <strong>Hoàn tất đặt hàng &amp; thanh toán</strong> bên phải để xác nhận giao dịch ngay lập tức.
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        </div>

        {/* Sticky Order Summary */}
        <aside className="checkout-sidebar">
          <div className="panel" style={{ position: 'sticky', top: 96 }}>
            <h3 style={{ fontFamily: "'Lora', Georgia, serif", fontSize: 19, marginBottom: 14 }}>
              Tóm tắt đơn hàng ({cart.reduce((s, i) => s + i.quantity, 0)} sản phẩm)
            </h3>

            <div className="checkout-items">
              {cart.map((item) => (
                <div key={item.key} className="checkout-item-row">
                  <div className="checkout-mini-book">
                    <BookCoverArt book={item.book} size="xs" />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="checkout-item-title">{item.book.title}</div>
                    {item.addons.length > 0 && (
                      <div style={{ fontSize: 11.5, color: 'var(--accent)', marginTop: 2 }}>
                        {item.decorated_description.replace(item.book.title, '').trim()}
                      </div>
                    )}
                    <div style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 4 }}>
                      SL: {item.quantity} × {formatVND(item.unit_price)}
                    </div>
                  </div>
                  <strong style={{ fontSize: 13.5, whiteSpace: 'nowrap' }}>
                    {formatVND(item.unit_price * item.quantity)}
                  </strong>
                </div>
              ))}
            </div>

            <div style={{ margin: '16px 0' }}>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>
                Mã ưu đãi
              </label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                {coupons.map((c) => {
                  const active = coupon === c.code;
                  return (
                    <button
                      key={c.code}
                      type="button"
                      className={`coupon-select-pill ${active ? 'active' : ''}`}
                      onClick={() => setCoupon(active ? '' : c.code)}
                    >
                      <IconTag size={12} />
                      <span>{c.code}</span>
                    </button>
                  );
                })}
              </div>
              {preview?.coupon_code && (
                <div style={{ fontSize: 12, color: preview.discount_amount > 0 ? 'var(--success)' : 'var(--gold)' }}>
                  {preview.description}
                </div>
              )}
            </div>

            <div className="quote-box" style={{ marginTop: 0 }}>
              <div className="quote-line">
                <span style={{ color: 'var(--muted)' }}>Tạm tính</span>
                <span>{formatVND(subtotal)}</span>
              </div>
              {preview && preview.discount_amount > 0 && (
                <div className="quote-line" style={{ color: 'var(--success)', fontWeight: 600 }}>
                  <span>Giảm giá ({preview.coupon_code})</span>
                  <span>−{formatVND(preview.discount_amount)}</span>
                </div>
              )}
              <div className="quote-line">
                <span style={{ color: 'var(--muted)' }}>Phí vận chuyển</span>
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
                  fontSize: 18,
                  fontWeight: 800,
                }}
              >
                <span>Tổng cộng</span>
                <span style={{ color: 'var(--accent)' }}>
                  {formatVND(preview ? preview.total_amount : subtotal)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-accent"
              style={{ width: '100%', marginTop: 16, padding: '13px 20px', fontSize: 14.5 }}
              disabled={submitting}
            >
              <span>
                {submitting
                  ? 'Đang xác nhận thanh toán...'
                  : user
                  ? 'Hoàn tất đặt hàng & thanh toán'
                  : 'Đăng nhập để thanh toán'}
              </span>
              {!submitting && <IconArrowRight size={16} />}
            </button>

            <div className="checkout-guarantees">
              <span>
                <IconShield size={14} /> Bảo mật thanh toán 100%
              </span>
              <span>
                <IconTruck size={14} /> Giao nhanh toàn quốc
              </span>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
