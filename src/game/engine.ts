import type {
  Card,
  Difficulty,
  IllegalMoveInfo,
  PlayedCard,
  Player,
  Rank,
  SeatIndex,
  Suit,
} from './types';

export const MIN_BID = 2;
export const MAX_BID = 10;
export const MIN_TRUMP_BID = 5;
export const BID_TIMEOUT_SEC = 15;
/** Seconds the human has to play a card before it is auto-played. */
export const PLAY_TIMEOUT_SEC = 20;

export const SUIT_ORDER: Suit[] = ['S', 'H', 'C', 'D'];

export const SUIT_META: Record<
  Suit,
  { symbol: string; name: string; plural: string; isRed: boolean }
> = {
  S: { symbol: '♠', name: 'Spade', plural: 'Spades', isRed: false },
  H: { symbol: '♥', name: 'Heart', plural: 'Hearts', isRed: true },
  D: { symbol: '♦', name: 'Diamond', plural: 'Diamonds', isRed: true },
  C: { symbol: '♣', name: 'Club', plural: 'Clubs', isRed: false },
};

export const ALL_RANKS: Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

/**
 * Put active trump suit first, then alternate black/red for instant visual clarity.
 */
export function getSuitOrder(trumpSuit: Suit = 'S'): Suit[] {
  switch (trumpSuit) {
    case 'H':
      return ['H', 'S', 'D', 'C'];
    case 'D':
      return ['D', 'S', 'H', 'C'];
    case 'C':
      return ['C', 'H', 'S', 'D'];
    case 'S':
    default:
      return ['S', 'H', 'C', 'D'];
  }
}

export function formatRank(rank: Rank): string {
  if (rank === 11) return 'J';
  if (rank === 12) return 'Q';
  if (rank === 13) return 'K';
  if (rank === 14) return 'A';
  return String(rank);
}

export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUIT_ORDER) {
    for (const rank of ALL_RANKS) {
      deck.push({ id: `${suit}-${rank}`, suit, rank });
    }
  }
  return deck;
}

export function shuffleDeck(deck: Card[]): Card[] {
  const arr = [...deck];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function sortHand(hand: Card[], trumpSuit: Suit = 'S'): Card[] {
  const order = getSuitOrder(trumpSuit);
  return [...hand].sort((a, b) => {
    const suitDiff = order.indexOf(a.suit) - order.indexOf(b.suit);
    if (suitDiff !== 0) return suitDiff;
    return b.rank - a.rank; // High to low within each suit
  });
}

export function dealHands(trumpSuit: Suit = 'S'): [Card[], Card[], Card[], Card[]] {
  const deck = shuffleDeck(createDeck());
  const hands: [Card[], Card[], Card[], Card[]] = [[], [], [], []];
  for (let i = 0; i < 52; i++) {
    hands[i % 4].push(deck[i]);
  }
  return [
    sortHand(hands[0], trumpSuit),
    sortHand(hands[1], trumpSuit),
    sortHand(hands[2], trumpSuit),
    sortHand(hands[3], trumpSuit),
  ];
}

/**
 * Split a single shuffled 52-card deck into 5 initial cards + 8 remaining cards per player
 * for the Trump Auction mode.
 */
export function dealDeckSplit(): {
  initial5: [Card[], Card[], Card[], Card[]];
  remaining8: [Card[], Card[], Card[], Card[]];
} {
  const deck = shuffleDeck(createDeck());
  const initial5: [Card[], Card[], Card[], Card[]] = [[], [], [], []];
  const remaining8: [Card[], Card[], Card[], Card[]] = [[], [], [], []];

  // First 20 cards -> 5 per player
  for (let i = 0; i < 20; i++) {
    initial5[i % 4].push(deck[i]);
  }
  // Remaining 32 cards -> 8 per player
  for (let i = 20; i < 52; i++) {
    remaining8[i % 4].push(deck[i]);
  }

  return {
    initial5: [
      sortHand(initial5[0], 'S'),
      sortHand(initial5[1], 'S'),
      sortHand(initial5[2], 'S'),
      sortHand(initial5[3], 'S'),
    ],
    remaining8,
  };
}

export function nextSeat(seat: SeatIndex): SeatIndex {
  return ((seat + 1) % 4) as SeatIndex;
}

/**
 * Redeal eligibility:
 * A player may request a redeal if they hold NO cards of the active trump suit
 * OR NO face cards (J, Q, K, A).
 */
export function isEligibleForRedeal(
  hand: Card[],
  trumpSuit: Suit = 'S',
): { eligible: boolean; reason: string | null } {
  const hasTrump = hand.some((c) => c.suit === trumpSuit);
  if (!hasTrump) {
    const meta = SUIT_META[trumpSuit];
    return { eligible: true, reason: `No ${meta.plural} (${meta.symbol}) in hand` };
  }
  const hasFace = hand.some((c) => c.rank >= 11);
  if (!hasFace) {
    return { eligible: true, reason: 'No face cards (J, Q, K, A)' };
  }
  return { eligible: false, reason: null };
}

/**
 * Compare two cards within a trick given the lead suit and active trump suit.
 * Returns positive if `a` beats `b`, negative if `b` beats `a`.
 */
export function compareTrickCards(
  a: Card,
  b: Card,
  leadSuit: Suit,
  trumpSuit: Suit = 'S',
): number {
  const aTrump = a.suit === trumpSuit;
  const bTrump = b.suit === trumpSuit;
  if (aTrump && !bTrump) return 1;
  if (!aTrump && bTrump) return -1;
  if (aTrump && bTrump) return a.rank - b.rank;

  const aLead = a.suit === leadSuit;
  const bLead = b.suit === leadSuit;
  if (aLead && !bLead) return 1;
  if (!aLead && bLead) return -1;
  if (aLead && bLead) return a.rank - b.rank;
  return 0;
}

export function getWinningPlay(trick: PlayedCard[], trumpSuit: Suit = 'S'): PlayedCard | null {
  if (trick.length === 0) return null;
  const leadSuit = trick[0].card.suit;
  let best = trick[0];
  for (let i = 1; i < trick.length; i++) {
    if (compareTrickCards(trick[i].card, best.card, leadSuit, trumpSuit) > 0) {
      best = trick[i];
    }
  }
  return best;
}

export function getTrickWinner(trick: PlayedCard[], trumpSuit: Suit = 'S'): SeatIndex {
  const win = getWinningPlay(trick, trumpSuit);
  if (!win) throw new Error('Cannot determine winner of empty trick');
  return win.seat;
}

/**
 * Exact Call Break legal-move rules parameterized by active trumpSuit:
 * 1. Leading: any card is legal.
 * 2. Following:
 *    - Holding lead suit: must play lead suit, and beat current winning card if no
 *      other-suit trump is winning and player holds a higher card of lead suit.
 *    - Void in lead suit:
 *      - Holding active trump suit: must play trump (and over-trump if able).
 *      - Cannot over-trump or void in trump: any card is legal.
 */
export function getLegalMoves(hand: Card[], trick: PlayedCard[], trumpSuit: Suit = 'S'): Card[] {
  if (trick.length === 0) return hand;

  const leadSuit = trick[0].card.suit;
  const winningPlay = getWinningPlay(trick, trumpSuit)!;
  const sameSuit = hand.filter((c) => c.suit === leadSuit);

  if (sameSuit.length > 0) {
    const isWinningTrumpOtherSuit = leadSuit !== trumpSuit && winningPlay.card.suit === trumpSuit;
    if (!isWinningTrumpOtherSuit) {
      const higherSameSuit = sameSuit.filter((c) => c.rank > winningPlay.card.rank);
      if (higherSameSuit.length > 0) {
        return higherSameSuit;
      }
    }
    return sameSuit;
  }

  // Player is void in lead suit
  const trumps = hand.filter((c) => c.suit === trumpSuit);
  if (trumps.length === 0) return hand;

  const trickTrumps = trick.filter((p) => p.card.suit === trumpSuit);
  if (trickTrumps.length === 0) {
    return trumps;
  }

  const highestTrickTrump = Math.max(...trickTrumps.map((p) => p.card.rank));
  const higherTrumps = trumps.filter((c) => c.rank > highestTrickTrump);
  if (higherTrumps.length > 0) {
    return higherTrumps;
  }

  // Cannot over-trump — any card is legal
  return hand;
}

/**
 * Returns a human-readable rule explanation if attempting to play an illegal card.
 */
export function explainIllegalMove(
  card: Card,
  hand: Card[],
  trick: PlayedCard[],
  trumpSuit: Suit = 'S',
): IllegalMoveInfo | null {
  const legal = getLegalMoves(hand, trick, trumpSuit);
  if (legal.some((c) => c.id === card.id)) return null;

  const leadSuit = trick[0].card.suit;
  const leadMeta = SUIT_META[leadSuit];
  const trumpMeta = SUIT_META[trumpSuit];
  const winningPlay = getWinningPlay(trick, trumpSuit)!;
  const sameSuit = hand.filter((c) => c.suit === leadSuit);

  if (sameSuit.length > 0) {
    if (card.suit !== leadSuit) {
      return {
        code: 'follow_suit',
        reason: `Must follow ${leadMeta.plural} (${leadMeta.symbol})`,
      };
    }
    return {
      code: 'must_beat_lead',
      reason: `Must play a higher ${leadMeta.name} than ${formatRank(winningPlay.card.rank)}${leadMeta.symbol}`,
    };
  }

  const trickTrumps = trick.filter((p) => p.card.suit === trumpSuit);
  if (trickTrumps.length === 0) {
    return {
      code: 'must_trump',
      reason: `Void in ${leadMeta.plural} — must trump with a ${trumpMeta.name} (${trumpMeta.symbol})`,
    };
  }

  const highestTrump = Math.max(...trickTrumps.map((p) => p.card.rank)) as Rank;
  return {
    code: 'must_overtrump',
    reason: `Must beat ${formatRank(highestTrump)}${trumpMeta.symbol} with a higher ${trumpMeta.name}`,
  };
}

/**
 * Exact classic Call Break round scoring (rounded cleanly to 1 decimal place).
 */
export function calculateRoundScore(bid: number, tricksWon: number): number {
  if (tricksWon < bid) {
    return -bid;
  }
  const tenths = bid * 10 + (tricksWon - bid);
  return tenths / 10;
}

export function addScore(current: number, delta: number): number {
  return Math.round((current + delta) * 10) / 10;
}

export function formatScore(score: number): string {
  const rounded = Math.round(score * 10) / 10;
  return rounded.toFixed(1);
}

/**
 * Group a hand by suit for strategic evaluation.
 */
function groupBySuit(hand: Card[]): Record<Suit, Card[]> {
  const groups: Record<Suit, Card[]> = { S: [], H: [], D: [], C: [] };
  for (const c of hand) {
    groups[c.suit].push(c);
  }
  for (const s of SUIT_ORDER) {
    groups[s].sort((a, b) => b.rank - a.rank);
  }
  return groups;
}

/**
 * Estimate expected tricks (2..10) for both AI bidding and human bid hint.
 */
export function estimateHandStrength(hand: Card[], trumpSuit: Suit = 'S'): number {
  const groups = groupBySuit(hand);
  let expected = 0;

  // Evaluate active trump suit
  const trumps = groups[trumpSuit];
  const tRanks = new Set(trumps.map((c) => c.rank));
  let highTrumpTricks = 0;
  if (tRanks.has(14)) highTrumpTricks += 1;
  if (tRanks.has(13)) highTrumpTricks += trumps.length >= 2 ? 0.95 : 0.45;
  if (tRanks.has(12)) highTrumpTricks += trumps.length >= 3 ? 0.85 : trumps.length >= 2 ? 0.45 : 0.1;
  if (tRanks.has(11)) highTrumpTricks += trumps.length >= 4 ? 0.65 : 0.25;
  if (tRanks.has(10) && trumps.length >= 4) highTrumpTricks += 0.35;

  const extraTrumps = Math.max(0, trumps.length - Math.ceil(highTrumpTricks) - 1);
  expected += highTrumpTricks + Math.min(extraTrumps * 0.68, 2.8);

  // Side suits
  let ruffOpportunities = 0;
  for (const suit of SUIT_ORDER) {
    if (suit === trumpSuit) continue;
    const cards = groups[suit];
    const len = cards.length;
    const ranks = new Set(cards.map((c) => c.rank));

    if (len === 0) {
      ruffOpportunities += 0.95;
      continue;
    }
    if (len === 1) {
      if (ranks.has(14)) expected += 0.95;
      else ruffOpportunities += 0.55;
      continue;
    }
    if (len === 2) {
      if (ranks.has(14)) expected += 0.92;
      if (ranks.has(13)) expected += ranks.has(14) ? 0.8 : 0.52;
      ruffOpportunities += 0.18;
      continue;
    }
    if (ranks.has(14)) expected += len <= 4 ? 0.88 : 0.72;
    if (ranks.has(13)) expected += len <= 4 ? 0.62 : 0.38;
    if (ranks.has(12) && ranks.has(14) && len <= 5) expected += 0.25;
    if (ranks.has(12) && !ranks.has(14) && len === 3) expected += 0.18;
  }

  const spareTrumps = Math.max(0, trumps.length - 1);
  expected += Math.min(ruffOpportunities, spareTrumps * 0.75);

  return Math.max(MIN_BID, Math.min(MAX_BID, expected));
}

export function computeAIBid(
  hand: Card[],
  difficulty: Difficulty,
  trumpSuit: Suit = 'S',
  minBid: number = MIN_BID,
): number {
  const est = estimateHandStrength(hand, trumpSuit);
  let adjusted = est;
  if (difficulty === 'casual') {
    adjusted += (Math.random() - 0.5) * 1.4;
  } else if (difficulty === 'standard') {
    adjusted += (Math.random() - 0.5) * 0.55 - 0.12;
  } else {
    adjusted += (Math.random() - 0.5) * 0.25 - 0.22;
  }
  const effectiveMin = Math.max(MIN_BID, minBid);
  return Math.max(effectiveMin, Math.min(MAX_BID, Math.round(adjusted)));
}

/**
 * Evaluate each suit as candidate trump from an initial 5-card hand.
 */
export function evaluateBestTrumpSuit5(hand5: Card[]): { suit: Suit; projectedTricks: number } {
  const groups = groupBySuit(hand5);
  let bestSuit: Suit = 'S';
  let bestScore = -1;

  for (const suit of SUIT_ORDER) {
    const cards = groups[suit];
    const len = cards.length;
    const ranks = new Set(cards.map((c) => c.rank));

    let score = 0;
    // Suit length weight (having 3+ of your chosen trump in 5 cards is huge)
    if (len === 1) score += 0.2;
    else if (len === 2) score += 0.85;
    else if (len === 3) score += 1.95;
    else if (len === 4) score += 3.15;
    else if (len === 5) score += 4.35;

    // Honors in candidate trump suit
    if (ranks.has(14)) score += 1.35;
    if (ranks.has(13)) score += len >= 2 ? 0.95 : 0.65;
    if (ranks.has(12)) score += len >= 2 ? 0.65 : 0.3;
    if (ranks.has(11)) score += len >= 3 ? 0.45 : 0.18;
    if (ranks.has(10) && len >= 3) score += 0.22;

    // Side-suit high cards contribute sure tricks
    for (const other of SUIT_ORDER) {
      if (other === suit) continue;
      for (const c of groups[other]) {
        if (c.rank === 14) score += 0.9;
        else if (c.rank === 13) score += 0.42;
        else if (c.rank === 12) score += 0.15;
      }
    }

    // Baseline expected contribution from the 8 undealt cards
    score += 1.95;

    // Slight preference for Spades on exact ties
    const tieBias = suit === 'S' ? 0.01 : 0;
    if (score + tieBias > bestScore) {
      bestScore = score + tieBias;
      bestSuit = suit;
    }
  }

  return { suit: bestSuit, projectedTricks: bestScore };
}

export function chooseAITrumpSuit(hand5: Card[]): Suit {
  return evaluateBestTrumpSuit5(hand5).suit;
}

/**
 * Decide an AI player's trump auction move given only their initial 5 cards.
 * Returns `'pass'` or a strictly higher integer bid in [MIN_TRUMP_BID..MAX_BID].
 */
export function computeAITrumpAuctionAction(
  hand5: Card[],
  highestBid: number | null,
  difficulty: Difficulty,
): 'pass' | number {
  const minRequired = highestBid === null ? MIN_TRUMP_BID : highestBid + 1;
  if (minRequired > MAX_BID) return 'pass';

  const { projectedTricks } = evaluateBestTrumpSuit5(hand5);
  let target = projectedTricks;
  if (difficulty === 'casual') {
    target += (Math.random() - 0.5) * 1.4;
  } else if (difficulty === 'standard') {
    target += (Math.random() - 0.5) * 0.65 - 0.15;
  } else {
    target += (Math.random() - 0.5) * 0.3 - 0.25;
  }

  const maxWilling = Math.min(MAX_BID, Math.floor(target));
  if (maxWilling >= minRequired) {
    // Bid incrementally (just enough to take the lead) rather than jumping straight to max
    return minRequired;
  }
  return 'pass';
}

function isHighestRemainingInSuit(card: Card, playedIds: Set<string>, myHand: Card[]): boolean {
  const myIds = new Set(myHand.map((c) => c.id));
  for (let r = 14; r > card.rank; r--) {
    const id = `${card.suit}-${r}`;
    if (!playedIds.has(id) && !myIds.has(id)) {
      return false;
    }
  }
  return true;
}

function remainingOpponentsInSuit(suit: Suit, playedIds: Set<string>, myHand: Card[]): number {
  const playedInSuit = ALL_RANKS.filter((r) => playedIds.has(`${suit}-${r}`)).length;
  const mineInSuit = myHand.filter((c) => c.suit === suit).length;
  return Math.max(0, 13 - playedInSuit - mineInSuit);
}

export interface AICardContext {
  hand: Card[];
  trick: PlayedCard[];
  playedIds: Set<string>;
  myPlayer: Player;
  players: Player[];
  difficulty: Difficulty;
  trumpSuit?: Suit;
}

export function chooseAICard(ctx: AICardContext): Card {
  const { hand, trick, playedIds, myPlayer, players, difficulty, trumpSuit = 'S' } = ctx;
  const legal = getLegalMoves(hand, trick, trumpSuit);
  if (legal.length === 1) return legal[0];

  if (difficulty === 'casual' && Math.random() < 0.28) {
    const nonAces = legal.filter((c) => c.rank < 14);
    const pool = nonAces.length > 0 ? nonAces : legal;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  const bid = myPlayer.bid ?? MIN_BID;
  const needed = bid - myPlayer.tricksWon;
  const groups = groupBySuit(hand);

  const trickLeaderOrWinner = trick.length > 0 ? getWinningPlay(trick, trumpSuit) : null;
  const winnerNeedsTricks = trickLeaderOrWinner
    ? (players[trickLeaderOrWinner.seat].bid ?? MIN_BID) >
      players[trickLeaderOrWinner.seat].tricksWon
    : false;

  // --- LEADING ---
  if (trick.length === 0) {
    const scored = legal.map((card) => {
      let score = 0;
      const isBoss = isHighestRemainingInSuit(card, playedIds, hand);
      const suitLen = groups[card.suit].length;
      const oppCount = remainingOpponentsInSuit(card.suit, playedIds, hand);
      const isTrump = card.suit === trumpSuit;

      if (needed > 0) {
        if (!isTrump) {
          if (isBoss && oppCount > 0) {
            score += 65 + (suitLen <= 3 ? 12 : 0);
          } else if (card.rank === 14) {
            score += 60;
          } else if (card.rank === 13 && suitLen >= 2 && oppCount > 0) {
            score += 28;
          } else if (suitLen === 1 && groups[trumpSuit].length >= 2) {
            score += 36 - card.rank;
          } else if (suitLen >= 4) {
            score += 18 - card.rank * 0.7;
          } else {
            score += 12 - card.rank;
          }
        } else {
          if (isBoss && oppCount > 0 && (groups[trumpSuit].length >= 3 || needed <= 2)) {
            score += 58;
          } else if (isBoss && oppCount === 0) {
            score += 10;
          } else {
            score += 4 - card.rank * 0.8;
          }
        }
      } else {
        if (isTrump) {
          score -= 20 + card.rank * 2;
        } else {
          score += 30 - card.rank * 2 + suitLen * 2;
          if (isBoss) score -= 18;
        }
      }

      if (difficulty === 'standard') {
        score += (Math.random() - 0.5) * 4;
      }
      return { card, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored[0].card;
  }

  // --- FOLLOWING ---
  const leadSuit = trick[0].card.suit;
  const currentWin = getWinningPlay(trick, trumpSuit)!;
  const winningLegal = legal.filter(
    (c) => compareTrickCards(c, currentWin.card, leadSuit, trumpSuit) > 0,
  );
  const losingLegal = legal.filter(
    (c) => compareTrickCards(c, currentWin.card, leadSuit, trumpSuit) <= 0,
  );

  const isLastToPlay = trick.length === 3;
  const shouldTryWin =
    needed > 0 || (difficulty === 'sharp' && winnerNeedsTricks && isLastToPlay);

  if (winningLegal.length > 0 && shouldTryWin) {
    const sortedWinners = [...winningLegal].sort((a, b) => {
      const aIsTrump = a.suit === trumpSuit && leadSuit !== trumpSuit;
      const bIsTrump = b.suit === trumpSuit && leadSuit !== trumpSuit;
      if (aIsTrump !== bIsTrump) return aIsTrump ? 1 : -1;
      return a.rank - b.rank;
    });

    if (isLastToPlay) {
      return sortedWinners[0];
    }

    const bossWinner = sortedWinners.find((c) => isHighestRemainingInSuit(c, playedIds, hand));
    if (
      bossWinner &&
      (needed > 0 || difficulty === 'sharp') &&
      sortedWinners[0].suit !== trumpSuit
    ) {
      if (bossWinner.rank - sortedWinners[0].rank <= 2) {
        return sortedWinners[0];
      }
      return bossWinner;
    }

    return sortedWinners[0];
  }

  const dumpPool = losingLegal.length > 0 ? losingLegal : legal;
  const scoredDump = dumpPool.map((card) => {
    let penalty = card.rank;
    const suitLen = groups[card.suit].length;

    if (card.suit === trumpSuit) {
      penalty += 40;
    } else {
      if (card.rank === 14) penalty += 30;
      else if (card.rank === 13 && suitLen >= 2) penalty += 14;
      else if (card.rank === 12 && suitLen >= 3) penalty += 8;

      if (suitLen === 1 && card.rank <= 10) penalty -= 8;
      else if (suitLen === 2 && card.rank <= 9) penalty -= 4;
    }
    return { card, penalty };
  });

  scoredDump.sort((a, b) => a.penalty - b.penalty);
  return scoredDump[0].card;
}
