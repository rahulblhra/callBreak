import React from 'react';
import {
  BID_TIMEOUT_SEC,
  estimateHandStrength,
  isEligibleForRedeal,
  MAX_BID,
  MIN_BID,
  SUIT_META,
} from '../game/engine';
import type { Card, Suit } from '../game/types';

interface BiddingPanelProps {
  hand: Card[];
  round: number;
  trumpSuit: Suit;
  minBid: number;
  isAuctionWinner: boolean;
  timeLeft: number;
  onBid: (bid: number) => void;
  onRedeal: () => void;
}

const BIDS = [2, 3, 4, 5, 6, 7, 8, 9, 10];

export const BiddingPanel: React.FC<BiddingPanelProps> = ({
  hand,
  round,
  trumpSuit,
  minBid,
  isAuctionWinner,
  timeLeft,
  onBid,
  onRedeal,
}) => {
  const effectiveMin = Math.max(MIN_BID, minBid);
  const rawEst = Math.round(estimateHandStrength(hand, trumpSuit));
  const recommended = Math.max(effectiveMin, Math.min(MAX_BID, rawEst));
  const redealCheck = isEligibleForRedeal(hand, trumpSuit);
  const pct = Math.max(0, Math.min(100, (timeLeft / BID_TIMEOUT_SEC) * 100));
  const isUrgent = timeLeft <= 3;
  const trumpMeta = SUIT_META[trumpSuit];

  return (
    <div className="bidding-panel" role="dialog" aria-label="Place your call">
      <div className="timer-bar-track" aria-hidden="true">
        <div
          className={`timer-bar-fill ${isUrgent ? 'is-urgent' : ''}`}
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="bidding-header">
        <div>
          <span className="bidding-kicker">
            Round {round} · Trump {trumpMeta.symbol}
          </span>
          <h2 className="bidding-title">Make Your Call</h2>
        </div>
        <span className={`timer-badge ${isUrgent ? 'is-urgent' : ''}`} aria-live="polite">
          {timeLeft}s
        </span>
      </div>

      <div className="auction-status-line">
        {isAuctionWinner ? (
          <span>
            Auction lock: Min <strong>{effectiveMin}</strong> (may raise to {MAX_BID})
          </span>
        ) : (
          <span>
            Est. <strong>{recommended}</strong> · Range {MIN_BID}–{MAX_BID}
          </span>
        )}
      </div>

      <div className="bid-grid bid-grid-9">
        {BIDS.map((n) => {
          const disabled = n < effectiveMin;
          return (
            <button
              key={n}
              type="button"
              id={`bid-btn-${n}`}
              disabled={disabled}
              className={`bid-btn ${disabled ? 'is-disabled' : ''} ${
                n === recommended ? 'is-recommended' : ''
              }`}
              onClick={() => onBid(n)}
            >
              {n}
            </button>
          );
        })}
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
