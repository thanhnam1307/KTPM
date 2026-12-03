import React from 'react';

const PALETTES = {
  'Công nghệ': { bg: '#162844', accent: '#38bdf8', foil: '#e0f2fe', motif: 'grid' },
  'Văn học': { bg: '#5c2c1d', accent: '#f59e0b', foil: '#fef3c7', motif: 'arch' },
  'Kỹ năng sống': { bg: '#1f3a34', accent: '#34d399', foil: '#d1fae5', motif: 'rings' },
  'Tâm lý học': { bg: '#3b1f54', accent: '#c084fc', foil: '#f3e8ff', motif: 'waves' },
  'Kinh tế': { bg: '#1e293b', accent: '#fbbf24', foil: '#fef3c7', motif: 'bars' },
  'Lịch sử': { bg: '#573619', accent: '#fb923c', foil: '#ffedd5', motif: 'compass' },
};

function CoverMotif({ motif, color }) {
  if (motif === 'grid') {
    return (
      <svg className="book3d-motif" viewBox="0 0 120 120" fill="none">
        <circle cx="90" cy="30" r="36" stroke={color} strokeWidth="1.2" opacity="0.35" />
        <circle cx="90" cy="30" r="20" stroke={color} strokeWidth="1.2" opacity="0.55" />
        <path d="M12 96H108M12 80H108M40 16V108M76 16V108" stroke={color} strokeWidth="0.8" opacity="0.22" />
      </svg>
    );
  }
  if (motif === 'arch') {
    return (
      <svg className="book3d-motif" viewBox="0 0 120 120" fill="none">
        <path d="M24 115V56a36 36 0 0 1 72 0v59" stroke={color} strokeWidth="1.4" opacity="0.38" />
        <path d="M36 115V58a24 24 0 0 1 48 0v57" stroke={color} strokeWidth="1" opacity="0.25" />
        <circle cx="60" cy="48" r="8" fill={color} opacity="0.32" />
      </svg>
    );
  }
  if (motif === 'rings') {
    return (
      <svg className="book3d-motif" viewBox="0 0 120 120" fill="none">
        <circle cx="84" cy="84" r="42" stroke={color} strokeWidth="1.2" opacity="0.28" />
        <circle cx="84" cy="84" r="28" stroke={color} strokeWidth="1.2" opacity="0.4" />
        <circle cx="84" cy="84" r="14" fill={color} opacity="0.28" />
      </svg>
    );
  }
  if (motif === 'waves') {
    return (
      <svg className="book3d-motif" viewBox="0 0 120 120" fill="none">
        <path d="M0 38Q30 18 60 38T120 38" stroke={color} strokeWidth="1.3" opacity="0.38" />
        <path d="M0 58Q30 38 60 58T120 58" stroke={color} strokeWidth="1.3" opacity="0.3" />
        <path d="M0 78Q30 58 60 78T120 78" stroke={color} strokeWidth="1.3" opacity="0.22" />
      </svg>
    );
  }
  if (motif === 'bars') {
    return (
      <svg className="book3d-motif" viewBox="0 0 120 120" fill="none">
        <rect x="20" y="72" width="14" height="36" rx="2" fill={color} opacity="0.22" />
        <rect x="44" y="54" width="14" height="54" rx="2" fill={color} opacity="0.3" />
        <rect x="68" y="34" width="14" height="74" rx="2" fill={color} opacity="0.38" />
        <rect x="92" y="18" width="14" height="90" rx="2" fill={color} opacity="0.46" />
      </svg>
    );
  }
  return (
    <svg className="book3d-motif" viewBox="0 0 120 120" fill="none">
      <circle cx="60" cy="60" r="40" stroke={color} strokeWidth="1.2" opacity="0.35" />
      <polygon points="60,22 68,52 98,60 68,68 60,98 52,68 22,60 52,52" stroke={color} strokeWidth="1" opacity="0.35" />
    </svg>
  );
}

export default function BookCoverArt({ book, size = 'md' }) {
  const palette = PALETTES[book.category] || {
    bg: book.cover_color || '#1e3a5f',
    accent: '#fbbf24',
    foil: '#fef3c7',
    motif: 'rings',
  };

  const baseColor = book.cover_color || palette.bg;

  return (
    <div
      className={`book3d book3d-${size}`}
      style={{
        '--book-bg': baseColor,
        '--book-accent': palette.accent,
        '--book-foil': palette.foil,
      }}
    >
      <div className="book3d-pages" />
      <div className="book3d-front">
        <div className="book3d-spine" />
        <CoverMotif motif={palette.motif} color={palette.accent} />
        <div className="book3d-inner">
          <div className="book3d-top">
            <span className="book3d-edition">{book.category}</span>
            <span className="book3d-year">{book.published_year}</span>
          </div>
          <div className="book3d-divider" />
          <h4 className="book3d-title">{book.title}</h4>
          <div className="book3d-bottom">
            <span className="book3d-author">{book.author}</span>
            <span className="book3d-imprint">BOOKVERSE</span>
          </div>
        </div>
      </div>
    </div>
  );
}
