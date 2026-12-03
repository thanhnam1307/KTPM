import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { IconCheck, IconLogout, IconShield, IconUser } from './Icons';

export default function ProfilePage({
  user,
  ordersCount,
  wishlistCount,
  onProfileUpdated,
  onOpenAuth,
  onViewOrders,
  onLogout,
  notify,
}) {
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdError, setPwdError] = useState('');
  const [pwdSuccess, setPwdSuccess] = useState('');

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (user) {
      setFullName(user.full_name || '');
      setPhone(user.phone || '');
      setAddress(user.address || '');
    }
  }, [user]);

  if (!user) {
    return (
      <div className="checkout-empty panel">
        <div style={{ marginBottom: 12, opacity: 0.4 }}>
          <IconUser size={44} />
        </div>
        <h2 style={{ fontFamily: "'Lora', Georgia, serif", fontSize: 22 }}>
          Đăng nhập để quản lý tài khoản
        </h2>
        <p style={{ color: 'var(--muted)', margin: '8px 0 20px', fontSize: 14 }}>
          Cập nhật họ tên, số điện thoại, địa chỉ giao hàng mặc định và bảo mật mật khẩu của bạn.
        </p>
        <button className="btn btn-accent" onClick={onOpenAuth}>
          Đăng nhập ngay
        </button>
      </div>
    );
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileMsg('');
    setSavingProfile(true);
    try {
      const res = await api.updateProfile({
        full_name: fullName,
        phone,
        address,
      });
      onProfileUpdated(res);
      setProfileMsg('Đã lưu thay đổi thông tin cá nhân thành công!');
      notify('Cập nhật thông tin cá nhân thành công');
    } catch (err) {
      notify(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwdError('');
    setPwdSuccess('');
    if (newPassword.length < 6) {
      setPwdError('Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('Xác nhận mật khẩu mới không khớp.');
      return;
    }
    setSavingPwd(true);
    try {
      await api.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setPwdSuccess('Đổi mật khẩu thành công!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notify('Đã cập nhật mật khẩu mới');
    } catch (err) {
      setPwdError(err.message);
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="checkout-page">
      <div className="section-head" style={{ marginBottom: 22 }}>
        <div>
          <h1 className="section-title">Thông tin cá nhân</h1>
          <p className="section-sub">
            Quản lý hồ sơ, địa chỉ giao hàng mặc định và bảo mật tài khoản của bạn.
          </p>
        </div>
      </div>

      <div className="profile-grid">
        {/* Left Account Summary Card */}
        <aside>
          <div className="panel profile-card">
            <div className="profile-avatar-lg">
              {user.full_name?.trim().charAt(0).toUpperCase() || 'U'}
            </div>
            <h3 style={{ fontFamily: "'Lora', Georgia, serif", fontSize: 20, marginBottom: 2 }}>
              {user.full_name}
            </h3>
            <div style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 12 }}>{user.email}</div>

            <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginBottom: 20 }}>
              <span className="status-badge status-PAID">
                Hạng {user.tier || 'STANDARD'}
              </span>
              {user.role === 'admin' && (
                <span className="status-badge status-SHIPPING">Quản trị viên</span>
              )}
            </div>

            <div className="profile-stats">
              <div>
                <strong>{ordersCount}</strong>
                <span>Đơn hàng</span>
              </div>
              <div>
                <strong>{wishlistCount}</strong>
                <span>Sách yêu thích</span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 20 }}>
              <button className="btn btn-outline" style={{ width: '100%' }} onClick={onViewOrders}>
                Xem đơn hàng của tôi
              </button>
              <button className="btn btn-danger" style={{ width: '100%' }} onClick={onLogout}>
                <IconLogout size={15} />
                <span>Đăng xuất</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Right Edit Forms */}
        <div className="profile-main">
          <section className="panel">
            <div className="checkout-section-head">
              <span className="checkout-section-num">
                <IconUser size={15} />
              </span>
              <div>
                <h3>Chỉnh sửa hồ sơ cá nhân</h3>
                <p>Địa chỉ giao hàng mặc định sẽ tự động điền sẵn khi bạn đặt sách.</p>
              </div>
            </div>

            {profileMsg && (
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: 10,
                  background: 'var(--success-bg)',
                  color: 'var(--success)',
                  fontSize: 13,
                  fontWeight: 600,
                  marginBottom: 14,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <IconCheck size={15} />
                <span>{profileMsg}</span>
              </div>
            )}

            <form onSubmit={handleSaveProfile}>
              <div className="field">
                <label>Email đăng nhập (không thể thay đổi)</label>
                <input
                  value={user.email}
                  disabled
                  style={{ background: 'var(--bg)', color: 'var(--muted)', cursor: 'not-allowed' }}
                />
              </div>

              <div className="form-grid-2">
                <div className="field">
                  <label>Họ và tên *</label>
                  <input
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nhập họ và tên"
                  />
                </div>
                <div className="field">
                  <label>Số điện thoại *</label>
                  <input
                    required
                    minLength={8}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0901234567"
                  />
                </div>
              </div>

              <div className="field">
                <label>Địa chỉ giao hàng mặc định</label>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Số nhà, tên đường, phường/xã, quận/huyện, tỉnh/thành phố"
                />
              </div>

              <button type="submit" className="btn btn-accent" disabled={savingProfile}>
                {savingProfile ? 'Đang lưu...' : 'Lưu thông tin cá nhân'}
              </button>
            </form>
          </section>

          <section className="panel">
            <div className="checkout-section-head">
              <span className="checkout-section-num">
                <IconShield size={15} />
              </span>
              <div>
                <h3>Đổi mật khẩu</h3>
                <p>Nên sử dụng mật khẩu mạnh để bảo vệ tài khoản của bạn.</p>
              </div>
            </div>

            {pwdError && (
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: 10,
                  background: 'var(--danger-bg)',
                  color: 'var(--danger)',
                  fontSize: 13,
                  marginBottom: 14,
                }}
              >
                {pwdError}
              </div>
            )}

            {pwdSuccess && (
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: 10,
                  background: 'var(--success-bg)',
                  color: 'var(--success)',
                  fontSize: 13,
                  fontWeight: 600,
                  marginBottom: 14,
                }}
              >
                {pwdSuccess}
              </div>
            )}

            <form onSubmit={handleChangePassword}>
              <div className="field">
                <label>Mật khẩu hiện tại *</label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>
              <div className="form-grid-2">
                <div className="field">
                  <label>Mật khẩu mới *</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Xác nhận mật khẩu mới *</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>
              </div>
              <button type="submit" className="btn btn-primary" disabled={savingPwd}>
                {savingPwd ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
