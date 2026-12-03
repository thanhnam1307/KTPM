import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { api, formatVND } from '../api';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from '../animations';
import BookCoverArt from './BookCoverArt';
import BookCard from './BookCard';
import {
  IconBag,
  IconBook,
  IconCheck,
  IconGift,
  IconHeart,
  IconRefresh,
  IconShield,
  IconStar,
  IconTruck,
} from './Icons';

const DEFAULT_REVIEWS = [
  {
    id: 'r1',
    author: 'Trần Hoàng Nam',
    rating: 5,
    date: '12/11/2026',
    comment: 'Sách in rất đẹp, giấy dày mịn không chói mắt. Đóng gói cực kỳ cẩn thận, giao nhanh trong 24h!',
    verified: true,
  },
  {
    id: 'r2',
    author: 'Lê Thảo Vy',
    rating: 5,
    date: '04/11/2026',
    comment: 'Nội dung sâu sắc, rất đáng tiền. Mình chọn thêm gói bọc quà + bản Ebook thấy cực kỳ tiện lợi.',
    verified: true,
  },
  {
    id: 'r3',
    author: 'Phạm Quốc Bảo',
    rating: 4,
    date: '28/10/2026',
    comment: 'Bản dịch dễ hiểu, trình bày rõ ràng. Sẽ tiếp tục ủng hộ BookVerse ở những cuốn tiếp theo.',
    verified: true,
  },
];

export default function BookDetailPage({
  book,
  allBooks,
  addons,
  user,
  wishlist,
  onToggleLike,
  onAddToCart,
  onBuyNow,
  onSelectBook,
  onFilterByCategory,
  onFilterByAuthor,
  onBackToStore,
  notify,
}) {
  const [selectedAddons, setSelectedAddons] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [quote, setQuote] = useState(null);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [activeInfoTab, setActiveInfoTab] = useState('desc');
  const [showSample, setShowSample] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const [reviews, setReviews] = useState(DEFAULT_REVIEWS);
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState('');

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setSelectedAddons([]);
    setQuantity(1);
    setActiveInfoTab('desc');
    setShowSample(false);
  }, [book?.id]);

  useEffect(() => {
    if (!book) return;
    let active = true;
    setLoadingQuote(true);
    api
      .quoteBook(book.id, quantity, selectedAddons)
      .then((res) => active && setQuote(res))
      .catch(() => {})
      .finally(() => active && setLoadingQuote(false));
    return () => {
      active = false;
    };
  }, [book, quantity, selectedAddons]);

  if (!book) {
    return (
      <div className="checkout-empty panel">
        <h2 className="section-title">Không tìm thấy cuốn sách này</h2>
        <button className="btn btn-accent" style={{ marginTop: 16 }} onClick={onBackToStore}>
          Quay lại cửa hàng
        </button>
      </div>
    );
  }

  const isLiked = wishlist.includes(book.id);
  const originalPrice = Math.round((book.price * 1.18) / 1000) * 1000;
  const discountPct = Math.round(((originalPrice - book.price) / originalPrice) * 100);
  const relatedBooks = allBooks
    .filter((b) => b.id !== book.id && b.category === book.category)
    .concat(allBooks.filter((b) => b.id !== book.id && b.category !== book.category))
    .slice(0, 4);

  const toggleAddon = (code) => {
    setSelectedAddons((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const buildPayload = () => ({
    book,
    quantity,
    addons: selectedAddons,
    unit_price: quote ? quote.unit_price : book.price,
    decorated_description: quote ? quote.decorated_description : book.title,
  });

  const handleAdd = () => {
    onAddToCart(buildPayload());
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1400);
  };

  const handleReviewSubmit = (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    setReviews((prev) => [
      {
        id: `u-${Date.now()}`,
        author: user ? user.full_name : 'Độc giả BookVerse',
        rating: newRating,
        date: new Date().toLocaleDateString('vi-VN'),
        comment: newComment.trim(),
        verified: Boolean(user),
      },
      ...prev,
    ]);
    setNewComment('');
    notify('Cảm ơn bạn đã gửi đánh giá cho cuốn sách này!');
  };

  return (
    <div className="pdp-page">
      {/* Breadcrumb */}
      <nav className="breadcrumb">
        <button type="button" onClick={onBackToStore}>
          Trang chủ
        </button>
        <span>/</span>
        <button type="button" onClick={() => onFilterByCategory(book.category)}>
          {book.category}
        </button>
        <span>/</span>
        <span className="breadcrumb-current">{book.title}</span>
      </nav>

      {/* Main Golden Triangle PDP */}
      <div className="pdp-main-card">
        {/* Left Visual Showcase */}
        <div className="pdp-gallery">
          <div className="pdp-stage">
            {discountPct > 0 && <span className="discount-ribbon">−{discountPct}%</span>}
            <motion.button
              whileTap={{ scale: 0.85 }}
              className={`wishlist-btn ${isLiked ? 'liked' : ''}`}
              onClick={() => onToggleLike(book.id)}
              title={isLiked ? 'Bỏ yêu thích' : 'Lưu vào yêu thích'}
            >
              <IconHeart size={18} filled={isLiked} />
            </motion.button>

            <motion.div
              initial={{ rotateY: 14, scale: 0.94, opacity: 0 }}
              animate={{ rotateY: 0, scale: 1, opacity: 1 }}
              whileHover={{ rotateY: -12, y: -6 }}
              transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
            >
              <BookCoverArt book={book} size="lg" />
            </motion.div>
          </div>

          <button
            type="button"
            className="btn btn-outline"
            style={{ width: '100%', marginTop: 14 }}
            onClick={() => setShowSample((s) => !s)}
          >
            <IconBook size={16} />
            <span>{showSample ? 'Đóng trích đoạn đọc thử' : 'Đọc thử trích đoạn'}</span>
          </button>

          <AnimatePresence>
            {showSample && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="sample-reader-box"
              >
                <div className="sample-reader-header">Trích đoạn chương mở đầu</div>
                <p>
                  “{book.title}” mở ra một góc nhìn thực tế và sâu sắc từ tác giả{' '}
                  <strong>{book.author}</strong>. {book.description} Từng chương sách được tổ chức
                  mạch lạc giúp người đọc dễ dàng ghi nhớ và áp dụng ngay vào thực tế hàng ngày.
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="pdp-trust-mini">
            <div>
              <IconShield size={16} />
              <span>Bản quyền chính hãng 100%</span>
            </div>
            <div>
              <IconTruck size={16} />
              <span>Freeship cho đơn từ 300.000đ</span>
            </div>
            <div>
              <IconRefresh size={16} />
              <span>Đổi trả miễn phí trong 30 ngày</span>
            </div>
          </div>
        </div>

        {/* Right Purchase Box */}
        <div className="pdp-info">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
            <button
              type="button"
              className="pdp-cat-chip"
              onClick={() => onFilterByCategory(book.category)}
            >
              {book.category}
            </button>
            <span className="pdp-isbn">ISBN: {book.isbn || 'Đang cập nhật'}</span>
          </div>

          <h1 className="pdp-title">{book.title}</h1>

          <div className="pdp-author-row">
            <span>
              Tác giả:{' '}
              <button
                type="button"
                className="pdp-author-link"
                onClick={() => onFilterByAuthor(book.author)}
              >
                {book.author}
              </button>
            </span>
            <span className="pdp-dot">•</span>
            <span className="rating-pill">
              <IconStar size={14} /> {book.rating?.toFixed(1)}
              <span style={{ color: 'var(--muted)', fontWeight: 500 }}>({reviews.length} đánh giá)</span>
            </span>
            <span className="pdp-dot">•</span>
            <span style={{ color: book.stock > 0 ? 'var(--success)' : 'var(--danger)', fontWeight: 700, fontSize: 13 }}>
              {book.stock > 0 ? `Còn ${book.stock} cuốn` : 'Tạm hết hàng'}
            </span>
          </div>

          {/* Commercial Price Banner */}
          <div className="pdp-price-panel">
            <div className="pdp-price-current">
              {formatVND(quote ? quote.unit_price : book.price)}
            </div>
            <div className="pdp-price-original">{formatVND(originalPrice)}</div>
            <span className="pdp-discount-badge">Tiết kiệm {discountPct}%</span>
            {loadingQuote && <span style={{ fontSize: 12, color: 'var(--muted)', marginLeft: 'auto' }}>Đang cập nhật...</span>}
          </div>

          <p className="pdp-short-desc">{book.description}</p>

          {/* Add-on Selector */}
          <div className="pdp-addons">
            <div className="pdp-block-label">
              <IconGift size={16} />
              <span>Tùy chọn dịch vụ kèm theo</span>
            </div>
            <div className="pdp-addon-grid">
              {addons.map((addon) => {
                const active = selectedAddons.includes(addon.code);
                return (
                  <motion.label
                    whileTap={{ scale: 0.98 }}
                    key={addon.code}
                    className={`pdp-addon-card ${active ? 'selected' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={() => toggleAddon(addon.code)}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 600 }}>{addon.name}</div>
                      <div style={{ fontSize: 12.5, color: 'var(--accent)', fontWeight: 700 }}>
                        +{formatVND(addon.price)}
                      </div>
                    </div>
                  </motion.label>
                );
              })}
            </div>
          </div>

          {/* Quantity & Subtotal */}
          <div className="pdp-qty-bar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <span style={{ fontSize: 13.5, fontWeight: 700 }}>Số lượng</span>
              <div className="qty-stepper">
                <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))}>
                  −
                </button>
                <span>{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(Math.max(1, book.stock), q + 1))}
                >
                  +
                </button>
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>Thành tiền ({quantity} cuốn)</div>
              <strong style={{ fontSize: 20, color: 'var(--accent)' }}>
                {formatVND(quote ? quote.line_total : book.price * quantity)}
              </strong>
            </div>
          </div>

          {/* Dual CTA */}
          <div className="pdp-cta-row">
            <motion.button
              whileTap={{ scale: 0.97 }}
              className={`btn ${justAdded ? 'btn-success-solid' : 'btn-outline'}`}
              style={{ flex: 1, padding: '14px 20px', fontSize: 14.5 }}
              disabled={book.stock <= 0}
              onClick={handleAdd}
            >
              {justAdded ? <IconCheck size={17} /> : <IconBag size={17} />}
              <span>{justAdded ? 'Đã thêm vào giỏ!' : 'Thêm vào giỏ hàng'}</span>
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.97 }}
              className="btn btn-accent"
              style={{ flex: 1, padding: '14px 20px', fontSize: 14.5 }}
              disabled={book.stock <= 0}
              onClick={() => onBuyNow(buildPayload())}
            >
              <span>{book.stock > 0 ? 'Mua ngay' : 'Tạm hết hàng'}</span>
            </motion.button>
          </div>
        </div>
      </div>

      {/* Progressive Disclosure Tabs: Description / Metadata / Reviews */}
      <div className="panel" style={{ marginTop: 24, padding: 0, overflow: 'hidden' }}>
        <div className="pdp-tabs-header">
          {[
            { key: 'desc', label: 'Giới thiệu sách' },
            { key: 'specs', label: 'Thông tin chi tiết' },
            { key: 'reviews', label: `Đánh giá độc giả (${reviews.length})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={`pdp-tab-btn ${activeInfoTab === tab.key ? 'active' : ''}`}
              onClick={() => setActiveInfoTab(tab.key)}
            >
              {tab.label}
              {activeInfoTab === tab.key && (
                <motion.span layoutId="pdpTabUnderline" className="pdp-tab-underline" transition={SPRING_SNAPPY} />
              )}
            </button>
          ))}
        </div>

        <div style={{ padding: 24 }}>
          <AnimatePresence mode="wait">
            {activeInfoTab === 'desc' && (
              <motion.div
                key="tab-desc"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                style={{ maxWidth: 800, lineHeight: 1.75, fontSize: 14.5, color: 'var(--ink-soft)' }}
              >
                <p style={{ marginBottom: 12 }}>{book.description}</p>
                <p>
                  Ấn bản phát hành tại <strong>BookVerse</strong> được in trên giấy kem chống lóa đạt
                  chuẩn, đóng gáy chắc chắn và hỗ trợ lựa chọn gói quà thủ công hoặc nhận kèm bản
                  Ebook PDF/EPUB để bạn có thể đọc mọi lúc mọi nơi trên điện thoại và máy tính bảng.
                </p>
              </motion.div>
            )}

            {activeInfoTab === 'specs' && (
              <motion.div
                key="tab-specs"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="specs-table"
              >
                <div><span>Tên sách</span><strong>{book.title}</strong></div>
                <div><span>Tác giả</span><strong>{book.author}</strong></div>
                <div><span>Thể loại</span><strong>{book.category}</strong></div>
                <div><span>Mã ISBN</span><strong>{book.isbn || 'Đang cập nhật'}</strong></div>
                <div><span>Năm xuất bản</span><strong>{book.published_year}</strong></div>
                <div><span>Hình thức</span><strong>Bìa mềm / Tùy chọn ấn bản chữ ký</strong></div>
                <div><span>Ngôn ngữ</span><strong>Tiếng Việt / Song ngữ chuẩn</strong></div>
                <div><span>Kho hàng</span><strong>{book.stock > 0 ? `Còn ${book.stock} cuốn` : 'Tạm hết hàng'}</strong></div>
              </motion.div>
            )}

            {activeInfoTab === 'reviews' && (
              <motion.div
                key="tab-reviews"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
              >
                <div className="reviews-layout">
                  <div className="reviews-list">
                    {reviews.map((rev) => (
                      <div key={rev.id} className="review-item">
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                          <div>
                            <strong>{rev.author}</strong>
                            {rev.verified && <span className="verified-tag">Đã mua hàng</span>}
                          </div>
                          <span style={{ fontSize: 12, color: 'var(--muted)' }}>{rev.date}</span>
                        </div>
                        <div style={{ display: 'flex', gap: 2, color: 'var(--gold)', marginBottom: 6 }}>
                          {Array.from({ length: rev.rating }).map((_, i) => (
                            <IconStar key={i} size={13} />
                          ))}
                        </div>
                        <p style={{ fontSize: 13.5, color: 'var(--ink-soft)' }}>{rev.comment}</p>
                      </div>
                    ))}
                  </div>

                  <form className="review-form" onSubmit={handleReviewSubmit}>
                    <h4 style={{ marginBottom: 10 }}>Viết đánh giá của bạn</h4>
                    <div className="field">
                      <label>Đánh giá sao</label>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            className={`star-pick ${newRating >= star ? 'active' : ''}`}
                            onClick={() => setNewRating(star)}
                          >
                            <IconStar size={16} />
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="field">
                      <label>Cảm nhận về cuốn sách</label>
                      <textarea
                        rows={3}
                        required
                        value={newComment}
                        onChange={(e) => setNewComment(e.target.value)}
                        placeholder="Chia sẻ trải nghiệm đọc sách của bạn..."
                      />
                    </div>
                    <button type="submit" className="btn btn-primary btn-sm">
                      Gửi đánh giá
                    </button>
                  </form>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Cross-sell Recommendations */}
      {relatedBooks.length > 0 && (
        <section style={{ marginTop: 36 }}>
          <div className="section-head">
            <div>
              <h2 className="section-title">Sách liên quan có thể bạn thích</h2>
              <p className="section-sub">Cùng chủ đề hoặc được nhiều độc giả chọn mua kèm</p>
            </div>
          </div>
          <div className="book-grid">
            {relatedBooks.map((item, idx) => (
              <BookCard
                key={item.id}
                book={item}
                index={idx}
                isLiked={wishlist.includes(item.id)}
                onToggleLike={onToggleLike}
                onInspect={onSelectBook}
                onQuickAdd={(b) =>
                  onAddToCart({
                    book: b,
                    quantity: 1,
                    addons: [],
                    unit_price: b.price,
                    decorated_description: b.title,
                  })
                }
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
