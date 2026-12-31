export type Suit = 'S' | 'H' | 'D' | 'C';

export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;
// 11 = J, 12 = Q, 13 = K, 14 = A

export interface Card {
  id: string;
  suit: Suit;
  rank: Rank;
}

export type SeatIndex = 0 | 1 | 2 | 3;
// 0 = South (Human), 1 = East, 2 = North, 3 = West
// Counter-clockwise play order: 0 -> 1 -> 2 -> 3 -> 0

export type GameMode = 'classic' | 'trumpAuction';

export type Difficulty = 'casual' | 'standard' | 'sharp';

export type TapMode = 'instant' | 'confirm';

export type HandLayout = 'arc' | 'semicircle';

export interface Player {
  id: SeatIndex;
  name: string;
  shortLabel: string;
  isHuman: boolean;
  avatarColor: string;
  hand: Card[];
  bid: number | null;
  tricksWon: number;
  totalScore: number; // stored rounded to 1 decimal place
  roundScores: number[];
}

export interface PlayedCard {
  seat: SeatIndex;
  card: Card;
}

export interface RoundSummary {
  round: number;
  dealer: SeatIndex;
  trumpSuit: Suit;
  auctionWinner: SeatIndex | null;
  auctionBid: number | null;
  entries: Array<{
    seat: SeatIndex;
    name: string;
    bid: number;
    tricksWon: number;
    roundScore: number;
    totalScore: number;
  }>;
}

export type GamePhase =
  | 'menu'
  | 'trumpAuction'
  | 'trumpSelect'
  | 'bidding'
  | 'playing'
  | 'trickEnd'
  | 'roundEnd'
  | 'gameEnd';

export interface IllegalMoveInfo {
  reason: string;
  code: 'follow_suit' | 'must_beat_lead' | 'must_trump' | 'must_overtrump';
}

export interface GameSettings {
  gameMode: GameMode;
  totalRounds: 3 | 5;
  difficulty: Difficulty;
  soundEnabled: boolean;
  tapMode: TapMode;
  handLayout: HandLayout;
  playerName: string;
}

export interface GameStats {
  gamesPlayed: number;
  gamesWon: number;
  bestScore: number | null;
  totalRoundsWon: number;
}
