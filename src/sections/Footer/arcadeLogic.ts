export const FRIGHTENED_GHOST_POINTS = [200, 400, 800, 1600] as const;
export const CHERRY_BONUS_POINTS = 500;
export const PELLET_POINTS = 10;
export const POWER_PELLET_POINTS = 50;
export const GHOST_LEVEL_SPEED_MULT = 1.06;
export const GHOST_MAX_LEVEL_CAP = 1.5;

/**
 * Computes score awarded for eating the `eatStreak`-th frightened ghost
 * within a single power potion window: 200, 400, 800, capped at 1600.
 */
export function computeFrightenedGhostScore(eatStreak: number): number {
  const safeIdx = Math.max(0, Math.min(FRIGHTENED_GHOST_POINTS.length - 1, Math.floor(eatStreak) - 1));
  return FRIGHTENED_GHOST_POINTS[safeIdx];
}

/**
 * Computes the level speed multiplier for ghosts, capped strictly at 1.5x.
 */
export function computeGhostLevelSpeedMult(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return Math.min(GHOST_MAX_LEVEL_CAP, Math.pow(GHOST_LEVEL_SPEED_MULT, safeLevel - 1));
}

/**
 * Decrements lives after death and indicates whether Game Over is reached (0 lives left).
 */
export function applyPlayerDeathLives(lives: number): {
  nextLives: number;
  isGameOver: boolean;
} {
  const nextLives = Math.max(0, Math.floor(lives) - 1);
  return {
    nextLives,
    isGameOver: nextLives <= 0,
  };
}
