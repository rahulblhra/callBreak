import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  Card,
  GamePhase,
  GameSettings,
  GameStats,
  IllegalMoveInfo,
  PlayedCard,
  Player,
  RoundSummary,
  SeatIndex,
} from './game/types';
import {
  addScore,
  calculateRoundScore,
  chooseAICard,
  computeAIBid,
  dealHands,
  explainIllegalMove,
  getLegalMoves,
  getTrickWinner,
  nextSeat,
  SUIT_META,
} from './game/engine';
import {
  playBidSound,
  playCardSound,
  playDealSound,
  playErrorSound,
  playGameWinSound,
  playRoundEndSound,
  playTrickWinSound,
  setSoundEnabled,
} from './game/sound';
import { loadSettings, loadStats, saveSettings, saveStats } from './game/storage';
import { SeatBadge } from './components/SeatBadge';
import { TrickArea } from './components/TrickArea';
import { PlayerHand } from './components/PlayerHand';
import { BiddingPanel } from './components/BiddingPanel';
import { ScoreboardModal } from './components/ScoreboardModal';
import { RulesModal } from './components/RulesModal';
import { SettingsModal } from './components/SettingsModal';
import { StartScreen } from './components/StartScreen';
import { SuitGlyph } from './components/PlayingCard';

const PLAYER_TEMPLATES: Array<{
  id: SeatIndex;
  name: string;
  shortLabel: string;
  isHuman: boolean;
  avatarColor: string;
}> = [
  { id: 0, name: 'You', shortLabel: 'S', isHuman: true, avatarColor: 'linear-gradient(135deg, #c99d43, #8f6b24)' },
  { id: 1, name: 'Aarav', shortLabel: 'E', isHuman: false, avatarColor: 'linear-gradient(135deg, #2d6b66, #1a4340)' },
  { id: 2, name: 'Meera', shortLabel: 'N', isHuman: false, avatarColor: 'linear-gradient(135deg, #8b3a3a, #5c2222)' },
  { id: 3, name: 'Kabir', shortLabel: 'W', isHuman: false, avatarColor: 'linear-gradient(135deg, #3b587a, #21364d)' },
];

function createInitialPlayers(playerName: string): Player[] {
  return PLAYER_TEMPLATES.map((tpl) => ({
    ...tpl,
    name: tpl.isHuman ? playerName || 'You' : tpl.name,
    hand: [],
    bid: null,
    tricksWon: 0,
    totalScore: 0,
    roundScores: [],
  }));
}

export default function App() {
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [stats, setStats] = useState<GameStats>(() => loadStats());
  const [phase, setPhase] = useState<GamePhase>('menu');

  const [players, setPlayers] = useState<Player[]>(() => createInitialPlayers(settings.playerName));
  const [round, setRound] = useState<number>(1);
  const [dealer, setDealer] = useState<SeatIndex>(3); // First bidder is nextSeat(dealer) = 0 (You) on Round 1!
  const [currentTurn, setCurrentTurn] = useState<SeatIndex>(0);
  const [trick, setTrick] = useState<PlayedCard[]>([]);
  const [trickNumber, setTrickNumber] = useState<number>(1);
  const [trickWinner, setTrickWinner] = useState<SeatIndex | null>(null);
  const [sweeping, setSweeping] = useState<boolean>(false);
  const [playedIds, setPlayedIds] = useState<Set<string>>(() => new Set());
  const [history, setHistory] = useState<RoundSummary[]>([]);

  // Feedback UI
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [shakingCardId, setShakingCardId] = useState<string | null>(null);
  const [illegalToast, setIllegalToast] = useState<IllegalMoveInfo | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Modals
  const [showScoreboard, setShowScoreboard] = useState<boolean>(false);
  const [showRules, setShowRules] = useState<boolean>(false);
  const [showSettings, setShowSettings] = useState<boolean>(false);

  // Timeout registry to prevent stale timers across restarts/menu switches
  const timersRef = useRef<number[]>([]);
  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  useEffect(() => {
    setSoundEnabled(settings.soundEnabled);
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const updateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const showIllegalFeedback = useCallback(
    (cardId: string, info: IllegalMoveInfo) => {
      playErrorSound();
      setShakingCardId(cardId);
      setIllegalToast(info);
      schedule(() => setShakingCardId((cur) => (cur === cardId ? null : cur)), 380);
      schedule(() => setIllegalToast((cur) => (cur?.reason === info.reason ? null : cur)), 2000);
    },
    [schedule],
  );

  const dealFreshRound = useCallback(
    (roundNum: number, roundDealer: SeatIndex, basePlayers: Player[]) => {
      clearTimers();
      const hands = dealHands();
      playDealSound();

      setPlayers(
        basePlayers.map((p, idx) => ({
          ...p,
          hand: hands[idx],
          bid: null,
          tricksWon: 0,
        })),
      );
      setRound(roundNum);
      setDealer(roundDealer);
      setCurrentTurn(nextSeat(roundDealer));
      setTrick([]);
      setTrickNumber(1);
      setTrickWinner(null);
      setSweeping(false);
      setPlayedIds(new Set());
      setSelectedCardId(null);
      setIllegalToast(null);
      setStatusBanner(null);
      setPhase('bidding');
    },
    [clearTimers],
  );

  const startNewMatch = useCallback(() => {
    clearTimers();
    const fresh = createInitialPlayers(settings.playerName);
    setHistory([]);
    setShowScoreboard(false);
    setShowSettings(false);
    // Rotate dealer so You bid first in Round 1 for instant engagement
    dealFreshRound(1, 3, fresh);
  }, [clearTimers, dealFreshRound, settings.playerName]);

  const handleRedeal = useCallback(() => {
    setStatusBanner('Hand redealt!');
    dealFreshRound(round, dealer, players);
    schedule(() => setStatusBanner(null), 1300);
  }, [dealFreshRound, dealer, players, round, schedule]);

  const placeBid = useCallback(
    (seat: SeatIndex, bid: number) => {
      playBidSound();
      setPlayers((prev) => {
        const updated = prev.map((p) => (p.id === seat ? { ...p, bid } : p));
        const allBid = updated.every((p) => p.bid !== null);
        if (allBid) {
          schedule(() => {
            setCurrentTurn(nextSeat(dealer));
            setPhase('playing');
          }, 340);
        } else {
          setCurrentTurn(nextSeat(seat));
        }
        return updated;
      });
    },
    [dealer, schedule],
  );

  // Automatic AI bidding turn
  useEffect(() => {
    if (phase !== 'bidding') return;
    const active = players[currentTurn];
    if (!active || active.isHuman || active.bid !== null) return;

    const timer = window.setTimeout(() => {
      const bid = computeAIBid(active.hand, settings.difficulty);
      placeBid(active.id, bid);
    }, 460);
    return () => window.clearTimeout(timer);
  }, [phase, currentTurn, players, settings.difficulty, placeBid]);

  const finishTrick = useCallback(
    (completedTrick: PlayedCard[], playersSnapshot: Player[]) => {
      const winnerSeat = getTrickWinner(completedTrick);
      const winner = playersSnapshot[winnerSeat];
      const leadSuit = completedTrick[0].card.suit;
      const winningPlay = completedTrick.find((p) => p.seat === winnerSeat)!;
      const wasTrumped = leadSuit !== 'S' && winningPlay.card.suit === 'S';

      setTrickWinner(winnerSeat);
      setPhase('trickEnd');
      setStatusBanner(
        winner.isHuman
          ? wasTrumped
            ? 'You trumped & won!'
            : 'You won the trick!'
          : wasTrumped
            ? `${winner.name} trumped!`
            : `${winner.name} won`,
      );
      playTrickWinSound(winner.isHuman);

      const updatedPlayers = playersSnapshot.map((p) =>
        p.id === winnerSeat ? { ...p, tricksWon: p.tricksWon + 1 } : p,
      );
      setPlayers(updatedPlayers);

      // Pause to admire winning card, then sweep cards toward winner
      schedule(() => {
        setSweeping(true);
      }, 760);

      schedule(() => {
        setSweeping(false);
        setStatusBanner(null);
        setTrick([]);
        setTrickWinner(null);

        const isRoundComplete = updatedPlayers[0].hand.length === 0;
        if (!isRoundComplete) {
          setTrickNumber((n) => n + 1);
          setCurrentTurn(winnerSeat);
          setPhase('playing');
          return;
        }

        // Compute round scores
        const entries = updatedPlayers.map((p) => {
          const bid = p.bid ?? 1;
          const rScore = calculateRoundScore(bid, p.tricksWon);
          const totalScore = addScore(p.totalScore, rScore);
          return {
            seat: p.id,
            name: p.name,
            bid,
            tricksWon: p.tricksWon,
            roundScore: rScore,
            totalScore,
          };
        });

        const finalPlayers = updatedPlayers.map((p, idx) => ({
          ...p,
          totalScore: entries[idx].totalScore,
          roundScores: [...p.roundScores, entries[idx].roundScore],
        }));

        const summary: RoundSummary = {
          round,
          dealer,
          entries,
        };

        setPlayers(finalPlayers);
        setHistory((prev) => [...prev, summary]);

        const humanEntry = entries[0];
        if (round >= settings.totalRounds) {
          // End of match!
          const sorted = [...finalPlayers].sort((a, b) => b.totalScore - a.totalScore);
          const didHumanWin = sorted[0].isHuman;
          setStats((prev) => {
            const nextStats: GameStats = {
              gamesPlayed: prev.gamesPlayed + 1,
              gamesWon: prev.gamesWon + (didHumanWin ? 1 : 0),
              bestScore:
                prev.bestScore === null
                  ? humanEntry.totalScore
                  : Math.max(prev.bestScore, humanEntry.totalScore),
              totalRoundsWon: prev.totalRoundsWon + (humanEntry.roundScore > 0 ? 1 : 0),
            };
            saveStats(nextStats);
            return nextStats;
          });
          if (didHumanWin) {
            playGameWinSound();
          } else {
            playRoundEndSound(humanEntry.roundScore >= 0);
          }
          setPhase('gameEnd');
        } else {
          setStats((prev) => {
            const nextStats: GameStats = {
              ...prev,
              totalRoundsWon: prev.totalRoundsWon + (humanEntry.roundScore > 0 ? 1 : 0),
            };
            saveStats(nextStats);
            return nextStats;
          });
          playRoundEndSound(humanEntry.roundScore >= 0);
          setPhase('roundEnd');
        }
      }, 1150);
    },
    [dealer, round, schedule, settings.totalRounds],
  );

  const playCard = useCallback(
    (seat: SeatIndex, card: Card) => {
      const leadSuit = trick.length > 0 ? trick[0].card.suit : card.suit;
      const isTrumpPlay = card.suit === 'S' && trick.length > 0 && leadSuit !== 'S';
      playCardSound(isTrumpPlay);

      setSelectedCardId(null);
      setIllegalToast(null);

      const nextTrick: PlayedCard[] = [...trick, { seat, card }];
      const nextPlayedIds = new Set(playedIds);
      nextPlayedIds.add(card.id);

      const updatedPlayers = players.map((p) =>
        p.id === seat ? { ...p, hand: p.hand.filter((c) => c.id !== card.id) } : p,
      );

      setPlayers(updatedPlayers);
      setTrick(nextTrick);
      setPlayedIds(nextPlayedIds);

      if (nextTrick.length === 4) {
        finishTrick(nextTrick, updatedPlayers);
      } else {
        setCurrentTurn(nextSeat(seat));
      }
    },
    [finishTrick, playedIds, players, trick],
  );

  // Automatic AI card play
  useEffect(() => {
    if (phase !== 'playing') return;
    const active = players[currentTurn];
    if (!active || active.isHuman) return;

    const delay = trick.length === 0 ? 520 : 480;
    const timer = window.setTimeout(() => {
      const chosen = chooseAICard({
        hand: active.hand,
        trick,
        playedIds,
        myPlayer: active,
        players,
        difficulty: settings.difficulty,
      });
      playCard(active.id, chosen);
    }, delay);

    return () => window.clearTimeout(timer);
  }, [phase, currentTurn, players, trick, playedIds, settings.difficulty, playCard]);

  const human = players[0];
  const isHumanTurn = phase === 'playing' && currentTurn === 0;
  const legalMoves = useMemo(() => {
    if (!isHumanTurn) return [];
    return getLegalMoves(human.hand, trick);
  }, [isHumanTurn, human.hand, trick]);

  const legalIds = useMemo(() => new Set(legalMoves.map((c) => c.id)), [legalMoves]);

  const handleCardPress = useCallback(
    (card: Card) => {
      if (phase === 'bidding') {
        // Gentle preview lift while deciding bid
        setSelectedCardId((cur) => (cur === card.id ? null : card.id));
        return;
      }
      if (!isHumanTurn) return;

      const illegalInfo = explainIllegalMove(card, human.hand, trick);
      if (illegalInfo) {
        showIllegalFeedback(card.id, illegalInfo);
        return;
      }

      if (settings.tapMode === 'confirm' && selectedCardId !== card.id) {
        playBidSound();
        setSelectedCardId(card.id);
        return;
      }

      playCard(0, card);
    },
    [
      phase,
      isHumanTurn,
      human.hand,
      trick,
      showIllegalFeedback,
      settings.tapMode,
      selectedCardId,
      playCard,
    ],
  );

  const handleConfirmSelected = useCallback(() => {
    if (!isHumanTurn || !selectedCardId) return;
    const card = human.hand.find((c) => c.id === selectedCardId);
    if (!card) return;
    const illegalInfo = explainIllegalMove(card, human.hand, trick);
    if (illegalInfo) {
      showIllegalFeedback(card.id, illegalInfo);
      return;
    }
    playCard(0, card);
  }, [isHumanTurn, selectedCardId, human.hand, trick, showIllegalFeedback, playCard]);

  const handleNextRound = useCallback(() => {
    const nextRoundNum = round + 1;
    const nextRoundDealer = nextSeat(dealer);
    dealFreshRound(nextRoundNum, nextRoundDealer, players);
  }, [dealFreshRound, dealer, players, round]);

  const handleMainMenu = useCallback(() => {
    clearTimers();
    setShowSettings(false);
    setShowScoreboard(false);
    setPhase('menu');
  }, [clearTimers]);

  // Contextual turn prompt for the human player
  const turnPrompt = useMemo(() => {
    if (phase === 'bidding') {
      return currentTurn === 0 ? 'Choose your call' : `${players[currentTurn].name} is calling…`;
    }
    if (phase === 'playing') {
      if (currentTurn === 0) {
        if (trick.length === 0) return 'Your turn · Lead any card';
        const leadSuit = trick[0].card.suit;
        const meta = SUIT_META[leadSuit];
        const hasLead = human.hand.some((c) => c.suit === leadSuit);
        if (hasLead) return `Your turn · Follow ${meta.plural} ${meta.symbol}`;
        const hasSpade = human.hand.some((c) => c.suit === 'S');
        return hasSpade ? 'Your turn · Play Spade ♠ or beat' : 'Your turn · Play any card';
      }
      return `${players[currentTurn].name}'s turn`;
    }
    return '';
  }, [phase, currentTurn, players, trick, human.hand]);

  const isInGame = phase !== 'menu';

  return (
    <div className="app-shell">
      <div className="felt-backdrop" aria-hidden="true">
        <div className="felt-grain" />
        <div className="table-rail" />
      </div>

      {!isInGame ? (
        <StartScreen
          settings={settings}
          stats={stats}
          onUpdateSettings={updateSettings}
          onStart={startNewMatch}
          onOpenRules={() => setShowRules(true)}
        />
      ) : (
        <div className="game-layout">
          {/* Compact Top HUD */}
          <header className="top-hud">
            <div className="hud-left">
              <div className="hud-pill round-pill">
                <span className="pill-label">Rd</span>
                <strong>
                  {round}/{settings.totalRounds}
                </strong>
              </div>
              <div className="hud-pill trump-pill" title="Spades are always trump">
                <SuitGlyph suit="S" size={14} />
                <span>Trump</span>
              </div>
            </div>

            <div className="hud-actions">
              <button
                type="button"
                id="scoreboard-btn"
                className="hud-icon-btn"
                onClick={() => setShowScoreboard(true)}
                aria-label="Scoreboard"
                title="Scoreboard"
              >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 3v18h18" />
                  <path d="M7 15v-4" />
                  <path d="M12 15V7" />
                  <path d="M17 15v-6" />
                </svg>
              </button>
              <button
                type="button"
                id="sound-btn"
                className="hud-icon-btn"
                onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
                aria-label={settings.soundEnabled ? 'Mute sound' : 'Unmute sound'}
                title={settings.soundEnabled ? 'Sound On' : 'Sound Off'}
              >
                {settings.soundEnabled ? (
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 5L6 9H2v6h4l5 4V5z" />
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 5L6 9H2v6h4l5 4V5z" />
                    <line x1="23" y1="9" x2="17" y2="15" />
                    <line x1="17" y1="9" x2="23" y2="15" />
                  </svg>
                )}
              </button>
              <button
                type="button"
                id="rules-btn"
                className="hud-icon-btn"
                onClick={() => setShowRules(true)}
                aria-label="Rules"
                title="Rules"
              >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="9.5" />
                  <path d="M9.4 9.5a2.8 2.8 0 0 1 5.2 1.2c0 1.8-2.6 2.3-2.6 4" />
                  <circle cx="12" cy="17.5" r="0.6" fill="currentColor" />
                </svg>
              </button>
              <button
                type="button"
                id="settings-btn"
                className="hud-icon-btn"
                onClick={() => setShowSettings(true)}
                aria-label="Settings"
                title="Settings"
              >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.42 1.09H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
              </button>
            </div>
          </header>

          {/* Main Card Table Stage */}
          <main className="table-stage">
            <div className="north-slot">
              <SeatBadge
                player={players[2]}
                position="top"
                isActive={(phase === 'bidding' || phase === 'playing') && currentTurn === 2}
                isDealer={dealer === 2}
                isBidding={phase === 'bidding'}
                isTrickWinner={trickWinner === 2}
              />
            </div>

            <div className="middle-band">
              <div className="west-slot">
                <SeatBadge
                  player={players[3]}
                  position="left"
                  isActive={(phase === 'bidding' || phase === 'playing') && currentTurn === 3}
                  isDealer={dealer === 3}
                  isBidding={phase === 'bidding'}
                  isTrickWinner={trickWinner === 3}
                />
              </div>

              <div className="center-stage">
                <TrickArea
                  trick={trick}
                  trickWinner={trickWinner}
                  sweeping={sweeping}
                  trickNumber={trickNumber}
                  statusBanner={statusBanner}
                />

                {phase === 'bidding' && currentTurn === 0 && (
                  <BiddingPanel
                    hand={human.hand}
                    round={round}
                    onBid={(b) => placeBid(0, b)}
                    onRedeal={handleRedeal}
                  />
                )}
              </div>

              <div className="east-slot">
                <SeatBadge
                  player={players[1]}
                  position="right"
                  isActive={(phase === 'bidding' || phase === 'playing') && currentTurn === 1}
                  isDealer={dealer === 1}
                  isBidding={phase === 'bidding'}
                  isTrickWinner={trickWinner === 1}
                />
              </div>
            </div>
          </main>

          {/* Bottom Human Zone */}
          <section className="south-zone" aria-label="Your hand and status">
            <div className="south-bar">
              <SeatBadge
                player={human}
                position="bottom"
                isActive={(phase === 'bidding' || phase === 'playing') && currentTurn === 0}
                isDealer={dealer === 0}
                isBidding={phase === 'bidding'}
                isTrickWinner={trickWinner === 0}
              />
              {turnPrompt && (
                <div className={`turn-prompt ${currentTurn === 0 ? 'is-you' : ''}`}>
                  {turnPrompt}
                </div>
              )}
            </div>

            <PlayerHand
              hand={human.hand}
              legalIds={legalIds}
              isMyTurn={isHumanTurn}
              isBidding={phase === 'bidding'}
              tapMode={settings.tapMode}
              selectedCardId={selectedCardId}
              shakingCardId={shakingCardId}
              illegalToast={illegalToast}
              onCardPress={handleCardPress}
              onConfirmSelected={handleConfirmSelected}
            />
          </section>
        </div>
      )}

      {/* Modals */}
      {(showScoreboard || phase === 'roundEnd' || phase === 'gameEnd') && (
        <ScoreboardModal
          phase={showScoreboard && phase !== 'roundEnd' && phase !== 'gameEnd' ? 'playing' : phase}
          players={players}
          history={history}
          currentRound={round}
          totalRounds={settings.totalRounds}
          onClose={() => setShowScoreboard(false)}
          onNextRound={handleNextRound}
          onPlayAgain={startNewMatch}
        />
      )}

      {showRules && <RulesModal onClose={() => setShowRules(false)} />}

      {showSettings && (
        <SettingsModal
          settings={settings}
          stats={stats}
          inGame={isInGame}
          onUpdate={updateSettings}
          onRestart={startNewMatch}
          onMainMenu={handleMainMenu}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
