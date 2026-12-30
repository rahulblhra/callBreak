import React, { useEffect, useState } from 'react';
import type { Card, IllegalMoveInfo, Suit, TapMode } from '../game/types';
import { PlayingCard } from './PlayingCard';

interface PlayerHandProps {
  hand: Card[];
  legalIds: Set<string>;
  isMyTurn: boolean;
  isBidding: boolean;
  trumpSuit?: Suit;
  tapMode: TapMode;
  selectedCardId: string | null;
  shakingCardId: string | null;
  illegalToast: IllegalMoveInfo | null;
  onCardPress: (card: Card) => void;
  onConfirmSelected: () => void;
}

export const PlayerHand: React.FC<PlayerHandProps> = ({
  hand,
  legalIds,
  isMyTurn,
  isBidding,
  trumpSuit = 'S',
  tapMode,
  selectedCardId,
  shakingCardId,
  illegalToast,
  onCardPress,
  onConfirmSelected,
}) => {
  const [isNarrow, setIsNarrow] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 680 : false,
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 679px)');
    const update = () => setIsNarrow(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // On narrow portrait mobile with 8+ cards, split into 2 comfortable staggered rows
  // so every card index and suit stays large, legible, and effortlessly tappable.
  const useTwoRows = isNarrow && hand.length >= 8;
  const topRowCount = useTwoRows ? Math.ceil(hand.length / 2) : hand.length;
  const rows: Card[][] = useTwoRows
    ? [hand.slice(0, topRowCount), hand.slice(topRowCount)]
    : [hand];

  const selectedCard = selectedCardId ? hand.find((c) => c.id === selectedCardId) ?? null : null;

  return (
    <div className="player-hand-shell">
      {illegalToast && (
        <div className="illegal-toast" role="alert">
          {illegalToast.reason}
        </div>
      )}

      {isMyTurn && tapMode === 'confirm' && selectedCard && !illegalToast && (
        <button
          type="button"
          id="confirm-play-btn"
          className="confirm-play-pill"
          onClick={onConfirmSelected}
        >
          Tap card again or here to play
        </button>
      )}

      <div
        className={`player-hand-rows ${useTwoRows ? 'is-two-rows' : 'is-single-row'} ${
          isMyTurn ? 'is-my-turn' : ''
        } ${isBidding ? 'is-bidding-preview' : ''}`}
      >
        {rows.map((rowCards, rowIndex) => {
          const mid = (rowCards.length - 1) / 2;
          return (
            <div
              key={rowIndex}
              className={`hand-row ${useTwoRows ? `hand-row-${rowIndex}` : 'hand-row-single'}`}
              style={{ '--row-count': rowCards.length } as React.CSSProperties}
            >
              {rowCards.map((card, idx) => {
                const isLegal = isBidding || !isMyTurn || legalIds.has(card.id);
                const isSelected = selectedCardId === card.id;
                const isShaking = shakingCardId === card.id;
                const offset = idx - mid;
                // Gentle arc rotation only in single-row desktop/endgame fan
                const angle = useTwoRows
                  ? 0
                  : offset * (isNarrow ? 1.6 : Math.min(2.1, 22 / Math.max(rowCards.length, 4)));
                const drop = useTwoRows
                  ? 0
                  : Math.abs(offset) * (isNarrow ? 1.1 : 1.4);

                return (
                  <div
                    key={card.id}
                    className={`hand-card-slot ${isSelected ? 'slot-selected' : ''} ${
                      isMyTurn && !isLegal ? 'slot-illegal' : ''
                    }`}
                    style={
                      {
                        '--card-angle': `${angle}deg`,
                        '--card-drop': `${drop}px`,
                        zIndex: isSelected ? 50 : rowIndex * 20 + idx + 1,
                      } as React.CSSProperties
                    }
                  >
                    <PlayingCard
                      card={card}
                      size="hand"
                      isTrump={card.suit === trumpSuit}
                      isLegal={isLegal}
                      isSelected={isSelected}
                      isShaking={isShaking}
                      onClick={() => onCardPress(card)}
                    />
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
};
