import { useEffect } from 'react';
import { Leva, useControls } from 'leva';
import { ScrollDebugControls } from '../../config/ScrollDebugControls';
import { HAND_DEFAULTS, type HandDebugValues } from './handTypes';
import type { HeroTimeline } from './useHeroTimeline';

interface HeroDebugPanelProps {
  timelineRef: React.MutableRefObject<HeroTimeline | null>;
  onChange: (values: HandDebugValues) => void;
}

export function HeroDebugPanel({ timelineRef, onChange }: HeroDebugPanelProps) {
  const values = useControls('Hand & Timeline', {
    posXOffset: { value: HAND_DEFAULTS.posXOffset, min: -4, max: 4, step: 0.02 },
    posY: { value: HAND_DEFAULTS.posY, min: -3, max: 2, step: 0.02 },
    posZ: { value: HAND_DEFAULTS.posZ, min: -3, max: 3, step: 0.02 },
    rotXDeg: { value: HAND_DEFAULTS.rotXDeg, min: -180, max: 180, step: 1 },
    rotYDeg: { value: HAND_DEFAULTS.rotYDeg, min: -180, max: 180, step: 1 },
    rotZDeg: { value: HAND_DEFAULTS.rotZDeg, min: -180, max: 180, step: 1 },
    scale: { value: HAND_DEFAULTS.scale, min: 0.15, max: 2.5, step: 0.01 },
    animSpeed: { value: HAND_DEFAULTS.animSpeed, min: 0, max: 3, step: 0.05 },
    scrubTimeline: {
      value: false,
      label: 'Scrub Mode',
      onChange: (scrubbing: boolean, _path: string, ctx?: { initial?: boolean }) => {
        if (ctx?.initial) return;
        const tl = timelineRef.current;
        if (!tl) return;
        if (scrubbing) tl.pause();
        else tl.play();
      },
    },
    timelineProgress: {
      value: 1,
      min: 0,
      max: 1,
      step: 0.002,
      onChange: (progress: number, _path: string, ctx?: { initial?: boolean }) => {
        if (ctx?.initial) return;
        const tl = timelineRef.current;
        if (!tl) return;
        tl.pause();
        tl.progress(progress);
      },
    },
  });

  useEffect(() => {
    onChange({
      posXOffset: values.posXOffset,
      posY: values.posY,
      posZ: values.posZ,
      rotXDeg: values.rotXDeg,
      rotYDeg: values.rotYDeg,
      rotZDeg: values.rotZDeg,
      scale: values.scale,
      animSpeed: values.animSpeed,
    });
  }, [
    values.posXOffset,
    values.posY,
    values.posZ,
    values.rotXDeg,
    values.rotYDeg,
    values.rotZDeg,
    values.scale,
    values.animSpeed,
    onChange,
  ]);

  return (
    <>
      <Leva collapsed={false} />
      <ScrollDebugControls />
    </>
  );
}
