import React from 'react';
import type { Player } from '../game/types';
import { formatScore } from '../game/engine';

interface SeatBadgeProps {
  player: Player;
  position: 'top' | 'left' | 'right' | 'bottom';
  isActive: boolean;
  isDealer: boolean;
  isBidding: boolean;
  isTrickWinner?: boolean;
}

export const SeatBadge: React.FC<SeatBadgeProps> = ({
  player,
  position,
  isActive,
  isDealer,
  isBidding,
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

  return (
    <div
      className={[
        'seat-badge',
        `seat-${position}`,
        isActive ? 'is-active' : '',
        isTrickWinner ? 'is-winner' : '',
        metBid ? 'met-bid' : '',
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
        </div>

        <div className="seat-info">
          <div className="seat-name-row">
            <span className="seat-name">{player.name}</span>
            {position !== 'bottom' && (
              <span className="seat-score-mini">{formatScore(player.totalScore)}</span>
            )}
          </div>
          <div className="seat-stats-row">
            {player.bid === null ? (
              <span className={`seat-pill ${isBidding && isActive ? 'pulse' : ''}`}>
                {isBidding && isActive ? 'Calling…' : 'Wait'}
              </span>
            ) : (
              <span className={`seat-pill bid-meter ${metBid ? 'is-met' : ''}`}>
                <span className="meter-won">{player.tricksWon}</span>
                <span className="meter-sep">/</span>
                <span className="meter-bid">{player.bid}</span>
              </span>
            )}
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
