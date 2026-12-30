import React from 'react';
import type { Card, Suit } from '../game/types';
import { evaluateBestTrumpSuit5, SUIT_META, SUIT_ORDER } from '../game/engine';
import { SuitGlyph } from './PlayingCard';

interface TrumpSelectPanelProps {
  hand5: Card[];
  winningBid: number;
  onSelect: (suit: Suit) => void;
}

export const TrumpSelectPanel: React.FC<TrumpSelectPanelProps> = ({
  hand5,
  winningBid,
  onSelect,
}) => {
  const best = evaluateBestTrumpSuit5(hand5).suit;
  const counts: Record<Suit, number> = { S: 0, H: 0, D: 0, C: 0 };
  for (const c of hand5) counts[c.suit] += 1;

  return (
    <div className="bidding-panel trump-select-panel" role="dialog" aria-label="Choose trump suit">
      <div className="bidding-header">
        <div>
          <span className="bidding-kicker">You won at {winningBid}</span>
          <h2 className="bidding-title">Choose Trump</h2>
        </div>
      </div>

      <div className="trump-suit-grid">
        {SUIT_ORDER.map((suit) => {
          const meta = SUIT_META[suit];
          const isBest = suit === best;
          return (
            <button
              key={suit}
              type="button"
              id={`pick-trump-${suit}`}
              className={`trump-suit-btn ${meta.isRed ? 'is-red' : 'is-black'} ${
                isBest ? 'is-best' : ''
              }`}
              onClick={() => onSelect(suit)}
            >
              <SuitGlyph suit={suit} size={28} />
              <span className="trump-suit-name">{meta.plural}</span>
              <span className="trump-suit-count">{counts[suit]} in hand</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
