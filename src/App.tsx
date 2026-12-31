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
  Suit,
} from './game/types';
import {
  addScore,
  BID_TIMEOUT_SEC,
  PLAY_TIMEOUT_SEC,
  calculateRoundScore,
  chooseAICard,
  chooseAITrumpSuit,
  computeAIBid,
  computeAITrumpAuctionAction,
  dealDeckSplit,
  dealHands,
  explainIllegalMove,
  getLegalMoves,
  getTrickWinner,
  MAX_BID,
  MIN_BID,
  nextSeat,
  sortHand,
  SUIT_META,
} from './game/engine';
import {
  playBidSound,
  playCardSound,
  playDealSound,
  playErrorSound,
  playGameWinSound,
  playPassSound,
  playRoundEndSound,
  playTrickWinSound,
  playTrumpSelectSound,
  setSoundEnabled,
} from './game/sound';
import { loadSettings, loadStats, saveSettings, saveStats } from './game/storage';
import { SeatBadge } from './components/SeatBadge';
import { TrickArea } from './components/TrickArea';
import { PlayerHand } from './components/PlayerHand';
import { BiddingPanel } from './components/BiddingPanel';
import { TrumpAuctionPanel } from './components/TrumpAuctionPanel';
import { TrumpSelectPanel } from './components/TrumpSelectPanel';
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

function nextActiveSeat(from: SeatIndex, passed: boolean[]): SeatIndex {
  let seat = nextSeat(from);
  for (let i = 0; i < 4; i++) {
    if (!passed[seat]) return seat;
    seat = nextSeat(seat);
  }
  return from;
}

export default function App() {
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [stats, setStats] = useState<GameStats>(() => loadStats());
  const [phase, setPhase] = useState<GamePhase>('menu');

  const [players, setPlayers] = useState<Player[]>(() => createInitialPlayers(settings.playerName));
  const [round, setRound] = useState<number>(1);
  const [dealer, setDealer] = useState<SeatIndex>(3); // First turn is nextSeat(dealer) = 0 (You) on Round 1
  const [currentTurn, setCurrentTurn] = useState<SeatIndex>(0);
  const [trumpSuit, setTrumpSuit] = useState<Suit>('S');
  const [trumpDecided, setTrumpDecided] = useState<boolean>(true);

  // Trump auction state
  const [auctionHighestBid, setAuctionHighestBid] = useState<number | null>(null);
  const [auctionHighestBidder, setAuctionHighestBidder] = useState<SeatIndex | null>(null);
  const [auctionPassed, setAuctionPassed] = useState<boolean[]>([false, false, false, false]);
  const [auctionBids, setAuctionBids] = useState<Array<number | null>>([null, null, null, null]);
  const [auctionWinner, setAuctionWinner] = useState<SeatIndex | null>(null);
  const pendingHandsRef = useRef<[Card[], Card[], Card[], Card[]] | null>(null);

  // Countdown timer for human auction / regular bidding turns
  const [timeLeft, setTimeLeft] = useState<number>(BID_TIMEOUT_SEC);

  // Trick state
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

  const showBanner = useCallback(
    (msg: string, durationMs = 1700) => {
      setStatusBanner(msg);
      schedule(() => setStatusBanner((cur) => (cur === msg ? null : cur)), durationMs);
    },
    [schedule],
  );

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
    (roundNum: number, roundDealer: SeatIndex, basePlayers: Player[], modeOverride?: GameSettings['gameMode']) => {
      clearTimers();
      const mode = modeOverride ?? settings.gameMode;
      playDealSound();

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
      setAuctionHighestBid(null);
      setAuctionHighestBidder(null);
      setAuctionPassed([false, false, false, false]);
      setAuctionBids([null, null, null, null]);
      setAuctionWinner(null);
      setTimeLeft(BID_TIMEOUT_SEC);

      if (mode === 'trumpAuction') {
        const { initial5, remaining8 } = dealDeckSplit();
        pendingHandsRef.current = remaining8;
        setTrumpSuit('S');
        setTrumpDecided(false);
        setPlayers(
          basePlayers.map((p, idx) => ({
            ...p,
            hand: initial5[idx],
            bid: null,
            tricksWon: 0,
          })),
        );
        setPhase('trumpAuction');
      } else {
        const hands = dealHands('S');
        pendingHandsRef.current = null;
        setTrumpSuit('S');
        setTrumpDecided(true);
        setPlayers(
          basePlayers.map((p, idx) => ({
            ...p,
            hand: hands[idx],
            bid: null,
            tricksWon: 0,
          })),
        );
        setPhase('bidding');
      }
    },
    [clearTimers, settings.gameMode],
  );

  const startNewMatch = useCallback(() => {
    clearTimers();
    const fresh = createInitialPlayers(settings.playerName);
    setHistory([]);
    setShowScoreboard(false);
    setShowSettings(false);
    dealFreshRound(1, 3, fresh, settings.gameMode);
  }, [clearTimers, dealFreshRound, settings.playerName, settings.gameMode]);

  const handleRedeal = useCallback(() => {
    dealFreshRound(round, dealer, players, settings.gameMode);
    showBanner('Hand redealt!', 1400);
  }, [dealFreshRound, dealer, players, round, settings.gameMode, showBanner]);

  const dealRemainingAndStartBidding = useCallback(
    (chosenSuit: Suit, winnerSeat: SeatIndex | null) => {
      const rem = pendingHandsRef.current;
      pendingHandsRef.current = null;
      playDealSound();

      setTrumpSuit(chosenSuit);
      setTrumpDecided(true);
      setAuctionWinner(winnerSeat);
      setSelectedCardId(null);

      setPlayers((prev) =>
        prev.map((p, idx) => {
          const combined = rem ? [...p.hand, ...rem[idx]] : p.hand;
          return {
            ...p,
            hand: sortHand(combined, chosenSuit),
            bid: null,
            tricksWon: 0,
          };
        }),
      );

      setCurrentTurn(nextSeat(dealer));
      setTimeLeft(BID_TIMEOUT_SEC);
      setPhase('bidding');
    },
    [dealer],
  );

  const handleSelectTrump = useCallback(
    (suit: Suit, winnerSeat: SeatIndex, winningBid: number) => {
      playTrumpSelectSound();
      const meta = SUIT_META[suit];
      const winnerName = players[winnerSeat].isHuman ? 'You' : players[winnerSeat].name;
      showBanner(`${winnerName} set ${meta.plural} ${meta.symbol} (${winningBid}+)`, 1900);
      dealRemainingAndStartBidding(suit, winnerSeat);
    },
    [dealRemainingAndStartBidding, players, showBanner],
  );

  const handleAuctionPass = useCallback(
    (seat: SeatIndex) => {
      playPassSound();
      const updatedPassed = [...auctionPassed];
      updatedPassed[seat] = true;
      setAuctionPassed(updatedPassed);

      const activeSeats = ([0, 1, 2, 3] as SeatIndex[]).filter((s) => !updatedPassed[s]);

      if (activeSeats.length === 0) {
        // All 4 passed -> default Spades
        showBanner('All passed — Spades ♠ default trump', 1800);
        schedule(() => {
          dealRemainingAndStartBidding('S', null);
        }, 520);
        return;
      }

      if (activeSeats.length === 1 && auctionHighestBidder !== null) {
        // 3 passed, highest bidder wins!
        setAuctionWinner(auctionHighestBidder);
        setCurrentTurn(auctionHighestBidder);
        schedule(() => {
          setPhase('trumpSelect');
        }, 360);
        return;
      }

      setCurrentTurn(nextActiveSeat(seat, updatedPassed));
      setTimeLeft(BID_TIMEOUT_SEC);
    },
    [auctionPassed, auctionHighestBidder, dealRemainingAndStartBidding, schedule, showBanner],
  );

  const handleAuctionBid = useCallback(
    (seat: SeatIndex, bid: number) => {
      playBidSound();
      const updatedBids = [...auctionBids];
      updatedBids[seat] = bid;
      setAuctionBids(updatedBids);
      setAuctionHighestBid(bid);
      setAuctionHighestBidder(seat);

      const activeSeats = ([0, 1, 2, 3] as SeatIndex[]).filter((s) => !auctionPassed[s]);
      if (bid >= MAX_BID || activeSeats.length === 1) {
        // Max bid 10 reached or sole remaining bidder -> wins immediately!
        setAuctionWinner(seat);
        setCurrentTurn(seat);
        schedule(() => {
          setPhase('trumpSelect');
        }, 380);
        return;
      }

      setCurrentTurn(nextActiveSeat(seat, auctionPassed));
      setTimeLeft(BID_TIMEOUT_SEC);
    },
    [auctionBids, auctionPassed, schedule],
  );

  const getMinBidForSeat = useCallback(
    (seat: SeatIndex) => {
      if (
        settings.gameMode === 'trumpAuction' &&
        auctionWinner === seat &&
        auctionHighestBid !== null
      ) {
        return Math.max(MIN_BID, auctionHighestBid);
      }
      return MIN_BID;
    },
    [auctionHighestBid, auctionWinner, settings.gameMode],
  );

  const placeBid = useCallback(
    (seat: SeatIndex, bid: number) => {
      playBidSound();
      setPlayers((prev) => {
        const updated = prev.map((p) => (p.id === seat ? { ...p, bid } : p));
        const allBid = updated.every((p) => p.bid !== null);
        if (allBid) {
          schedule(() => {
            // In Trump Auction mode, auction winner leads Trick 1; otherwise player right of dealer
            const leadSeat =
              settings.gameMode === 'trumpAuction' && auctionWinner !== null
                ? auctionWinner
                : nextSeat(dealer);
            setCurrentTurn(leadSeat);
            setPhase('playing');
          }, 340);
        } else {
          setCurrentTurn(nextSeat(seat));
          setTimeLeft(BID_TIMEOUT_SEC);
        }
        return updated;
      });
    },
    [auctionWinner, dealer, schedule, settings.gameMode],
  );

  // Automatic AI Trump Auction turn
  useEffect(() => {
    if (phase !== 'trumpAuction') return;
    const active = players[currentTurn];
    if (!active || active.isHuman || auctionPassed[currentTurn]) return;

    const timer = window.setTimeout(() => {
      const action = computeAITrumpAuctionAction(
        active.hand,
        auctionHighestBid,
        settings.difficulty,
      );
      if (action === 'pass') {
        handleAuctionPass(active.id);
      } else {
        handleAuctionBid(active.id, action);
      }
    }, 620);
    return () => window.clearTimeout(timer);
  }, [
    phase,
    currentTurn,
    players,
    auctionPassed,
    auctionHighestBid,
    settings.difficulty,
    handleAuctionPass,
    handleAuctionBid,
  ]);

  // Automatic AI Trump Suit Selection
  useEffect(() => {
    if (phase !== 'trumpSelect') return;
    const winnerSeat = auctionWinner ?? auctionHighestBidder;
    if (winnerSeat === null) return;
    const winner = players[winnerSeat];
    if (!winner || winner.isHuman) return;

    const timer = window.setTimeout(() => {
      const chosen = chooseAITrumpSuit(winner.hand);
      handleSelectTrump(chosen, winner.id, auctionHighestBid ?? 5);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [phase, auctionWinner, auctionHighestBidder, auctionHighestBid, players, handleSelectTrump]);

  // Automatic AI regular 2–10 bidding turn
  useEffect(() => {
    if (phase !== 'bidding') return;
    const active = players[currentTurn];
    if (!active || active.isHuman || active.bid !== null) return;

    const timer = window.setTimeout(() => {
      const minBid = getMinBidForSeat(active.id);
      const bid = computeAIBid(active.hand, settings.difficulty, trumpSuit, minBid);
      placeBid(active.id, bid);
    }, 480);
    return () => window.clearTimeout(timer);
  }, [phase, currentTurn, players, settings.difficulty, trumpSuit, getMinBidForSeat, placeBid]);

  // 15-second countdown timer for human turns in Trump Auction & Regular 2–10 Bidding
  const isHumanTimedTurn =
    (phase === 'trumpAuction' && currentTurn === 0 && !auctionPassed[0]) ||
    (phase === 'bidding' && currentTurn === 0 && players[0].bid === null);

  useEffect(() => {
    if (!isHumanTimedTurn) return;
    const id = window.setTimeout(() => {
      if (timeLeft <= 1) {
        setTimeLeft(0);
        if (phase === 'trumpAuction') {
          showBanner('Time up — auto-passed', 1300);
          handleAuctionPass(0);
        } else if (phase === 'bidding') {
          const fallbackBid = getMinBidForSeat(0);
          showBanner(`Time up — called ${fallbackBid}`, 1300);
          placeBid(0, fallbackBid);
        }
      } else {
        setTimeLeft((t) => Math.max(0, t - 1));
      }
    }, 1000);
    return () => window.clearTimeout(id);
  }, [isHumanTimedTurn, timeLeft, phase, handleAuctionPass, getMinBidForSeat, placeBid, showBanner]);

  const finishTrick = useCallback(
    (completedTrick: PlayedCard[], playersSnapshot: Player[]) => {
      const winnerSeat = getTrickWinner(completedTrick, trumpSuit);
      const winner = playersSnapshot[winnerSeat];
      const leadSuit = completedTrick[0].card.suit;
      const winningPlay = completedTrick.find((p) => p.seat === winnerSeat)!;
      const wasTrumped = leadSuit !== trumpSuit && winningPlay.card.suit === trumpSuit;
      const tMeta = SUIT_META[trumpSuit];

      setTrickWinner(winnerSeat);
      setPhase('trickEnd');
      setStatusBanner(
        winner.isHuman
          ? wasTrumped
            ? `You trumped (${tMeta.symbol}) & won!`
            : 'You won the trick!'
          : wasTrumped
            ? `${winner.name} trumped (${tMeta.symbol})!`
            : `${winner.name} won`,
      );
      playTrickWinSound(winner.isHuman);

      const updatedPlayers = playersSnapshot.map((p) =>
        p.id === winnerSeat ? { ...p, tricksWon: p.tricksWon + 1 } : p,
      );
      setPlayers(updatedPlayers);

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

        const entries = updatedPlayers.map((p) => {
          const bid = p.bid ?? MIN_BID;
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
          trumpSuit,
          auctionWinner,
          auctionBid: auctionHighestBid,
          entries,
        };

        setPlayers(finalPlayers);
        setHistory((prev) => [...prev, summary]);

        const humanEntry = entries[0];
        if (round >= settings.totalRounds) {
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
    [auctionHighestBid, auctionWinner, dealer, round, schedule, settings.totalRounds, trumpSuit],
  );

  const playCard = useCallback(
    (seat: SeatIndex, card: Card) => {
      const leadSuit = trick.length > 0 ? trick[0].card.suit : card.suit;
      const isTrumpPlay = card.suit === trumpSuit && trick.length > 0 && leadSuit !== trumpSuit;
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
    [finishTrick, playedIds, players, trick, trumpSuit],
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
        trumpSuit,
      });
      playCard(active.id, chosen);
    }, delay);

    return () => window.clearTimeout(timer);
  }, [phase, currentTurn, players, trick, playedIds, settings.difficulty, trumpSuit, playCard]);

  const human = players[0];
  const isHumanTurn = phase === 'playing' && currentTurn === 0;
  const isPreviewHandPhase =
    phase === 'trumpAuction' || phase === 'trumpSelect' || phase === 'bidding';

  const legalMoves = useMemo(() => {
    if (!isHumanTurn) return [];
    return getLegalMoves(human.hand, trick, trumpSuit);
  }, [isHumanTurn, human.hand, trick, trumpSuit]);

  const legalIds = useMemo(() => new Set(legalMoves.map((c) => c.id)), [legalMoves]);

  // Visible countdown + auto-play for the human if no card is played within PLAY_TIMEOUT_SEC
  const [playTimeLeft, setPlayTimeLeft] = useState<number>(PLAY_TIMEOUT_SEC);

  // Reset the countdown whenever a turn starts or ends (so the bar mounts full next turn)
  useEffect(() => {
    setPlayTimeLeft(PLAY_TIMEOUT_SEC);
  }, [isHumanTurn, trick]);

  useEffect(() => {
    if (!isHumanTurn) return;
    const timer = window.setTimeout(() => {
      if (playTimeLeft > 1) {
        setPlayTimeLeft((t) => Math.max(0, t - 1));
        return;
      }
      setPlayTimeLeft(0);
      const chosen = chooseAICard({
        hand: human.hand,
        trick,
        playedIds,
        myPlayer: human,
        players,
        difficulty: settings.difficulty,
        trumpSuit,
      });
      showBanner('Time up — card auto-played', 1300);
      playCard(0, chosen);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [isHumanTurn, playTimeLeft, human, trick, playedIds, players, settings.difficulty, trumpSuit, playCard, showBanner]);

  const handleCardPress = useCallback(
    (card: Card) => {
      if (isPreviewHandPhase) {
        setSelectedCardId((cur) => (cur === card.id ? null : card.id));
        return;
      }
      if (!isHumanTurn) return;

      const illegalInfo = explainIllegalMove(card, human.hand, trick, trumpSuit);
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
      isPreviewHandPhase,
      isHumanTurn,
      human.hand,
      trick,
      trumpSuit,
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
    const illegalInfo = explainIllegalMove(card, human.hand, trick, trumpSuit);
    if (illegalInfo) {
      showIllegalFeedback(card.id, illegalInfo);
      return;
    }
    playCard(0, card);
  }, [isHumanTurn, selectedCardId, human.hand, trick, trumpSuit, showIllegalFeedback, playCard]);

  // Drag-and-drop play: a deliberate drag plays the card directly (no confirm step)
  const handleCardDrop = useCallback(
    (card: Card) => {
      if (!isHumanTurn) return;
      const illegalInfo = explainIllegalMove(card, human.hand, trick, trumpSuit);
      if (illegalInfo) {
        showIllegalFeedback(card.id, illegalInfo);
        return;
      }
      playCard(0, card);
    },
    [isHumanTurn, human.hand, trick, trumpSuit, showIllegalFeedback, playCard],
  );

  const handleNextRound = useCallback(() => {
    const nextRoundNum = round + 1;
    const nextRoundDealer = nextSeat(dealer);
    dealFreshRound(nextRoundNum, nextRoundDealer, players, settings.gameMode);
  }, [dealFreshRound, dealer, players, round, settings.gameMode]);

  const handleMainMenu = useCallback(() => {
    clearTimers();
    setShowSettings(false);
    setShowScoreboard(false);
    setPhase('menu');
  }, [clearTimers]);

  const trumpMeta = SUIT_META[trumpSuit];

  const turnPrompt = useMemo(() => {
    if (phase === 'trumpAuction') {
      return currentTurn === 0
        ? `Your turn · Bid 5+ or Pass (${timeLeft}s)`
        : `${players[currentTurn].name} is bidding for trump…`;
    }
    if (phase === 'trumpSelect') {
      return currentTurn === 0
        ? 'Choose the trump suit'
        : `${players[currentTurn].name} is choosing trump…`;
    }
    if (phase === 'bidding') {
      return currentTurn === 0
        ? `Call ${getMinBidForSeat(0)}–${MAX_BID} (${timeLeft}s)`
        : `${players[currentTurn].name} is calling…`;
    }
    if (phase === 'playing') {
      if (currentTurn === 0) {
        if (trick.length === 0) return 'Your turn · Lead any card';
        const leadSuit = trick[0].card.suit;
        const meta = SUIT_META[leadSuit];
        const hasLead = human.hand.some((c) => c.suit === leadSuit);
        if (hasLead) return `Your turn · Follow ${meta.plural} ${meta.symbol}`;
        const hasTrump = human.hand.some((c) => c.suit === trumpSuit);
        return hasTrump
          ? `Your turn · Trump ${trumpMeta.symbol} or beat`
          : 'Your turn · Play any card';
      }
      return `${players[currentTurn].name}'s turn`;
    }
    return '';
  }, [
    phase,
    currentTurn,
    timeLeft,
    players,
    getMinBidForSeat,
    trick,
    human.hand,
    trumpSuit,
    trumpMeta.symbol,
  ]);

  const isInGame = phase !== 'menu';
  const isAuctionPhase = phase === 'trumpAuction' || phase === 'trumpSelect';
  const hideCenterOverlay = phase === 'trumpAuction' || phase === 'trumpSelect' || phase === 'bidding';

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
              <div
                className={`hud-pill trump-pill ${
                  trumpDecided && trumpMeta.isRed ? 'is-red-trump' : ''
                }`}
                title={trumpDecided ? `${trumpMeta.plural} are trump` : 'Trump pending auction'}
              >
                {trumpDecided ? (
                  <>
                    <SuitGlyph suit={trumpSuit} size={14} />
                    <span>Trump</span>
                  </>
                ) : (
                  <span>? Trump</span>
                )}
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
                isActive={(isAuctionPhase || phase === 'bidding' || phase === 'playing') && currentTurn === 2}
                isDealer={dealer === 2}
                isBidding={phase === 'bidding'}
                isAuctionPhase={isAuctionPhase}
                auctionPassed={auctionPassed[2]}
                auctionBid={auctionBids[2]}
                isAuctionWinner={auctionWinner === 2}
                trumpSuit={trumpSuit}
                isTrickWinner={trickWinner === 2}
              />
            </div>

            <div className="middle-band">
              <div className="west-slot">
                <SeatBadge
                  player={players[3]}
                  position="left"
                  isActive={(isAuctionPhase || phase === 'bidding' || phase === 'playing') && currentTurn === 3}
                  isDealer={dealer === 3}
                  isBidding={phase === 'bidding'}
                  isAuctionPhase={isAuctionPhase}
                  auctionPassed={auctionPassed[3]}
                  auctionBid={auctionBids[3]}
                  isAuctionWinner={auctionWinner === 3}
                  trumpSuit={trumpSuit}
                  isTrickWinner={trickWinner === 3}
                />
              </div>

              <div className="center-stage">
                <TrickArea
                  trick={trick}
                  trickWinner={trickWinner}
                  sweeping={sweeping}
                  trickNumber={trickNumber}
                  trumpSuit={trumpSuit}
                  statusBanner={statusBanner}
                  hideIdleMark={hideCenterOverlay}
                />

                {phase === 'trumpAuction' && currentTurn === 0 && !auctionPassed[0] && (
                  <TrumpAuctionPanel
                    round={round}
                    highestBid={auctionHighestBid}
                    highestBidderName={
                      auctionHighestBidder !== null ? players[auctionHighestBidder].name : null
                    }
                    timeLeft={timeLeft}
                    onBid={(b) => handleAuctionBid(0, b)}
                    onPass={() => handleAuctionPass(0)}
                  />
                )}

                {phase === 'trumpSelect' && currentTurn === 0 && (
                  <TrumpSelectPanel
                    hand5={human.hand}
                    winningBid={auctionHighestBid ?? 5}
                    onSelect={(suit) => handleSelectTrump(suit, 0, auctionHighestBid ?? 5)}
                  />
                )}

                {phase === 'bidding' && currentTurn === 0 && (
                  <BiddingPanel
                    hand={human.hand}
                    round={round}
                    trumpSuit={trumpSuit}
                    minBid={getMinBidForSeat(0)}
                    isAuctionWinner={auctionWinner === 0 && auctionHighestBid !== null}
                    timeLeft={timeLeft}
                    onBid={(b) => placeBid(0, b)}
                    onRedeal={handleRedeal}
                  />
                )}
              </div>

              <div className="east-slot">
                <SeatBadge
                  player={players[1]}
                  position="right"
                  isActive={(isAuctionPhase || phase === 'bidding' || phase === 'playing') && currentTurn === 1}
                  isDealer={dealer === 1}
                  isBidding={phase === 'bidding'}
                  isAuctionPhase={isAuctionPhase}
                  auctionPassed={auctionPassed[1]}
                  auctionBid={auctionBids[1]}
                  isAuctionWinner={auctionWinner === 1}
                  trumpSuit={trumpSuit}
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
                isActive={(isAuctionPhase || phase === 'bidding' || phase === 'playing') && currentTurn === 0}
                isDealer={dealer === 0}
                isBidding={phase === 'bidding'}
                isAuctionPhase={isAuctionPhase}
                auctionPassed={auctionPassed[0]}
                auctionBid={auctionBids[0]}
                isAuctionWinner={auctionWinner === 0}
                trumpSuit={trumpSuit}
                isTrickWinner={trickWinner === 0}
              />
              {turnPrompt && (
                <div className={`turn-prompt ${currentTurn === 0 ? 'is-you' : ''}`}>
                  <span className="turn-prompt-text">{turnPrompt}</span>
                  {isHumanTurn && (
                    <span
                      className={`timer-badge play-timer-badge ${playTimeLeft <= 5 ? 'is-urgent' : ''}`}
                      aria-live="polite"
                    >
                      {playTimeLeft}s
                    </span>
                  )}
                </div>
              )}
            </div>

            {isHumanTurn && (
              <div className="timer-bar-track play-timer-track" aria-hidden="true">
                <div
                  className={`timer-bar-fill ${playTimeLeft <= 5 ? 'is-urgent' : ''}`}
                  style={{ width: `${(playTimeLeft / PLAY_TIMEOUT_SEC) * 100}%` }}
                />
              </div>
            )}

            <PlayerHand
              hand={human.hand}
              legalIds={legalIds}
              isMyTurn={isHumanTurn}
              isBidding={isPreviewHandPhase}
              trumpSuit={trumpDecided ? trumpSuit : 'S'}
              tapMode={settings.tapMode}
              handLayout={settings.handLayout}
              selectedCardId={selectedCardId}
              shakingCardId={shakingCardId}
              illegalToast={illegalToast}
              onCardPress={handleCardPress}
              onCardDrop={handleCardDrop}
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
