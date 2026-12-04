import { EVENT } from '../../content/event';
import type { PumpkinState } from './PumpkinMascot';

export interface RegistrationValues {
  name: string;
  email: string;
  teamName: string;
  teamSize: number | null;
  track: string | null;
}

export interface FieldTouchState {
  name: boolean;
  email: boolean;
  teamName: boolean;
  teamSize: boolean;
  track: boolean;
}

export type FieldKey = keyof RegistrationValues;

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;
export const NAME_ALLOWED_PATTERN = /^[A-Za-zÀ-ÿ\s'.-]+$/;

export function countLetters(str: string): number {
  return (str.match(/[A-Za-zÀ-ÿ]/g) ?? []).length;
}

export function validateName(raw: string): boolean {
  const trimmed = raw.trim();
  return (
    trimmed.length >= 3 &&
    NAME_ALLOWED_PATTERN.test(trimmed) &&
    countLetters(trimmed) >= 3
  );
}

export function validateEmail(raw: string): boolean {
  return EMAIL_PATTERN.test(raw.trim());
}

export function validateTeamName(raw: string): boolean {
  return raw.trim().length >= 2;
}

export function validateTeamSize(size: number | null): boolean {
  return size !== null && size >= 1 && size <= EVENT.registration.maxTeamSize;
}

export function validateTrack(track: string | null): boolean {
  return track !== null && EVENT.registration.tracks.some((t) => t.id === track);
}

export function resolveTextFieldState(
  raw: string,
  touched: boolean,
  typingPending: boolean,
  isValidFn: (v: string) => boolean
): PumpkinState {
  const trimmed = raw.trim();
  if (isValidFn(raw)) return 'happy';
  if (trimmed.length === 0) {
    return touched ? 'angry' : 'idle';
  }
  if (typingPending || !touched) return 'typing';
  return 'angry';
}

export function getHelperCopy(
  key: FieldKey,
  state: PumpkinState,
  rawValue: string | number | null
): string {
  const f = EVENT.registration.fields;
  if (key === 'name') {
    if (state === 'happy') return f.name.happyHelper;
    if (state === 'typing') return f.name.thinkingHelper;
    if (state === 'angry') {
      return String(rawValue ?? '').trim().length === 0
        ? f.name.angryEmpty
        : f.name.angryInvalid;
    }
    return f.name.idleHelper;
  }
  if (key === 'email') {
    if (state === 'happy') return f.email.happyHelper;
    if (state === 'typing') return f.email.thinkingHelper;
    if (state === 'angry') {
      return String(rawValue ?? '').trim().length === 0
        ? f.email.angryEmpty
        : f.email.angryInvalid;
    }
    return f.email.idleHelper;
  }
  if (key === 'teamName') {
    if (state === 'happy') return f.teamName.happyHelper;
    if (state === 'typing') return f.teamName.thinkingHelper;
    if (state === 'angry') {
      return String(rawValue ?? '').trim().length === 0
        ? f.teamName.angryEmpty
        : f.teamName.angryInvalid;
    }
    return f.teamName.idleHelper;
  }
  if (key === 'teamSize') {
    if (state === 'happy') return f.teamSize.happyHelper;
    if (state === 'angry') return f.teamSize.angryEmpty;
    return f.teamSize.idleHelper;
  }
  if (state === 'happy') return f.track.happyHelper;
  if (state === 'angry') return f.track.angryEmpty;
  return f.track.idleHelper;
}
