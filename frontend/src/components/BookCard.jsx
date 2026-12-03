import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { formatVND } from '../api';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from '../animations';
import BookCoverArt from './BookCoverArt';
import { IconBag, IconCheck, IconHeart, IconStar } from './Icons';

export default function BookCard({ book, index = 0, isLiked, onToggleLike, onInspect, onQuickAdd }) {
  const [addedFeedback, setAddedFeedback] = useState(false);

  const isHot = book.rating >= 4.9;
  const originalPrice = Math.round((book.price * 1.18) / 1000) * 1000;
  const discountPct = Math.round(((originalPrice - book.price) / originalPrice) * 100);
  const stockClass = book.stock === 0 ? 'out' : book.stock <= 5 ? 'low' : '';
  const stockLabel = book.stock === 0 ? 'Tạm hết hàng' : `Còn ${book.stock}`;

  const handleQuickAdd = (e) => {
    e.stopPropagation();
    onQuickAdd(book);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1100);
  };

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{
        duration: 0.32,
        delay: Math.min(index * 0.035, 0.24),
        ease: EASE_OUT_EXPO,
        layout: { type: 'spring', stiffness: 320, damping: 30 },
      }}
      whileHover={{ y: -5 }}
      className="book-card"
    >
      <div className="book-stage" onClick={() => onInspect(book)}>
        <div className="book-stage-shimmer" />
        <div className="book-badges-left">
          <span className="book-badge-discount">−{discountPct}%</span>
          {isHot && <span className="book-badge-hot">Bán chạy</span>}
        </div>

        <motion.button
          whileTap={{ scale: 0.8 }}
          animate={isLiked ? { scale: [1, 1.32, 0.92, 1] } : { scale: 1 }}
          transition={{ duration: 0.35 }}
          className={`wishlist-btn ${isLiked ? 'liked' : ''}`}
          title={isLiked ? 'Bỏ yêu thích' : 'Lưu vào yêu thích'}
          onClick={(e) => {
            e.stopPropagation();
            onToggleLike(book.id);
          }}
        >
          <IconHeart size={16} filled={isLiked} />
        </motion.button>

        <BookCoverArt book={book} size="md" />
      </div>

      <div className="book-body">
        <div className="book-meta-row">
          <span className="book-cat-label">{book.category}</span>
          <span className="rating-pill">
            <IconStar size={12} />
            {book.rating?.toFixed(1)}
          </span>
        </div>

        <h3 className="book-card-title" onClick={() => onInspect(book)}>
          {book.title}
        </h3>
        <div className="book-card-author">{book.author}</div>

        <div className="book-footer">
          <div>
            <div className="price-stack">
              <span className="price">{formatVND(book.price)}</span>
              <span className="price-strike">{formatVND(originalPrice)}</span>
            </div>
            <span className={`stock-sub ${stockClass}`}>{stockLabel}</span>
          </div>

          <motion.button
            whileHover={book.stock > 0 ? { scale: 1.04 } : {}}
            whileTap={book.stock > 0 ? { scale: 0.93 } : {}}
            transition={SPRING_SNAPPY}
            className={`btn btn-sm ${addedFeedback ? 'btn-success-solid' : 'btn-primary'}`}
            disabled={book.stock <= 0}
            onClick={handleQuickAdd}
          >
            {addedFeedback ? <IconCheck size={14} /> : <IconBag size={14} />}
            <span>{addedFeedback ? 'Đã thêm' : 'Thêm'}</span>
          </motion.button>
        </div>
      </div>
    </motion.article>
  );
}
