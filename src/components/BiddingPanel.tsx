import React from 'react';
import { estimateHandStrength, isEligibleForRedeal } from '../game/engine';
import type { Card } from '../game/types';

interface BiddingPanelProps {
  hand: Card[];
  round: number;
  onBid: (bid: number) => void;
  onRedeal: () => void;
}

const BIDS = [1, 2, 3, 4, 5, 6, 7, 8];

export const BiddingPanel: React.FC<BiddingPanelProps> = ({
  hand,
  round,
  onBid,
  onRedeal,
}) => {
  const recommended = Math.max(1, Math.min(8, Math.round(estimateHandStrength(hand))));
  const redealCheck = isEligibleForRedeal(hand);

  return (
    <div className="bidding-panel" role="dialog" aria-label="Place your call">
      <div className="bidding-header">
        <div>
          <span className="bidding-kicker">Round {round} · Bidding</span>
          <h2 className="bidding-title">Make Your Call</h2>
        </div>
        <span className="bid-hint-badge" title="Estimated tricks from your hand">
          Est. <strong>{recommended}</strong>
        </span>
      </div>

      <div className="bid-grid">
        {BIDS.map((n) => (
          <button
            key={n}
            type="button"
            id={`bid-btn-${n}`}
            className={`bid-btn ${n === recommended ? 'is-recommended' : ''}`}
            onClick={() => onBid(n)}
          >
            {n}
          </button>
        ))}
      </div>

      {redealCheck.eligible && (
        <button
          type="button"
          id="redeal-btn"
          className="redeal-btn"
          onClick={onRedeal}
        >
          Redeal Hand · {redealCheck.reason}
        </button>
      )}
    </div>
  );
};
