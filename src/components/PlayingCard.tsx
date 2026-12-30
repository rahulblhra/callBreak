import React from 'react';
import type { Card, Rank, Suit } from '../game/types';
import { formatRank, SUIT_META } from '../game/engine';

interface PlayingCardProps {
  card?: Card;
  faceDown?: boolean;
  className?: string;
  style?: React.CSSProperties;
  isLegal?: boolean;
  isSelected?: boolean;
  isWinning?: boolean;
  isShaking?: boolean;
  isTrump?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'hand';
  onClick?: () => void;
  ariaLabel?: string;
}

function SuitGlyph({
  suit,
  className = '',
  size,
}: {
  suit: Suit;
  className?: string;
  size?: number | string;
}) {
  const props = {
    viewBox: '0 0 24 24',
    className,
    width: size,
    height: size,
    fill: 'currentColor',
    'aria-hidden': true as const,
  };
  switch (suit) {
    case 'S':
      return (
        <svg {...props}>
          <path d="M12 2.2C8.6 6.8 4 10.1 4 14.3 4 17.1 6.1 19 8.6 19c1.5 0 2.7-.6 3.4-1.6V19c-.2 1.2-.8 2.2-1.8 2.8h3.6c-1-.6-1.6-1.6-1.8-2.8v-1.6c.7 1 1.9 1.6 3.4 1.6 2.5 0 4.6-1.9 4.6-4.7 0-4.2-4.6-7.5-8-12.1z" />
        </svg>
      );
    case 'H':
      return (
        <svg {...props}>
          <path d="M12 20.6l-1.2-1.1C6.1 15.2 3 12.4 3 8.9 3 6.1 5.2 4 7.9 4c1.6 0 3.1.8 4.1 2 1-1.2 2.5-2 4.1-2C18.8 4 21 6.1 21 8.9c0 3.5-3.1 6.3-7.8 10.6L12 20.6z" />
        </svg>
      );
    case 'D':
      return (
        <svg {...props}>
          <path d="M12 2.3L19.8 12 12 21.7 4.2 12 12 2.3z" />
        </svg>
      );
    case 'C':
      return (
        <svg {...props}>
          <path d="M12 3a4.2 4.2 0 0 0-3.7 6.2 4.2 4.2 0 1 0-1.4 8.2c1.8 0 3.4-1.1 4-2.7l.3 2.8c-.2 1.4-.9 2.6-2 3.3h5.6c-1.1-.7-1.8-1.9-2-3.3l.3-2.8c.6 1.6 2.2 2.7 4 2.7a4.2 4.2 0 1 0-1.4-8.2A4.2 4.2 0 0 0 12 3z" />
        </svg>
      );
  }
}

function CourtEmblem({ rank, suit }: { rank: Rank; suit: Suit }) {
  const accent = SUIT_META[suit].isRed ? '#b8252a' : '#1b262e';
  if (rank === 14 && suit === 'S') {
    // Signature ornate Ace of Spades
    return (
      <div className="card-center-art card-ace-spade">
        <svg viewBox="0 0 64 64" className="ace-ornament" aria-hidden="true">
          <circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 2.5" opacity="0.4" />
          <path
            d="M32 9c-7.8 10.2-17.5 17-17.5 26.2 0 5.8 4.4 9.8 9.6 9.8 3 0 5.5-1.4 6.8-3.5-.3 3.4-1.4 6.1-3.8 7.9h9.8c-2.4-1.8-3.5-4.5-3.8-7.9 1.3 2.1 3.8 3.5 6.8 3.5 5.2 0 9.6-4 9.6-9.8C49.5 26 39.8 19.2 32 9z"
            fill="currentColor"
          />
          <path
            d="M32 19c-3.5 5-7.8 8.8-7.8 13.4 0 2.5 1.8 4.2 4.2 4.2 1.6 0 2.9-.8 3.6-2 .7 1.2 2 2 3.6 2 2.4 0 4.2-1.7 4.2-4.2 0-4.6-4.3-8.4-7.8-13.4z"
            fill="#d9b45b"
            opacity="0.9"
          />
        </svg>
      </div>
    );
  }

  if (rank === 13) {
    // King: geometric crown emblem
    return (
      <div className="card-center-art card-court" style={{ color: accent }}>
        <div className="card-court-frame">
          <svg viewBox="0 0 48 36" className="court-icon" aria-hidden="true">
            <path d="M5 29L3 10l11 8 10-13 10 13 11-8-2 19H5z" fill="currentColor" opacity="0.92" />
            <rect x="6" y="30.5" width="36" height="3" rx="1.5" fill="#d9b45b" />
            <circle cx="24" cy="5.5" r="2.2" fill="#d9b45b" />
          </svg>
          <SuitGlyph suit={suit} className="court-suit-sub" />
        </div>
      </div>
    );
  }

  if (rank === 12) {
    // Queen: refined tiara / fleur emblem
    return (
      <div className="card-center-art card-court" style={{ color: accent }}>
        <div className="card-court-frame">
          <svg viewBox="0 0 48 36" className="court-icon" aria-hidden="true">
            <path d="M8 29L5 14l9.5 6.5L24 7l9.5 13.5L43 14l-3 15H8z" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinejoin="round" />
            <circle cx="24" cy="6" r="2.6" fill="#d9b45b" />
            <circle cx="14.5" cy="20" r="1.8" fill="#d9b45b" />
            <circle cx="33.5" cy="20" r="1.8" fill="#d9b45b" />
            <rect x="8" y="29" width="32" height="3.2" rx="1.6" fill="currentColor" />
          </svg>
          <SuitGlyph suit={suit} className="court-suit-sub" />
        </div>
      </div>
    );
  }

  if (rank === 11) {
    // Jack: heraldic diamond shield emblem
    return (
      <div className="card-center-art card-court" style={{ color: accent }}>
        <div className="card-court-frame">
          <svg viewBox="0 0 48 44" className="court-icon" aria-hidden="true">
            <path
              d="M24 3l16 7v11c0 10.5-6.9 17.5-16 20C14.9 38.5 8 31.5 8 21V10l16-7z"
              fill="currentColor"
              opacity="0.92"
            />
            <path d="M24 10l9 4v7c0 6.2-4 10.8-9 12.6-5-1.8-9-6.4-9-12.6v-7l9-4z" fill="none" stroke="#d9b45b" strokeWidth="1.6" />
          </svg>
          <SuitGlyph suit={suit} className="court-suit-sub" />
        </div>
      </div>
    );
  }

  return (
    <div className="card-center-art">
      <SuitGlyph suit={suit} className="card-center-pip" />
    </div>
  );
}

export const PlayingCard: React.FC<PlayingCardProps> = ({
  card,
  faceDown = false,
  className = '',
  style,
  isLegal = true,
  isSelected = false,
  isWinning = false,
  isShaking = false,
  isTrump,
  size = 'md',
  onClick,
  ariaLabel,
}) => {
  if (faceDown || !card) {
    return (
      <div
        className={`playing-card card-back size-${size} ${className}`}
        style={style}
        aria-hidden="true"
      >
        <div className="card-back-inner">
          <div className="card-back-pattern" />
          <div className="card-back-emblem">
            <SuitGlyph suit="S" size="100%" />
          </div>
        </div>
      </div>
    );
  }

  const meta = SUIT_META[card.suit];
  const rankStr = formatRank(card.rank);
  const label = ariaLabel ?? `${rankStr} of ${meta.plural}`;

  const classes = [
    'playing-card',
    'card-face',
    `size-${size}`,
    meta.isRed ? 'is-red' : 'is-black',
    (isTrump ?? card.suit === 'S') ? 'is-trump' : '',
    isLegal ? 'is-legal' : 'is-illegal',
    isSelected ? 'is-selected' : '',
    isWinning ? 'is-winning' : '',
    isShaking ? 'is-shaking' : '',
    onClick ? 'is-interactive' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  if (onClick) {
    return (
      <button
        type="button"
        className={classes}
        style={style}
        onClick={onClick}
        aria-label={label}
        aria-pressed={isSelected}
      >
        <span className="card-corner card-corner-tl">
          <span className="card-rank">{rankStr}</span>
          <SuitGlyph suit={card.suit} className="card-corner-suit" />
        </span>
        <CourtEmblem rank={card.rank} suit={card.suit} />
        <span className="card-corner card-corner-br" aria-hidden="true">
          <span className="card-rank">{rankStr}</span>
          <SuitGlyph suit={card.suit} className="card-corner-suit" />
        </span>
      </button>
    );
  }

  return (
    <div className={classes} style={style} aria-label={label}>
      <span className="card-corner card-corner-tl">
        <span className="card-rank">{rankStr}</span>
        <SuitGlyph suit={card.suit} className="card-corner-suit" />
      </span>
      <CourtEmblem rank={card.rank} suit={card.suit} />
      <span className="card-corner card-corner-br" aria-hidden="true">
        <span className="card-rank">{rankStr}</span>
        <SuitGlyph suit={card.suit} className="card-corner-suit" />
      </span>
    </div>
  );
};

export { SuitGlyph };
