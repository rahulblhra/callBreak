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
            <h3>1. Spades Are Always Trump</h3>
            <p>
              All 52 cards are dealt (13 each). Spades (<strong>♠</strong>) beat every other suit.
              Aces are high, 2s are low.
            </p>
          </div>
          <div className="rule-item">
            <h3>2. Place Your Call</h3>
            <p>
              Each round, bid between <strong>1 and 8</strong> tricks you expect to win. If your
              hand has no Spades or no face cards (J, Q, K, A), you may request a redeal.
            </p>
          </div>
          <div className="rule-item">
            <h3>3. Must Follow &amp; Must Beat</h3>
            <p>
              You must follow the led suit — and play a <strong>higher card</strong> if you can win
              the trick. If void in the led suit, you must trump with a Spade (and over-trump if
              possible). If you cannot beat a Spade, any card is allowed.
            </p>
          </div>
          <div className="rule-item">
            <h3>4. Exact Classic Scoring</h3>
            <p>
              Meet or exceed your bid to score <strong>bid + 0.1 per extra trick</strong> (e.g., bid
              3, win 5 → <strong>3.2</strong>). Fall short and lose your bid (e.g., bid 4, win 3 →{' '}
              <strong>-4.0</strong>). Highest total after all rounds wins.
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
