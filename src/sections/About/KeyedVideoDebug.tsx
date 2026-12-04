import { useEffect } from 'react';
import { useControls } from 'leva';

export interface KeyingParams {
  uBoost: number;
  uSatMin: number;
  uSatMax: number;
}

const KEYED_VIDEO_DEFAULTS: KeyingParams = {
  uBoost: 2.2,
  uSatMin: 0.08,
  uSatMax: 0.25,
};

export function KeyedVideoDebugControls({
  onChange,
}: {
  onChange: (params: KeyingParams) => void;
}) {
  const values = useControls('About Keying', {
    uBoost: { value: KEYED_VIDEO_DEFAULTS.uBoost, min: 1.0, max: 5.0, step: 0.05 },
    uSatMin: { value: KEYED_VIDEO_DEFAULTS.uSatMin, min: 0.0, max: 0.25, step: 0.005 },
    uSatMax: { value: KEYED_VIDEO_DEFAULTS.uSatMax, min: 0.05, max: 0.6, step: 0.01 },
  });

  useEffect(() => {
    onChange({
      uBoost: values.uBoost,
      uSatMin: values.uSatMin,
      uSatMax: values.uSatMax,
    });
  }, [values.uBoost, values.uSatMin, values.uSatMax, onChange]);

  return null;
}
