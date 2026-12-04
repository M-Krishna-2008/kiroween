export interface HandDebugValues {
  posXOffset: number;
  posY: number;
  posZ: number;
  rotXDeg: number;
  rotYDeg: number;
  rotZDeg: number;
  scale: number;
  animSpeed: number;
}

export interface HandMotionState {
  crawlProgress: number;
  crawlVelocity: number;
  animTimeScale: number;
  twitchBoost: number;
  isComplete: boolean;
}

export interface PointerState {
  x: number;
  y: number;
  active: boolean;
}

// Tuned defaults (verified and refined in ?debug mode)
export const HAND_DEFAULTS: HandDebugValues = {
  posXOffset: 0,
  posY: -0.95,
  posZ: 0.2,
  rotXDeg: 14,
  rotYDeg: -82,
  rotZDeg: 0,
  scale: 0.72,
  animSpeed: 1.0,
};
