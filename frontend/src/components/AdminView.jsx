import React, { useState } from 'react';
import { api, formatVND } from '../api';

export default function AdminView({ books, onChanged, notify }) {
  const [form, setForm] = useState({
    title: '',
    author: '',
    category: 'Công nghệ',
    price: 250000,
    stock: 15,
    description: '',
    isbn: '',
    cover_color: '#1d4ed8',
    published_year: 2025,
  });

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.createBook({
        ...form,
        price: Number(form.price),
        stock: Number(form.stock),
        published_year: Number(form.published_year),
      });
      notify('Đã thêm sách mới thành công!');
      setForm({
        title: '',
        author: '',
        category: 'Công nghệ',
        price: 250000,
        stock: 15,
        description: '',
        isbn: '',
        cover_color: '#1d4ed8',
        published_year: 2025,
      });
      onChanged();
    } catch (err) {
      notify(err.message);
    }
  };

  const handleRestock = async (book) => {
    try {
      await api.updateBook(book.id, { stock: book.stock + 10 });
      notify(`Đã nhập thêm +10 cuốn cho "${book.title}"`);
      onChanged();
    } catch (err) {
      notify(err.message);
    }
  };

  const handleDelete = async (book) => {
    if (!window.confirm(`Xóa sách "${book.title}"?`)) return;
    try {
      await api.deleteBook(book.id);
      notify(`Đã xóa "${book.title}"`);
      onChanged();
    } catch (err) {
      notify(err.message);
    }
  };

  return (
    <div style={{ paddingTop: 22, paddingBottom: 48 }}>
      <h2 style={{ marginBottom: 14 }}>Quản trị Danh mục Sách</h2>

      <div className="panel">
        <h3 style={{ marginBottom: 12 }}>Thêm sách mới</h3>
        <form onSubmit={handleCreate} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
          <div className="field">
            <label>Tên sách *</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div className="field">
            <label>Tác giả *</label>
            <input required value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} />
          </div>
          <div className="field">
            <label>Thể loại *</label>
            <input required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
          </div>
          <div className="field">
            <label>Giá bán (VNĐ) *</label>
            <input type="number" required value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
          </div>
          <div className="field">
            <label>Tồn kho *</label>
            <input type="number" required value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} />
          </div>
          <div className="field">
            <label>Màu bìa</label>
            <input type="color" value={form.cover_color} onChange={(e) => setForm({ ...form, cover_color: e.target.value })} />
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>Mô tả ngắn</label>
            <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div>
            <button className="btn btn-primary" type="submit">
              + Thêm sách mới
            </button>
          </div>
        </form>
      </div>

      <div className="panel">
        <h3 style={{ marginBottom: 12 }}>Kho sách hiện tại ({books.length} đầu sách)</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Tên sách</th>
                <th>Thể loại</th>
                <th>Giá</th>
                <th>Tồn kho</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {books.map((b) => (
                <tr key={b.id}>
                  <td>#{b.id}</td>
                  <td>
                    <strong>{b.title}</strong>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>{b.author}</div>
                  </td>
                  <td>{b.category}</td>
                  <td>{formatVND(b.price)}</td>
                  <td>
                    <strong>{b.stock}</strong>
                  </td>
                  <td style={{ display: 'flex', gap: 6 }}>
                    <button className="btn btn-outline btn-sm" onClick={() => handleRestock(b)}>
                      +10 kho
                    </button>
                    <button className="btn btn-danger btn-sm" onClick={() => handleDelete(b)}>
                      Xóa
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
