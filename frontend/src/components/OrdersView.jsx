import React from 'react';
import { formatVND } from '../api';
import { IconCheck } from './Icons';

const STATUS_LABELS = {
  PENDING: 'Chờ thanh toán',
  PAID: 'Đã thanh toán',
  SHIPPING: 'Đang giao hàng',
  DELIVERED: 'Đã giao hàng',
  CANCELLED: 'Đã hủy',
};

const ACTION_LABELS = {
  SHIPPING: 'Giao vận chuyển',
  DELIVERED: 'Xác nhận đã giao',
  CANCELLED: 'Hủy đơn hàng',
  PAID: 'Xác nhận thanh toán',
};

const FLOW_STEPS = [
  { key: 'PENDING', label: 'Đặt hàng' },
  { key: 'PAID', label: 'Thanh toán' },
  { key: 'SHIPPING', label: 'Đang giao' },
  { key: 'DELIVERED', label: 'Hoàn tất' },
];

export default function OrdersView({ orders, user, onRefresh, onTransition, onOpenAuth }) {
  if (!user) {
    return (
      <div className="panel" style={{ textAlign: 'center', padding: 52, marginTop: 28 }}>
        <h3 style={{ fontFamily: "'Lora', Georgia, serif", fontSize: 22 }}>
          Đăng nhập để theo dõi đơn hàng
        </h3>
        <p style={{ color: 'var(--muted)', margin: '8px 0 20px', fontSize: 14 }}>
          Xem trạng thái giao hàng, hóa đơn và lịch sử mua sách của bạn tại BookVerse.
        </p>
        <button className="btn btn-accent" onClick={onOpenAuth}>
          Đăng nhập ngay
        </button>
      </div>
    );
  }

  return (
    <div style={{ paddingTop: 28, paddingBottom: 56 }}>
      <div className="section-head">
        <div>
          <h2 className="section-title">
            {user.role === 'admin' ? 'Quản lý đơn hàng' : 'Đơn hàng của tôi'}
          </h2>
          <p className="section-sub">
            Theo dõi trạng thái thanh toán và hành trình giao sách của bạn.
          </p>
        </div>
        <button className="btn btn-outline btn-sm" onClick={onRefresh}>
          Làm mới
        </button>
      </div>

      {orders.length === 0 ? (
        <div className="panel" style={{ textAlign: 'center', padding: 48, color: 'var(--muted)' }}>
          Bạn chưa có đơn hàng nào. Hãy khám phá cửa hàng sách và đặt đơn đầu tiên nhé!
        </div>
      ) : (
        orders.map((order) => {
          const stepIndex = FLOW_STEPS.findIndex((s) => s.key === order.status);
          return (
            <div className="panel" key={order.id}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <h3 style={{ fontFamily: "'Lora', Georgia, serif" }}>Đơn hàng #{order.id}</h3>
                    <span className={`status-badge status-${order.status}`}>
                      {STATUS_LABELS[order.status] || order.status}
                    </span>
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>
                    Người nhận: <strong style={{ color: 'var(--ink)' }}>{order.customer_name}</strong> •{' '}
                    {order.shipping_address}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                    Thanh toán: <strong>{order.payment_method.toUpperCase()}</strong>
                    {order.payment_ref && ` • Mã GD: ${order.payment_ref}`}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="price" style={{ color: 'var(--accent)' }}>
                    {formatVND(order.total_amount)}
                  </div>
                  {order.discount_amount > 0 && (
                    <div style={{ fontSize: 12, color: 'var(--success)', fontWeight: 600 }}>
                      Đã giảm {formatVND(order.discount_amount)} ({order.discount_code})
                    </div>
                  )}
                </div>
              </div>

              {order.status !== 'CANCELLED' && (
                <div className="order-steps">
                  {FLOW_STEPS.map((st, idx) => {
                    const done = stepIndex >= idx;
                    return (
                      <div key={st.key} className={`order-step ${done ? 'done' : ''}`}>
                        <span className="order-step-dot">
                          {done ? <IconCheck size={12} /> : idx + 1}
                        </span>
                        <span>{st.label}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              <div style={{ background: 'var(--bg)', borderRadius: 12, padding: 14, marginTop: 12 }}>
                {order.items.map((item, idx) => (
                  <div key={idx} className="quote-line" style={{ fontSize: 13.5 }}>
                    <span>
                      {item.decorated_description || item.title} × <strong>{item.quantity}</strong>
                    </span>
                    <strong>{formatVND(item.line_total)}</strong>
                  </div>
                ))}
              </div>

              {user.role === 'admin' && order.allowed_next_states?.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 14 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--muted)' }}>
                    Cập nhật trạng thái:
                  </span>
                  {order.allowed_next_states.map((nextState) => (
                    <button
                      key={nextState}
                      className={`btn btn-sm ${nextState === 'CANCELLED' ? 'btn-danger' : 'btn-primary'}`}
                      onClick={() => onTransition(order.id, nextState)}
                    >
                      {ACTION_LABELS[nextState] || nextState}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
