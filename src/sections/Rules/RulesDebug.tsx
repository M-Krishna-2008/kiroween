import { useEffect } from 'react';
import { useControls } from 'leva';
import { DEFAULT_MAX_TILT_DEG } from './CoffinCard';
import { RULES_MAX_PARTICLES } from './RulesParticlesCanvas';

export interface RulesDebugConfig {
  fogSpeed: number;
  flashIntensity: number;
  maxTilt: number;
  flipDuration: number;
  particleCount: number;
}

const RULES_DEBUG_DEFAULTS: RulesDebugConfig = {
  fogSpeed: 1.0,
  flashIntensity: 1.0,
  maxTilt: DEFAULT_MAX_TILT_DEG,
  flipDuration: 1.3,
  particleCount: 26,
};

export function RulesDebugControls({
  onChange,
}: {
  onChange: (cfg: RulesDebugConfig) => void;
}) {
  const vals = useControls('Rules & Cards', {
    fogSpeed: { value: RULES_DEBUG_DEFAULTS.fogSpeed, min: 0.4, max: 2.2, step: 0.05 },
    flashIntensity: {
      value: RULES_DEBUG_DEFAULTS.flashIntensity,
      min: 0.2,
      max: 1.4,
      step: 0.05,
    },
    maxTilt: { value: RULES_DEBUG_DEFAULTS.maxTilt, min: 0, max: 16, step: 0.5 },
    flipDuration: { value: RULES_DEBUG_DEFAULTS.flipDuration, min: 0.65, max: 2.0, step: 0.05 },
    particleCount: { value: 26, min: 8, max: RULES_MAX_PARTICLES, step: 2 },
  });

  useEffect(() => {
    onChange({
      fogSpeed: vals.fogSpeed,
      flashIntensity: vals.flashIntensity,
      maxTilt: vals.maxTilt,
      flipDuration: vals.flipDuration,
      particleCount: vals.particleCount,
    });
  }, [
    vals.fogSpeed,
    vals.flashIntensity,
    vals.maxTilt,
    vals.flipDuration,
    vals.particleCount,
    onChange,
  ]);

  return null;
}
