import React from 'react';
import type { PlayedCard, SeatIndex, Suit } from '../game/types';
import { getWinningPlay, SUIT_META } from '../game/engine';
import { PlayingCard, SuitGlyph } from './PlayingCard';

interface TrickAreaProps {
  trick: PlayedCard[];
  trickWinner: SeatIndex | null;
  sweeping: boolean;
  trickNumber: number;
  trumpSuit: Suit;
  statusBanner?: string | null;
  hideIdleMark?: boolean;
}

const SEAT_POS_CLASS: Record<SeatIndex, string> = {
  0: 'trick-slot-bottom',
  1: 'trick-slot-right',
  2: 'trick-slot-top',
  3: 'trick-slot-left',
};

const SWEEP_CLASS: Record<SeatIndex, string> = {
  0: 'sweep-to-bottom',
  1: 'sweep-to-right',
  2: 'sweep-to-top',
  3: 'sweep-to-left',
};

export const TrickArea: React.FC<TrickAreaProps> = ({
  trick,
  trickWinner,
  sweeping,
  trickNumber,
  trumpSuit,
  statusBanner,
  hideIdleMark = false,
}) => {
  const winningPlay = trick.length > 0 ? getWinningPlay(trick, trumpSuit) : null;
  const leadSuit = trick.length > 0 ? trick[0].card.suit : null;

  return (
    <div className="trick-area" aria-live="polite">
      {/* Subtle center ring */}
      <div className="trick-ring" aria-hidden="true">
        {!leadSuit && !hideIdleMark && (
          <div className="trick-idle-mark">
            <SuitGlyph suit={trumpSuit} size={24} />
            <span>Trick {Math.min(trickNumber, 13)}/13</span>
          </div>
        )}
      </div>

      {leadSuit && trick.length > 0 && !sweeping && (
        <div
          className={`trick-lead-badge ${SUIT_META[leadSuit].isRed ? 'is-red' : 'is-black'}`}
          aria-label={`Lead suit: ${SUIT_META[leadSuit].plural}`}
        >
          <SuitGlyph suit={leadSuit} size={12} />
          <span>Lead</span>
        </div>
      )}

      {/* Played cards in diamond formation */}
      <div className={`trick-cards-layer ${sweeping && trickWinner !== null ? SWEEP_CLASS[trickWinner] : ''}`}>
        {trick.map((play) => {
          const isWinnerCard =
            winningPlay?.seat === play.seat && (trickWinner !== null || trick.length >= 2);
          return (
            <div
              key={`${play.seat}-${play.card.id}`}
              className={`trick-slot ${SEAT_POS_CLASS[play.seat]} ${
                isWinnerCard ? 'is-leading-play' : ''
              }`}
            >
              <PlayingCard
                card={play.card}
                size="md"
                isTrump={play.card.suit === trumpSuit}
                isWinning={trickWinner !== null && trickWinner === play.seat}
                className="trick-card-enter"
              />
            </div>
          );
        })}
      </div>

      {statusBanner && (
        <div className="trick-winner-toast" role="status">
          {statusBanner}
        </div>
      )}
    </div>
  );
};
