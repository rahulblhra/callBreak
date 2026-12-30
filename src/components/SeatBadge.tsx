import React from 'react';
import type { Player, Suit } from '../game/types';
import { formatScore, SUIT_META } from '../game/engine';

interface SeatBadgeProps {
  player: Player;
  position: 'top' | 'left' | 'right' | 'bottom';
  isActive: boolean;
  isDealer: boolean;
  isBidding: boolean;
  isAuctionPhase?: boolean;
  auctionPassed?: boolean;
  auctionBid?: number | null;
  isAuctionWinner?: boolean;
  trumpSuit?: Suit;
  isTrickWinner?: boolean;
}

export const SeatBadge: React.FC<SeatBadgeProps> = ({
  player,
  position,
  isActive,
  isDealer,
  isBidding,
  isAuctionPhase = false,
  auctionPassed = false,
  auctionBid = null,
  isAuctionWinner = false,
  trumpSuit = 'S',
  isTrickWinner = false,
}) => {
  const metBid = player.bid !== null && player.tricksWon >= player.bid;
  const initials = player.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const cardCount = player.hand.length;
  const stackCount = Math.min(cardCount, position === 'top' ? 5 : 3);
  const trumpMeta = SUIT_META[trumpSuit];

  let statusContent: React.ReactNode;
  if (isAuctionPhase) {
    if (auctionPassed) {
      statusContent = <span className="seat-pill is-passed">Pass</span>;
    } else if (auctionBid !== null) {
      statusContent = (
        <span className="seat-pill auction-pill">
          Bid {auctionBid}
        </span>
      );
    } else {
      statusContent = (
        <span className={`seat-pill ${isActive ? 'pulse' : ''}`}>
          {isActive ? 'Auction…' : 'Wait'}
        </span>
      );
    }
  } else if (player.bid === null) {
    statusContent = (
      <span className={`seat-pill ${isBidding && isActive ? 'pulse' : ''}`}>
        {isBidding && isActive ? 'Calling…' : isAuctionWinner && auctionBid ? `Min ${auctionBid}` : 'Wait'}
      </span>
    );
  } else {
    statusContent = (
      <span className={`seat-pill bid-meter ${metBid ? 'is-met' : ''}`}>
        <span className="meter-won">{player.tricksWon}</span>
        <span className="meter-sep">/</span>
        <span className="meter-bid">{player.bid}</span>
      </span>
    );
  }

  return (
    <div
      className={[
        'seat-badge',
        `seat-${position}`,
        isActive ? 'is-active' : '',
        isTrickWinner ? 'is-winner' : '',
        metBid ? 'met-bid' : '',
        isAuctionPhase && auctionPassed ? 'is-auction-out' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="seat-card">
        <div className="seat-avatar" style={{ background: player.avatarColor }}>
          <span>{initials}</span>
          {isDealer && (
            <span className="dealer-chip" title="Dealer">
              D
            </span>
          )}
          {isAuctionWinner && !isAuctionPhase && (
            <span
              className={`trump-owner-chip ${trumpMeta.isRed ? 'is-red' : 'is-black'}`}
              title={`Chose ${trumpMeta.plural} as trump`}
            >
              {trumpMeta.symbol}
            </span>
          )}
        </div>

        <div className="seat-info">
          <div className="seat-name-row">
            <span className="seat-name">{player.name}</span>
            {position !== 'bottom' && (
              <span className="seat-score-mini">{formatScore(player.totalScore)}</span>
            )}
          </div>
          <div className="seat-stats-row">
            {statusContent}
            {position === 'bottom' && (
              <span className="seat-score-mini bottom-score">
                {formatScore(player.totalScore)} pts
              </span>
            )}
          </div>
        </div>
      </div>

      {!player.isHuman && cardCount > 0 && (
        <div className={`opp-stack opp-stack-${position}`} aria-label={`${cardCount} cards left`}>
          <div className="opp-mini-fan">
            {Array.from({ length: stackCount }).map((_, idx) => (
              <span
                key={idx}
                className="opp-mini-card"
                style={{ '--idx': idx, '--mid': (stackCount - 1) / 2 } as React.CSSProperties}
              />
            ))}
          </div>
          <span className="opp-card-count">{cardCount}</span>
        </div>
      )}
    </div>
  );
};
