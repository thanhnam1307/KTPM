const API_BASE = import.meta.env.VITE_API_BASE || '';

function getAuthHeaders() {
  const token = localStorage.getItem('bv_token');
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...getAuthHeaders(),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(
      typeof data.detail === 'string'
        ? data.detail
        : data.detail?.message || data.message || `Lỗi HTTP ${res.status}`
    );
    err.status = res.status;
    err.payload = data.detail || data;
    throw err;
  }
  return data;
}

export const api = {
  bootstrap: () => request('/api/bootstrap'),
  getArchitecture: () => request('/api/system/architecture'),

  // Auth
  login: (email, password) =>
    request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (payload) =>
    request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getMe: () => request('/api/auth/me'),
  updateProfile: (payload) =>
    request('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  changePassword: (payload) =>
    request('/api/auth/password', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  // Books
  listBooks: (params = {}) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'all') {
        q.set(k, String(v));
      }
    });
    const qs = q.toString();
    return request(`/api/books${qs ? `?${qs}` : ''}`);
  },
  quoteBook: (book_id, quantity, addons) =>
    request('/api/books/quote', {
      method: 'POST',
      body: JSON.stringify({ book_id, quantity, addons }),
    }),
  createBook: (payload) =>
    request('/api/books', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateBook: (id, payload) =>
    request(`/api/books/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteBook: (id) =>
    request(`/api/books/${id}`, {
      method: 'DELETE',
    }),

  // Orders & Discounts
  previewDiscount: (subtotal, couponCode) =>
    request(
      `/api/orders/preview-discount?subtotal=${encodeURIComponent(subtotal)}&coupon_code=${encodeURIComponent(
        couponCode || ''
      )}`
    ),
  checkout: (payload) =>
    request('/api/orders/checkout', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listOrders: () => request('/api/orders'),
  transitionOrder: (orderId, target_status, note = '') =>
    request(`/api/orders/${orderId}/transition`, {
      method: 'POST',
      body: JSON.stringify({ target_status, note }),
    }),

  // Notifications
  listNotifications: () => request('/api/notifications'),
  markAllNotificationsRead: () =>
    request('/api/notifications/read-all', { method: 'POST' }),
};

export function formatVND(value) {
  return `${Math.round(Number(value || 0)).toLocaleString('vi-VN')}đ`;
}
