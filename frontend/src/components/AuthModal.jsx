import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { api } from '../api';
import { modalBackdropVariants, modalCardVariants } from '../animations';
import { IconClose } from './Icons';

export default function AuthModal({ onClose, onAuthSuccess }) {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('khachhang@bookverse.vn');
  const [password, setPassword] = useState('123456');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('0901234567');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res =
        mode === 'login'
          ? await api.login(email, password)
          : await api.register({ email, password, full_name: fullName, phone });
      onAuthSuccess(res);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      className="backdrop"
      variants={modalBackdropVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      onClick={onClose}
    >
      <motion.div
        className="modal"
        style={{ maxWidth: 430 }}
        variants={modalCardVariants}
        initial="hidden"
        animate="visible"
        exit="exit"
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <h3 style={{ fontFamily: "'Lora', Georgia, serif", fontSize: 21 }}>
              {mode === 'login' ? 'Đăng nhập BookVerse' : 'Tạo tài khoản mới'}
            </h3>
            <p style={{ fontSize: 12.5, color: 'var(--muted)' }}>
              {mode === 'login'
                ? 'Chào mừng bạn quay lại nhà sách BookVerse'
                : 'Đăng ký để nhận ngay mã giảm giá BOOK10'}
            </p>
          </div>
          <button className="btn-ghost" onClick={onClose}>
            <IconClose size={19} />
          </button>
        </div>

        {error && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            style={{
              padding: 10,
              borderRadius: 10,
              background: 'var(--danger-bg)',
              color: 'var(--danger)',
              fontSize: 13,
              marginBottom: 12,
            }}
          >
            {error}
          </motion.div>
        )}

        <form onSubmit={handleSubmit}>
          {mode === 'register' && (
            <>
              <div className="field">
                <label>Họ và tên</label>
                <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Nguyễn Văn A" />
              </div>
              <div className="field">
                <label>Số điện thoại</label>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
            </>
          )}
          <div className="field">
            <label>Email</label>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="field">
            <label>Mật khẩu</label>
            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <motion.button
            whileTap={{ scale: 0.97 }}
            className="btn btn-accent"
            style={{ width: '100%', padding: '12px 18px' }}
            disabled={loading}
          >
            {loading ? 'Đang xử lý...' : mode === 'login' ? 'Đăng nhập' : 'Đăng ký tài khoản'}
          </motion.button>
        </form>

        <div style={{ marginTop: 16, textAlign: 'center', fontSize: 13 }}>
          {mode === 'login' ? (
            <>
              Chưa có tài khoản?{' '}
              <button
                type="button"
                style={{ border: 'none', background: 'none', color: 'var(--accent)', fontWeight: 700, cursor: 'pointer' }}
                onClick={() => setMode('register')}
              >
                Đăng ký ngay
              </button>
            </>
          ) : (
            <>
              Đã có tài khoản?{' '}
              <button
                type="button"
                style={{ border: 'none', background: 'none', color: 'var(--accent)', fontWeight: 700, cursor: 'pointer' }}
                onClick={() => setMode('login')}
              >
                Quay lại đăng nhập
              </button>
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
