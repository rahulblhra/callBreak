import React from 'react';
import { BID_TIMEOUT_SEC, MAX_BID, MIN_TRUMP_BID } from '../game/engine';

interface TrumpAuctionPanelProps {
  round: number;
  highestBid: number | null;
  highestBidderName: string | null;
  timeLeft: number;
  onBid: (bid: number) => void;
  onPass: () => void;
}

const AUCTION_BIDS = [5, 6, 7, 8, 9, 10];

export const TrumpAuctionPanel: React.FC<TrumpAuctionPanelProps> = ({
  round,
  highestBid,
  highestBidderName,
  timeLeft,
  onBid,
  onPass,
}) => {
  const minAllowed = highestBid === null ? MIN_TRUMP_BID : highestBid + 1;
  const pct = Math.max(0, Math.min(100, (timeLeft / BID_TIMEOUT_SEC) * 100));
  const isUrgent = timeLeft <= 3;

  return (
    <div className="bidding-panel auction-panel" role="dialog" aria-label="Trump auction">
      <div className="timer-bar-track" aria-hidden="true">
        <div
          className={`timer-bar-fill ${isUrgent ? 'is-urgent' : ''}`}
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="bidding-header">
        <div>
          <span className="bidding-kicker">Round {round} · 5-Card Auction</span>
          <h2 className="bidding-title">Bid for Trump</h2>
        </div>
        <span className={`timer-badge ${isUrgent ? 'is-urgent' : ''}`} aria-live="polite">
          {timeLeft}s
        </span>
      </div>

      <div className="auction-status-line">
        {highestBid !== null && highestBidderName ? (
          <span>
            High bid: <strong>{highestBidderName} ({highestBid})</strong>
          </span>
        ) : (
          <span>
            Opening bid · Min <strong>{MIN_TRUMP_BID}</strong> (max {MAX_BID})
          </span>
        )}
      </div>

      <div className="auction-bid-grid">
        {AUCTION_BIDS.map((n) => {
          const disabled = n < minAllowed;
          return (
            <button
              key={n}
              type="button"
              id={`auction-bid-${n}`}
              disabled={disabled}
              className={`bid-btn ${disabled ? 'is-disabled' : ''} ${n === minAllowed ? 'is-recommended' : ''}`}
              onClick={() => onBid(n)}
            >
              {n}
            </button>
          );
        })}
      </div>

      <button type="button" id="auction-pass-btn" className="pass-btn" onClick={onPass}>
        Pass
      </button>
    </div>
  );
};
