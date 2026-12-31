import React from 'react';
import type { Difficulty, GameSettings, GameStats, TapMode } from '../game/types';
import { formatScore } from '../game/engine';

interface SettingsModalProps {
  settings: GameSettings;
  stats: GameStats;
  inGame: boolean;
  onUpdate: (patch: Partial<GameSettings>) => void;
  onRestart: () => void;
  onMainMenu: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  stats,
  inGame,
  onUpdate,
  onRestart,
  onMainMenu,
  onClose,
}) => {
  const difficulties: Array<{ value: Difficulty; label: string }> = [
    { value: 'casual', label: 'Casual' },
    { value: 'standard', label: 'Standard' },
    { value: 'sharp', label: 'Sharp' },
  ];

  const tapModes: Array<{ value: TapMode; label: string; hint: string }> = [
    { value: 'instant', label: '1-Tap Play', hint: 'Play immediately on tap' },
    { value: 'confirm', label: '2-Tap Confirm', hint: 'Tap to lift, tap again to play' },
  ];

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Game Settings">
      <div className="modal-card settings-modal">
        <div className="modal-header">
          <div>
            <span className="modal-kicker">Preferences</span>
            <h2 className="modal-title">Table Settings</h2>
          </div>
          <button type="button" className="icon-close-btn" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <div className="setting-group">
          <label className="setting-label">AI Difficulty</label>
          <div className="segmented-control">
            {difficulties.map((d) => (
              <button
                key={d.value}
                type="button"
                className={settings.difficulty === d.value ? 'active' : ''}
                onClick={() => onUpdate({ difficulty: d.value })}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        <div className="setting-group">
          <label className="setting-label">Card Play Mode</label>
          <div className="segmented-control two-col">
            {tapModes.map((m) => (
              <button
                key={m.value}
                type="button"
                className={settings.tapMode === m.value ? 'active' : ''}
                onClick={() => onUpdate({ tapMode: m.value })}
              >
                <span>{m.label}</span>
              </button>
            ))}
          </div>
          <span className="setting-hint">
            {settings.tapMode === 'instant'
              ? 'Cards play immediately when tapped.'
              : 'Tap once to raise a card, tap again to play (great on small screens).'}
          </span>
        </div>

        <div className="setting-group">
          <label className="setting-label">Card Fan Style</label>
          <div className="segmented-control two-col">
            <button
              type="button"
              id="settings-fan-arc"
              className={settings.handLayout === 'arc' ? 'active' : ''}
              onClick={() => onUpdate({ handLayout: 'arc' })}
            >
              <span>Arc</span>
            </button>
            <button
              type="button"
              id="settings-fan-semicircle"
              className={settings.handLayout === 'semicircle' ? 'active' : ''}
              onClick={() => onUpdate({ handLayout: 'semicircle' })}
            >
              <span>Semi-Circle</span>
            </button>
          </div>
          <span className="setting-hint">
            {settings.handLayout === 'semicircle'
              ? 'Deep hand-held semi-circular fan with larger, angled cards.'
              : 'Compact single-line arc that leaves extra table space.'}
          </span>
        </div>

        <div className="setting-group setting-row">
          <label className="setting-label" htmlFor="sound-toggle">
            Sound Effects
          </label>
          <button
            id="sound-toggle"
            type="button"
            className={`toggle-pill ${settings.soundEnabled ? 'is-on' : ''}`}
            onClick={() => onUpdate({ soundEnabled: !settings.soundEnabled })}
            aria-pressed={settings.soundEnabled}
          >
            {settings.soundEnabled ? 'On' : 'Off'}
          </button>
        </div>

        {stats.gamesPlayed > 0 && (
          <div className="stats-strip">
            <div className="stat-box">
              <span className="stat-val">{stats.gamesPlayed}</span>
              <span className="stat-lbl">Played</span>
            </div>
            <div className="stat-box">
              <span className="stat-val">{stats.gamesWon}</span>
              <span className="stat-lbl">Won</span>
            </div>
            <div className="stat-box">
              <span className="stat-val">
                {stats.bestScore !== null ? formatScore(stats.bestScore) : '—'}
              </span>
              <span className="stat-lbl">Best</span>
            </div>
          </div>
        )}

        <div className="modal-actions stacked">
          <button type="button" className="primary-btn" onClick={onClose}>
            Resume Table
          </button>
          {inGame && (
            <div className="secondary-btn-row">
              <button type="button" className="secondary-btn" onClick={onRestart}>
                New Match
              </button>
              <button type="button" className="secondary-btn" onClick={onMainMenu}>
                Title Screen
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
