import React from 'react';

interface RulesModalProps {
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ onClose }) => {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Call Break Rules">
      <div className="modal-card rules-modal">
        <div className="modal-header">
          <div>
            <span className="modal-kicker">How to Play</span>
            <h2 className="modal-title">Call Break Rules</h2>
          </div>
          <button type="button" className="icon-close-btn" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <div className="rules-list">
          <div className="rule-item">
            <h3>1. Two Play Modes</h3>
            <p>
              <strong>Classic:</strong> Spades (<strong>♠</strong>) are always trump.{' '}
              <strong>Trump Auction:</strong> See your first <strong>5 cards</strong> and auction
              for the right to choose trump before the remaining 8 cards are dealt.
            </p>
          </div>
          <div className="rule-item">
            <h3>2. Trump Auction (Min 5)</h3>
            <p>
              Raise higher than the current bid (<strong>5–10</strong>) or <strong>Pass</strong>.
              Once passed, you are out for that auction. Turns auto-pass after <strong>15s</strong>.
              When 3 players pass (or someone bids 10), the winner chooses trump and leads Trick 1.
              If all 4 pass, <strong>Spades (♠)</strong> stay default trump.
            </p>
          </div>
          <div className="rule-item">
            <h3>3. Call Range (2–10) &amp; Redeal</h3>
            <p>
              After all 13 cards are dealt, everyone calls <strong>2–10</strong> tricks (15s turn
              timer). The auction winner may raise their bid up to 10, but never lower than their
              winning auction bid. Request a <strong>Redeal</strong> only if you hold no trump cards and
              no face cards (J, Q, K, A).
            </p>
          </div>
          <div className="rule-item">
            <h3>4. Must Follow, Must Beat &amp; Scoring</h3>
            <p>
              Follow the led suit and beat the current winning card if able. If void, trump with the
              active trump suit (and over-trump if possible). Score{' '}
              <strong>bid + 0.1 per extra trick</strong> when met, or <strong>-bid</strong> if short.
            </p>
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="primary-btn" onClick={onClose}>
            Got It
          </button>
        </div>
      </div>
    </div>
  );
};
