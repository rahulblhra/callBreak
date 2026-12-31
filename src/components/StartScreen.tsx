import React from 'react';
import type { Card, Difficulty, GameSettings, GameStats } from '../game/types';
import { formatScore } from '../game/engine';
import { PlayingCard } from './PlayingCard';

interface StartScreenProps {
  settings: GameSettings;
  stats: GameStats;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onStart: () => void;
  onOpenRules: () => void;
}

const HERO_CARDS: Card[] = [
  { id: 'H-14', suit: 'H', rank: 14 },
  { id: 'S-14', suit: 'S', rank: 14 },
  { id: 'D-13', suit: 'D', rank: 13 },
];

export const StartScreen: React.FC<StartScreenProps> = ({
  settings,
  stats,
  onUpdateSettings,
  onStart,
  onOpenRules,
}) => {
  const difficulties: Difficulty[] = ['casual', 'standard', 'sharp'];

  return (
    <div className="start-screen">
      <div className="start-content">
        <div className="hero-fan" aria-hidden="true">
          {HERO_CARDS.map((card, i) => (
            <div
              key={card.id}
              className={`hero-card-wrap hero-card-${i}`}
            >
              <PlayingCard card={card} size="lg" />
            </div>
          ))}
        </div>

        <h1 className="brand-title">Call Break</h1>
        <p className="brand-subtitle">
          {settings.gameMode === 'trumpAuction'
            ? 'Bid 5+ on your first 5 cards to pick trump, then take the table.'
            : 'Spades trump all. Bid 2–10 sharply, beat the trick, take the table.'}
        </p>

        <div className="start-options-card">
          <div className="start-option-row">
            <span className="start-option-label">Mode</span>
            <div className="segmented-control compact">
              <button
                type="button"
                id="mode-auction"
                className={settings.gameMode === 'trumpAuction' ? 'active' : ''}
                onClick={() => onUpdateSettings({ gameMode: 'trumpAuction' })}
              >
                Trump Auction
              </button>
              <button
                type="button"
                id="mode-classic"
                className={settings.gameMode === 'classic' ? 'active' : ''}
                onClick={() => onUpdateSettings({ gameMode: 'classic' })}
              >
                Classic ♠
              </button>
            </div>
          </div>

          <div className="start-option-row">
            <span className="start-option-label">Rounds</span>
            <div className="segmented-control compact">
              {([3, 5] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  id={`rounds-${r}`}
                  className={settings.totalRounds === r ? 'active' : ''}
                  onClick={() => onUpdateSettings({ totalRounds: r })}
                >
                  {r} Rounds
                </button>
              ))}
            </div>
          </div>

          <div className="start-option-row">
            <span className="start-option-label">Difficulty</span>
            <div className="segmented-control compact">
              {difficulties.map((d) => (
                <button
                  key={d}
                  type="button"
                  id={`diff-${d}`}
                  className={settings.difficulty === d ? 'active' : ''}
                  onClick={() => onUpdateSettings({ difficulty: d })}
                >
                  {d[0].toUpperCase() + d.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className="start-option-row">
            <span className="start-option-label">Tap Mode</span>
            <div className="segmented-control compact">
              <button
                type="button"
                id="tap-instant"
                className={settings.tapMode === 'instant' ? 'active' : ''}
                onClick={() => onUpdateSettings({ tapMode: 'instant' })}
              >
                1-Tap
              </button>
              <button
                type="button"
                id="tap-confirm"
                className={settings.tapMode === 'confirm' ? 'active' : ''}
                onClick={() => onUpdateSettings({ tapMode: 'confirm' })}
              >
                2-Tap
              </button>
            </div>
          </div>

          <div className="start-option-row">
            <span className="start-option-label">Card Fan</span>
            <div className="segmented-control compact">
              <button
                type="button"
                id="fan-arc"
                className={settings.handLayout === 'arc' ? 'active' : ''}
                onClick={() => onUpdateSettings({ handLayout: 'arc' })}
              >
                Arc
              </button>
              <button
                type="button"
                id="fan-semicircle"
                className={settings.handLayout === 'semicircle' ? 'active' : ''}
                onClick={() => onUpdateSettings({ handLayout: 'semicircle' })}
              >
                Semi-Circle
              </button>
            </div>
          </div>
        </div>

        <div className="start-cta-row">
          <button type="button" id="start-game-btn" className="primary-btn start-btn" onClick={onStart}>
            Deal &amp; Play
          </button>
          <button type="button" id="open-rules-btn" className="ghost-btn" onClick={onOpenRules}>
            Rules
          </button>
        </div>

        {stats.gamesPlayed > 0 && (
          <div className="start-stats-line">
            <span>{stats.gamesWon}/{stats.gamesPlayed} Won</span>
            {stats.bestScore !== null && <span>Best {formatScore(stats.bestScore)}</span>}
          </div>
        )}
      </div>
    </div>
  );
};
