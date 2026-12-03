import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { formatVND } from '../api';
import { EASE_OUT_EXPO } from '../animations';
import { IconArrowRight, IconCheck, IconTruck } from './Icons';

const CONFETTI = [
  { x: -160, y: -60, color: '#f59e0b', r: 45 },
  { x: -110, y: -95, color: '#22c55e', r: 120 },
  { x: -65, y: -110, color: '#c2410c', r: 20 },
  { x: 65, y: -115, color: '#38bdf8', r: -35 },
  { x: 115, y: -90, color: '#f59e0b', r: 90 },
  { x: 165, y: -55, color: '#22c55e', r: -60 },
  { x: -135, y: 15, color: '#c084fc', r: 75 },
  { x: 140, y: 20, color: '#fb7185', r: -80 },
];

export default function OrderSuccessPage({ completedResult, onViewOrders, onContinueShopping }) {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  if (!completedResult?.order) {
    return (
      <div className="checkout-empty panel">
        <h2 className="section-title">Không tìm thấy thông tin đơn hàng</h2>
        <button className="btn btn-accent" style={{ marginTop: 16 }} onClick={onContinueShopping}>
          Quay lại cửa hàng
        </button>
      </div>
    );
  }

  const { order, payment } = completedResult;

  return (
    <div className="success-page">
      <div className="checkout-stepper" style={{ justifyContent: 'center', marginBottom: 28 }}>
        <div className="cstep done">
          <span className="cstep-num">
            <IconCheck size={12} />
          </span>
          <span>Giỏ hàng</span>
        </div>
        <span className="cstep-line done" />
        <div className="cstep done">
          <span className="cstep-num">
            <IconCheck size={12} />
          </span>
          <span>Thanh toán</span>
        </div>
        <span className="cstep-line done" />
        <div className="cstep done">
          <span className="cstep-num">
            <IconCheck size={12} />
          </span>
          <span>Hoàn tất</span>
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
        className="success-hero-card confetti-stage"
      >
        <div style={{ position: 'relative', display: 'inline-block' }}>
          {CONFETTI.map((dot, idx) => (
            <motion.span
              key={idx}
              className="confetti-dot"
              style={{ background: dot.color, left: '50%', top: '50%' }}
              initial={{ x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 }}
              animate={{
                x: dot.x,
                y: dot.y,
                scale: [0, 1.2, 0.8],
                opacity: [1, 1, 0],
                rotate: dot.r,
              }}
              transition={{ duration: 1.1, delay: 0.15 + idx * 0.03, ease: EASE_OUT_EXPO }}
            />
          ))}
          <motion.div
            initial={{ scale: 0, rotate: -35 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 18, delay: 0.08 }}
            className="success-icon-circle"
          >
            <IconCheck size={34} />
          </motion.div>
        </div>

        <h1>Đặt hàng &amp; thanh toán thành công!</h1>
        <p>
          Cảm ơn <strong>{order.customer_name}</strong> đã mua sách tại BookVerse. Xác nhận đơn hàng
          đã được gửi tới email <strong>{order.customer_email}</strong>.
        </p>

        <div className="success-meta-grid">
          <div className="success-meta-item">
            <span>Mã đơn hàng</span>
            <strong>#{order.id}</strong>
          </div>
          <div className="success-meta-item">
            <span>Mã giao dịch</span>
            <strong>{payment?.transaction_ref || order.payment_ref || 'Đang cập nhật'}</strong>
          </div>
          <div className="success-meta-item">
            <span>Phương thức</span>
            <strong>{payment?.provider || order.payment_method.toUpperCase()}</strong>
          </div>
          <div className="success-meta-item">
            <span>Dự kiến giao</span>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <IconTruck size={15} /> 2 – 3 ngày
            </strong>
          </div>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.42, delay: 0.18, ease: EASE_OUT_EXPO }}
        className="panel"
        style={{ maxWidth: 760, margin: '20px auto 0' }}
      >
        <h3 style={{ fontFamily: "'Lora', Georgia, serif", fontSize: 19, marginBottom: 14 }}>
          Chi tiết hóa đơn
        </h3>

        <div style={{ fontSize: 13.5, color: 'var(--ink-soft)', marginBottom: 16 }}>
          <div>
            <strong>Người nhận:</strong> {order.customer_name} • {order.customer_phone}
          </div>
          <div style={{ marginTop: 4 }}>
            <strong>Địa chỉ giao hàng:</strong> {order.shipping_address}
          </div>
        </div>

        <div className="quote-box" style={{ marginTop: 0 }}>
          {order.items.map((item, idx) => (
            <div
              key={idx}
              className="quote-line"
              style={{ padding: '7px 0', borderBottom: '1px dashed var(--border)' }}
            >
              <span>
                <strong>{item.decorated_description || item.title}</strong> × {item.quantity}
              </span>
              <strong>{formatVND(item.line_total)}</strong>
            </div>
          ))}

          <div className="quote-line" style={{ marginTop: 10 }}>
            <span style={{ color: 'var(--muted)' }}>Tạm tính</span>
            <span>{formatVND(order.subtotal)}</span>
          </div>
          {order.discount_amount > 0 && (
            <div className="quote-line" style={{ color: 'var(--success)' }}>
              <span>Giảm giá ({order.discount_code})</span>
              <span>−{formatVND(order.discount_amount)}</span>
            </div>
          )}
          <div className="quote-line">
            <span style={{ color: 'var(--muted)' }}>Phí vận chuyển</span>
            <span>{order.shipping_fee === 0 ? 'Miễn phí' : formatVND(order.shipping_fee)}</span>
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
            <span>Tổng đã thanh toán</span>
            <span style={{ color: 'var(--accent)' }}>{formatVND(order.total_amount)}</span>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 22, justifyContent: 'flex-end' }}>
          <motion.button whileTap={{ scale: 0.96 }} className="btn btn-outline" onClick={onContinueShopping}>
            Tiếp tục mua sắm
          </motion.button>
          <motion.button whileTap={{ scale: 0.96 }} className="btn btn-accent" onClick={onViewOrders}>
            <span>Xem đơn hàng của tôi</span>
            <IconArrowRight size={16} />
          </motion.button>
        </div>
      </motion.div>
    </div>
  );
}
