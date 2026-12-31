import type { GameSettings, GameStats } from './types';

const SETTINGS_KEY = 'callbreak_settings_v1';
const STATS_KEY = 'callbreak_stats_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  gameMode: 'trumpAuction',
  totalRounds: 5,
  difficulty: 'standard',
  soundEnabled: true,
  tapMode: 'instant',
  handLayout: 'semicircle',
  playerName: 'You',
};

export const DEFAULT_STATS: GameStats = {
  gamesPlayed: 0,
  gamesWon: 0,
  bestScore: null,
  totalRoundsWon: 0,
};

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      gameMode: parsed.gameMode === 'classic' ? 'classic' : 'trumpAuction',
      totalRounds: parsed.totalRounds === 3 ? 3 : 5,
      difficulty:
        parsed.difficulty === 'casual' || parsed.difficulty === 'sharp'
          ? parsed.difficulty
          : 'standard',
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      tapMode: parsed.tapMode === 'confirm' ? 'confirm' : 'instant',
      handLayout: parsed.handLayout === 'arc' ? 'arc' : 'semicircle',
      playerName:
        typeof parsed.playerName === 'string' && parsed.playerName.trim().length > 0
          ? parsed.playerName.trim().slice(0, 14)
          : 'You',
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function loadStats(): GameStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return { ...DEFAULT_STATS };
    const parsed = JSON.parse(raw) as Partial<GameStats>;
    return {
      gamesPlayed: typeof parsed.gamesPlayed === 'number' ? parsed.gamesPlayed : 0,
      gamesWon: typeof parsed.gamesWon === 'number' ? parsed.gamesWon : 0,
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : null,
      totalRoundsWon: typeof parsed.totalRoundsWon === 'number' ? parsed.totalRoundsWon : 0,
    };
  } catch {
    return { ...DEFAULT_STATS };
  }
}

export function saveStats(stats: GameStats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // Ignore
  }
}
