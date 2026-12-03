import React from 'react';
import { motion } from 'framer-motion';
import { drawerVariants, modalBackdropVariants } from '../animations';
import { IconClose } from './Icons';

export default function NotificationsDrawer({ notifications, onClose, onMarkAllRead }) {
  const visibleNotifs = notifications.filter((n) => n.channel === 'IN_APP');

  return (
    <motion.div
      className="drawer-backdrop"
      variants={modalBackdropVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      onClick={onClose}
    >
      <motion.div
        className="drawer"
        variants={drawerVariants}
        initial="hidden"
        animate="visible"
        exit="exit"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-header">
          <div>
            <h3 style={{ fontFamily: "'Lora', Georgia, serif", fontSize: 20 }}>Thông báo của bạn</h3>
            <span style={{ fontSize: 12, color: 'var(--muted)' }}>
              Cập nhật đơn hàng và ưu đãi từ BookVerse
            </span>
          </div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <button className="btn btn-outline btn-sm" onClick={onMarkAllRead}>
              Đã đọc hết
            </button>
            <button className="btn-ghost" onClick={onClose}>
              <IconClose size={19} />
            </button>
          </div>
        </div>

        <div className="drawer-body">
          {visibleNotifs.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 40, color: 'var(--muted)' }}>
              Bạn chưa có thông báo mới nào.
            </div>
          ) : (
            visibleNotifs.map((n, idx) => (
              <motion.div
                key={n.id}
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.04, duration: 0.25 }}
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: 14,
                  padding: 14,
                  marginBottom: 10,
                  background: n.is_read ? '#fff' : 'var(--accent-soft)',
                }}
              >
                <strong style={{ fontSize: 14 }}>{n.title}</strong>
                <p style={{ fontSize: 13, color: '#334155', margin: '6px 0 4px', whiteSpace: 'pre-line' }}>
                  {n.body}
                </p>
                <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                  {new Date(n.created_at).toLocaleString('vi-VN')}
                </div>
              </motion.div>
            ))
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
