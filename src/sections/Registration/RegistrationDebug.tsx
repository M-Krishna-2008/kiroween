import { useEffect } from 'react';
import { useControls } from 'leva';
import {
  BAT_COUNT_DESKTOP,
  DEFAULT_RAGGED_EDGE_PX,
} from './useDatesToRegTransition';

interface RegistrationDebugProps {
  onChange: (cfg: { batCount: number; raggedHeightPx: number; igniteDelayS: number }) => void;
}

export function RegistrationDebugControls({ onChange }: RegistrationDebugProps) {
  const vals = useControls('Dates -> Registration', {
    batCount: { value: BAT_COUNT_DESKTOP, min: 10, max: 160, step: 2 },
    raggedHeightPx: { value: DEFAULT_RAGGED_EDGE_PX, min: 24, max: 180, step: 4 },
    igniteDelayS: { value: 0, min: 0, max: 1.5, step: 0.05 },
  });

  useEffect(() => {
    onChange({
      batCount: vals.batCount,
      raggedHeightPx: vals.raggedHeightPx,
      igniteDelayS: vals.igniteDelayS,
    });
  }, [vals.batCount, vals.raggedHeightPx, vals.igniteDelayS, onChange]);

  return null;
}
