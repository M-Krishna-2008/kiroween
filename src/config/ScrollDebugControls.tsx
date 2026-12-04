import { useEffect } from 'react';
import { useControls } from 'leva';
import {
  SCROLL_LENGTH_SCALE,
  SCROLL_LERP,
  updateLenisLiveConfig,
  WHEEL_MULTIPLIER,
} from './scroll';

export function ScrollDebugControls() {
  const vals = useControls('Global Scroll', {
    SCROLL_LERP: { value: SCROLL_LERP, min: 0.02, max: 0.25, step: 0.005 },
    WHEEL_MULTIPLIER: { value: WHEEL_MULTIPLIER, min: 0.25, max: 1.5, step: 0.05 },
    SCROLL_LENGTH_SCALE: { value: SCROLL_LENGTH_SCALE, min: 0.8, max: 2.2, step: 0.05 },
  });

  useEffect(() => {
    updateLenisLiveConfig({
      lerp: vals.SCROLL_LERP,
      wheelMultiplier: vals.WHEEL_MULTIPLIER,
      lengthScale: vals.SCROLL_LENGTH_SCALE,
    });
  }, [vals.SCROLL_LERP, vals.WHEEL_MULTIPLIER, vals.SCROLL_LENGTH_SCALE]);

  return null;
}
