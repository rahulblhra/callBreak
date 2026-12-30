import React from 'react';
import type { GamePhase, Player, RoundSummary } from '../game/types';
import { formatScore, SUIT_META } from '../game/engine';

interface ScoreboardModalProps {
  phase: GamePhase;
  players: Player[];
  history: RoundSummary[];
  currentRound: number;
  totalRounds: number;
  onClose?: () => void;
  onNextRound?: () => void;
  onPlayAgain?: () => void;
}

export const ScoreboardModal: React.FC<ScoreboardModalProps> = ({
  phase,
  players,
  history,
  currentRound,
  totalRounds,
  onClose,
  onNextRound,
  onPlayAgain,
}) => {
  const isRoundEnd = phase === 'roundEnd';
  const isGameEnd = phase === 'gameEnd';
  const latestRound = history.length > 0 ? history[history.length - 1] : null;

  const ranked = [...players].sort((a, b) => b.totalScore - a.totalScore);
  const winner = ranked[0];
  const humanWonMatch = isGameEnd && winner.isHuman;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Scoreboard">
      <div className={`modal-card scoreboard-modal ${isGameEnd ? 'is-game-end' : ''}`}>
        <div className="modal-header">
          <div>
            <span className="modal-kicker">
              {isGameEnd
                ? `Final Results · ${totalRounds} Rounds`
                : isRoundEnd && latestRound
                  ? `Round ${currentRound}/${totalRounds} · Trump ${SUIT_META[latestRound.trumpSuit].symbol}`
                  : `Match Standings · Round ${currentRound}/${totalRounds}`}
            </span>
            <h2 className="modal-title">
              {isGameEnd
                ? humanWonMatch
                  ? 'Victory!'
                  : `${winner.name} Wins`
                : isRoundEnd
                  ? 'Round Summary'
                  : 'Scoreboard'}
            </h2>
          </div>
          {!isRoundEnd && !isGameEnd && onClose && (
            <button type="button" className="icon-close-btn" onClick={onClose} aria-label="Close">
              ×
            </button>
          )}
        </div>

        {/* Highlight podium cards at end of match */}
        {isGameEnd && (
          <div className="podium-list">
            {ranked.map((p, idx) => (
              <div
                key={p.id}
                className={`podium-row rank-${idx + 1} ${p.isHuman ? 'is-human' : ''}`}
              >
                <span className="podium-rank">{idx === 0 ? '1st' : idx === 1 ? '2nd' : idx === 2 ? '3rd' : '4th'}</span>
                <span className="podium-avatar" style={{ background: p.avatarColor }}>
                  {p.name.slice(0, 2).toUpperCase()}
                </span>
                <span className="podium-name">{p.name}</span>
                <span className="podium-score">{formatScore(p.totalScore)}</span>
              </div>
            ))}
          </div>
        )}

        {/* Latest round breakdown on round end */}
        {isRoundEnd && latestRound && (
          <div className="round-breakdown">
            <div className="round-breakdown-head">
              <span>Player</span>
              <span>Bid / Won</span>
              <span>Round</span>
              <span>Total</span>
            </div>
            {latestRound.entries.map((entry) => {
              const p = players[entry.seat];
              const made = entry.tricksWon >= entry.bid;
              return (
                <div
                  key={entry.seat}
                  className={`round-breakdown-row ${p.isHuman ? 'is-human' : ''}`}
                >
                  <span className="rb-name">{entry.name}</span>
                  <span className="rb-bid">
                    {entry.bid} / <strong>{entry.tricksWon}</strong>
                  </span>
                  <span className={`rb-score ${made ? 'pos' : 'neg'}`}>
                    {entry.roundScore >= 0 ? '+' : ''}
                    {formatScore(entry.roundScore)}
                  </span>
                  <span className="rb-total">{formatScore(entry.totalScore)}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* Full ledger table when viewing mid-game or reviewing game end */}
        {!isRoundEnd && (
          <div className="ledger-wrap">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Rd</th>
                  {players.map((p) => (
                    <th key={p.id} className={p.isHuman ? 'is-human-col' : ''}>
                      {p.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {history.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="ledger-empty">
                      No completed rounds yet
                    </td>
                  </tr>
                ) : (
                  history.map((r) => (
                    <tr key={r.round}>
                      <td className="rd-cell">
                        R{r.round}{' '}
                        <span className={SUIT_META[r.trumpSuit].isRed ? 'suit-red-inline' : ''}>
                          {SUIT_META[r.trumpSuit].symbol}
                        </span>
                      </td>
                      {r.entries.map((e) => {
                        const made = e.roundScore >= 0;
                        return (
                          <td key={e.seat} className={made ? 'pos' : 'neg'}>
                            {formatScore(e.roundScore)}
                            <span className="cell-sub">
                              {e.tricksWon}/{e.bid}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr>
                  <td className="rd-cell">Tot</td>
                  {players.map((p) => (
                    <td key={p.id} className={p.isHuman ? 'is-human-col' : ''}>
                      {formatScore(p.totalScore)}
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        <div className="modal-actions">
          {isRoundEnd && onNextRound && (
            <button type="button" id="next-round-btn" className="primary-btn" onClick={onNextRound}>
              Start Round {currentRound + 1}
            </button>
          )}
          {isGameEnd && onPlayAgain && (
            <button type="button" id="play-again-btn" className="primary-btn" onClick={onPlayAgain}>
              Play Again
            </button>
          )}
          {!isRoundEnd && !isGameEnd && onClose && (
            <button type="button" className="primary-btn" onClick={onClose}>
              Back to Table
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
