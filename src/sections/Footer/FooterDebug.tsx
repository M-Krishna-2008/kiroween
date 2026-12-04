import { useEffect } from 'react';
import { useControls } from 'leva';

export interface FooterDebugCfg {
  ghostSpeedMult: number;
  frightenedTimeS: number;
  glitchIntensity: number;
  scanlineOpacity: number;
  noiseFps: number;
}

const FOOTER_DEBUG_DEFAULTS: FooterDebugCfg = {
  ghostSpeedMult: 1.0,
  frightenedTimeS: 7.0,
  glitchIntensity: 1.0,
  scanlineOpacity: 0.24,
  noiseFps: 15,
};

export function FooterDebugControls({
  onChange,
}: {
  onChange: (cfg: FooterDebugCfg) => void;
}) {
  const vals = useControls('Footer · Arcade & Monitor', {
    ghostSpeedMult: { value: FOOTER_DEBUG_DEFAULTS.ghostSpeedMult, min: 0.6, max: 1.6, step: 0.05 },
    frightenedTimeS: { value: FOOTER_DEBUG_DEFAULTS.frightenedTimeS, min: 3, max: 12, step: 0.5 },
    glitchIntensity: { value: FOOTER_DEBUG_DEFAULTS.glitchIntensity, min: 0.2, max: 2.0, step: 0.1 },
    scanlineOpacity: { value: FOOTER_DEBUG_DEFAULTS.scanlineOpacity, min: 0, max: 0.6, step: 0.02 },
    noiseFps: { value: FOOTER_DEBUG_DEFAULTS.noiseFps, min: 4, max: 30, step: 1 },
  });

  useEffect(() => {
    onChange({
      ghostSpeedMult: vals.ghostSpeedMult,
      frightenedTimeS: vals.frightenedTimeS,
      glitchIntensity: vals.glitchIntensity,
      scanlineOpacity: vals.scanlineOpacity,
      noiseFps: vals.noiseFps,
    });
  }, [
    vals.ghostSpeedMult,
    vals.frightenedTimeS,
    vals.glitchIntensity,
    vals.scanlineOpacity,
    vals.noiseFps,
    onChange,
  ]);

  return null;
}
