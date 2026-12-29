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

// Classic suit order for sorting hands: Spades (trump) first, then alternating red/black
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

export function sortHand(hand: Card[]): Card[] {
  return [...hand].sort((a, b) => {
    const suitDiff = SUIT_ORDER.indexOf(a.suit) - SUIT_ORDER.indexOf(b.suit);
    if (suitDiff !== 0) return suitDiff;
    return b.rank - a.rank; // High to low within each suit
  });
}

export function dealHands(): [Card[], Card[], Card[], Card[]] {
  const deck = shuffleDeck(createDeck());
  const hands: [Card[], Card[], Card[], Card[]] = [[], [], [], []];
  for (let i = 0; i < 52; i++) {
    hands[i % 4].push(deck[i]);
  }
  return [
    sortHand(hands[0]),
    sortHand(hands[1]),
    sortHand(hands[2]),
    sortHand(hands[3]),
  ];
}

export function nextSeat(seat: SeatIndex): SeatIndex {
  return ((seat + 1) % 4) as SeatIndex;
}

/**
 * Standard Call Break redeal eligibility:
 * A player may request a redeal if they hold no spades OR no face cards (J, Q, K, A).
 */
export function isEligibleForRedeal(hand: Card[]): { eligible: boolean; reason: string | null } {
  const hasSpade = hand.some((c) => c.suit === 'S');
  if (!hasSpade) {
    return { eligible: true, reason: 'No Spades in hand' };
  }
  const hasFace = hand.some((c) => c.rank >= 11);
  if (!hasFace) {
    return { eligible: true, reason: 'No face cards (J, Q, K, A)' };
  }
  return { eligible: false, reason: null };
}

/**
 * Compare two cards within a trick given the lead suit.
 * Returns positive if `a` beats `b`, negative if `b` beats `a`.
 */
export function compareTrickCards(a: Card, b: Card, leadSuit: Suit): number {
  const aTrump = a.suit === 'S';
  const bTrump = b.suit === 'S';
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

export function getWinningPlay(trick: PlayedCard[]): PlayedCard | null {
  if (trick.length === 0) return null;
  const leadSuit = trick[0].card.suit;
  let best = trick[0];
  for (let i = 1; i < trick.length; i++) {
    if (compareTrickCards(trick[i].card, best.card, leadSuit) > 0) {
      best = trick[i];
    }
  }
  return best;
}

export function getTrickWinner(trick: PlayedCard[]): SeatIndex {
  const win = getWinningPlay(trick);
  if (!win) throw new Error('Cannot determine winner of empty trick');
  return win.seat;
}

/**
 * Exact Call Break legal-move rules:
 * 1. Leading: any card is legal.
 * 2. Following a trick:
 *    - If holding the lead suit:
 *      - Must play the lead suit.
 *      - If NO trump spade is currently winning (when lead suit is not Spade),
 *        AND player holds a higher card of the lead suit than current winning card,
 *        player MUST play a higher card of the lead suit.
 *    - If void in the lead suit:
 *      - If holding any spade:
 *        - If no spade has been played yet: MUST play any spade (trump).
 *        - If a spade has already been played:
 *          - If holding a higher spade than the highest spade on the table: MUST overtrump.
 *          - Otherwise (cannot overtrump): may play ANY card in hand.
 *      - If void in spades too: may play ANY card in hand.
 */
export function getLegalMoves(hand: Card[], trick: PlayedCard[]): Card[] {
  if (trick.length === 0) return hand;

  const leadSuit = trick[0].card.suit;
  const winningPlay = getWinningPlay(trick)!;
  const sameSuit = hand.filter((c) => c.suit === leadSuit);

  if (sameSuit.length > 0) {
    // If lead suit is Spades, winningPlay is guaranteed to be Spade
    // If lead suit is non-Spade and someone already trumped with Spade,
    // player cannot beat the spade with leadSuit, so any leadSuit card is legal.
    const isWinningTrumpOtherSuit = leadSuit !== 'S' && winningPlay.card.suit === 'S';
    if (!isWinningTrumpOtherSuit) {
      const higherSameSuit = sameSuit.filter((c) => c.rank > winningPlay.card.rank);
      if (higherSameSuit.length > 0) {
        return higherSameSuit;
      }
    }
    return sameSuit;
  }

  // Player is void in lead suit
  const spades = hand.filter((c) => c.suit === 'S');
  if (spades.length === 0) return hand;

  const trickSpades = trick.filter((p) => p.card.suit === 'S');
  if (trickSpades.length === 0) {
    return spades;
  }

  const highestTrickSpade = Math.max(...trickSpades.map((p) => p.card.rank));
  const higherSpades = spades.filter((c) => c.rank > highestTrickSpade);
  if (higherSpades.length > 0) {
    return higherSpades;
  }

  // Cannot overtrump — any card is legal
  return hand;
}

/**
 * Returns a human-readable rule explanation if attempting to play an illegal card.
 */
export function explainIllegalMove(
  card: Card,
  hand: Card[],
  trick: PlayedCard[],
): IllegalMoveInfo | null {
  const legal = getLegalMoves(hand, trick);
  if (legal.some((c) => c.id === card.id)) return null;

  const leadSuit = trick[0].card.suit;
  const leadMeta = SUIT_META[leadSuit];
  const winningPlay = getWinningPlay(trick)!;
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

  const trickSpades = trick.filter((p) => p.card.suit === 'S');
  if (trickSpades.length === 0) {
    return {
      code: 'must_trump',
      reason: 'Void in lead suit — must trump with a Spade (♠)',
    };
  }

  const highestSpade = Math.max(...trickSpades.map((p) => p.card.rank)) as Rank;
  return {
    code: 'must_overtrump',
    reason: `Must beat ${formatRank(highestSpade)}♠ with a higher Spade`,
  };
}

/**
 * Exact classic Call Break round scoring (rounded cleanly to 1 decimal place).
 * - If tricksWon < bid: -bid
 * - If tricksWon >= bid: bid + (tricksWon - bid) * 0.1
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
 * Estimate expected tricks (1..8) for both AI bidding and the subtle human bid hint.
 */
export function estimateHandStrength(hand: Card[]): number {
  const groups = groupBySuit(hand);
  let expected = 0;

  // Evaluate Spades (trump)
  const spades = groups.S;
  const sRanks = new Set(spades.map((c) => c.rank));
  let highSpadeTricks = 0;
  if (sRanks.has(14)) highSpadeTricks += 1;
  if (sRanks.has(13)) highSpadeTricks += spades.length >= 2 ? 0.95 : 0.45;
  if (sRanks.has(12)) highSpadeTricks += spades.length >= 3 ? 0.85 : spades.length >= 2 ? 0.45 : 0.1;
  if (sRanks.has(11)) highSpadeTricks += spades.length >= 4 ? 0.65 : 0.25;
  if (sRanks.has(10) && spades.length >= 4) highSpadeTricks += 0.35;

  // Extra low spades provide trump control/ruffing
  const extraSpades = Math.max(0, spades.length - Math.ceil(highSpadeTricks) - 1);
  expected += highSpadeTricks + Math.min(extraSpades * 0.65, 2.2);

  // Side suits
  let ruffOpportunities = 0;
  for (const suit of ['H', 'D', 'C'] as Suit[]) {
    const cards = groups[suit];
    const len = cards.length;
    const ranks = new Set(cards.map((c) => c.rank));

    if (len === 0) {
      ruffOpportunities += 0.9;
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
    // Length 3+
    if (ranks.has(14)) expected += len <= 4 ? 0.88 : 0.72;
    if (ranks.has(13)) expected += len <= 4 ? 0.62 : 0.38;
    if (ranks.has(12) && ranks.has(14) && len <= 5) expected += 0.25;
    if (ranks.has(12) && !ranks.has(14) && len === 3) expected += 0.18;
  }

  // Cap ruff opportunities by actual spare low spades available
  const spareSpades = Math.max(0, spades.length - 1);
  expected += Math.min(ruffOpportunities, spareSpades * 0.75);

  return Math.max(1, Math.min(8, expected));
}

export function computeAIBid(hand: Card[], difficulty: Difficulty): number {
  const est = estimateHandStrength(hand);
  let adjusted = est;
  if (difficulty === 'casual') {
    adjusted += (Math.random() - 0.5) * 1.4;
  } else if (difficulty === 'standard') {
    adjusted += (Math.random() - 0.5) * 0.55 - 0.12;
  } else {
    // Sharp players bid slightly conservatively to avoid -bid penalties
    adjusted += (Math.random() - 0.5) * 0.25 - 0.22;
  }
  return Math.max(1, Math.min(8, Math.round(adjusted)));
}

/**
 * Check if a card is guaranteed to be the highest unplayed card in its suit.
 */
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

/**
 * Count how many cards of a suit remain held by opponents.
 */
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
}

export function chooseAICard(ctx: AICardContext): Card {
  const { hand, trick, playedIds, myPlayer, players, difficulty } = ctx;
  const legal = getLegalMoves(hand, trick);
  if (legal.length === 1) return legal[0];

  // Casual mode makes occasional suboptimal choices
  if (difficulty === 'casual' && Math.random() < 0.28) {
    // Still prefer avoiding tossing Ace blindly if non-Ace exists
    const nonAces = legal.filter((c) => c.rank < 14);
    const pool = nonAces.length > 0 ? nonAces : legal;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  const bid = myPlayer.bid ?? 1;
  const needed = bid - myPlayer.tricksWon;
  const groups = groupBySuit(hand);

  // Check if any opponent is desperately close to failing their bid (useful in sharp mode)
  const trickLeaderOrWinner = trick.length > 0 ? getWinningPlay(trick) : null;
  const winnerNeedsTricks = trickLeaderOrWinner
    ? (players[trickLeaderOrWinner.seat].bid ?? 1) > players[trickLeaderOrWinner.seat].tricksWon
    : false;

  // --- LEADING ---
  if (trick.length === 0) {
    const scored = legal.map((card) => {
      let score = 0;
      const isBoss = isHighestRemainingInSuit(card, playedIds, hand);
      const suitLen = groups[card.suit].length;
      const oppCount = remainingOpponentsInSuit(card.suit, playedIds, hand);

      if (needed > 0) {
        if (card.suit !== 'S') {
          if (isBoss && oppCount > 0) {
            score += 65 + (suitLen <= 3 ? 12 : 0);
          } else if (card.rank === 14) {
            score += 60;
          } else if (card.rank === 13 && suitLen >= 2 && oppCount > 0) {
            score += 28;
          } else if (suitLen === 1 && groups.S.length >= 2) {
            // Lead singleton to create a ruffing void
            score += 36 - card.rank;
          } else if (suitLen >= 4) {
            score += 18 - card.rank * 0.7;
          } else {
            score += 12 - card.rank;
          }
        } else {
          // Leading spades
          if (isBoss && oppCount > 0 && (groups.S.length >= 3 || needed <= 2)) {
            score += 58;
          } else if (isBoss && oppCount === 0) {
            score += 10; // Don't waste trump when nobody else has trump
          } else {
            score += 4 - card.rank * 0.8;
          }
        }
      } else {
        // Bid already met — dump low cards from non-trump suits first
        if (card.suit === 'S') {
          score -= 20 + card.rank * 2;
        } else {
          score += 30 - card.rank * 2 + suitLen * 2;
          // Prefer not to lead boss cards if avoiding tricks, unless forced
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
  const currentWin = getWinningPlay(trick)!;
  const winningLegal = legal.filter((c) => compareTrickCards(c, currentWin.card, leadSuit) > 0);
  const losingLegal = legal.filter((c) => compareTrickCards(c, currentWin.card, leadSuit) <= 0);

  const isLastToPlay = trick.length === 3;
  const shouldTryWin =
    needed > 0 || (difficulty === 'sharp' && winnerNeedsTricks && isLastToPlay);

  if (winningLegal.length > 0 && shouldTryWin) {
    // Sort winning cards lowest rank first (for same suit preference), preferring lead suit over trump
    const sortedWinners = [...winningLegal].sort((a, b) => {
      const aIsTrump = a.suit === 'S' && leadSuit !== 'S';
      const bIsTrump = b.suit === 'S' && leadSuit !== 'S';
      if (aIsTrump !== bIsTrump) return aIsTrump ? 1 : -1;
      return a.rank - b.rank;
    });

    if (isLastToPlay) {
      // Win as cheaply as possible!
      return sortedWinners[0];
    }

    // If holding a guaranteed boss card in the winning suit, sometimes play it in 2nd/3rd seat
    const bossWinner = sortedWinners.find((c) => isHighestRemainingInSuit(c, playedIds, hand));
    if (bossWinner && (needed > 0 || difficulty === 'sharp') && sortedWinners[0].suit !== 'S') {
      // If our lowest winning card is very close in rank (e.g. K vs A), take cheapest
      if (bossWinner.rank - sortedWinners[0].rank <= 2) {
        return sortedWinners[0];
      }
      // If an opponent could easily beat a mid-card, play the boss
      return bossWinner;
    }

    return sortedWinners[0];
  }

  // Otherwise, discard the lowest value card (prefer losing cards if bid already met)
  const dumpPool = losingLegal.length > 0 ? losingLegal : legal;
  const scoredDump = dumpPool.map((card) => {
    let penalty = card.rank;
    const suitLen = groups[card.suit].length;

    if (card.suit === 'S') {
      // Heavily protect spades unless forced
      penalty += 40;
    } else {
      // Protect lone high cards (K, Q) that might still win if guarded
      if (card.rank === 14) penalty += 30;
      else if (card.rank === 13 && suitLen >= 2) penalty += 14;
      else if (card.rank === 12 && suitLen >= 3) penalty += 8;

      // Slight preference to shed singletons/doubletons of weak cards to create a void for trumping!
      if (suitLen === 1 && card.rank <= 10) penalty -= 8;
      else if (suitLen === 2 && card.rank <= 9) penalty -= 4;
    }
    return { card, penalty };
  });

  scoredDump.sort((a, b) => a.penalty - b.penalty);
  return scoredDump[0].card;
}
