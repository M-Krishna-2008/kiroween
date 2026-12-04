import { forwardRef, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { Button } from '../../components/Button';
import { EVENT } from '../../content/event';
import {
  preloadPumpkinSprites,
  PUMPKIN_SPRITE_URLS,
  PumpkinMascot,
  type PumpkinState,
} from './PumpkinMascot';
import {
  type FieldKey,
  type FieldTouchState,
  getHelperCopy,
  type RegistrationValues,
  resolveTextFieldState,
  validateEmail,
  validateName,
  validateTeamName,
  validateTeamSize,
  validateTrack,
} from './validation';

const TYPING_DEBOUNCE_MS = 150;
const SUBMIT_LOADING_MS = 900;

interface RegistrationFormProps {
  reducedMotion: boolean;
  headingBlockRef: React.RefObject<HTMLDivElement>;
  fieldRowRefs: React.MutableRefObject<(HTMLElement | null)[]>;
}

export const RegistrationForm = forwardRef<HTMLDivElement, RegistrationFormProps>(
  function RegistrationForm({ reducedMotion, headingBlockRef, fieldRowRefs }, cardRef) {
    const [values, setValues] = useState<RegistrationValues>({
      name: '',
      email: '',
      teamName: '',
      teamSize: null,
      track: null,
    });

    const [touched, setTouched] = useState<FieldTouchState>({
      name: false,
      email: false,
      teamName: false,
      teamSize: false,
      track: false,
    });

    // Debounced text-typing indicator (~150ms, prevents rapid flicker between thinking/angry)
    const [typingActive, setTypingActive] = useState<Record<'name' | 'email' | 'teamName', boolean>>({
      name: false,
      email: false,
      teamName: false,
    });

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSubmitted, setIsSubmitted] = useState(false);

    const debounceTimersRef = useRef<Partial<Record<'name' | 'email' | 'teamName', number>>>({});
    const submitTimerRef = useRef<number | null>(null);
    const nameInputRef = useRef<HTMLInputElement>(null);
    const emailInputRef = useRef<HTMLInputElement>(null);
    const teamNameInputRef = useRef<HTMLInputElement>(null);
    const firstTeamSizeBtnRef = useRef<HTMLButtonElement>(null);
    const firstTrackBtnRef = useRef<HTMLButtonElement>(null);
    const rowControlBoxRefs = useRef<Record<FieldKey, HTMLDivElement | null>>({
      name: null,
      email: null,
      teamName: null,
      teamSize: null,
      track: null,
    });
    const prevStatesRef = useRef<Record<FieldKey, PumpkinState>>({
      name: 'idle',
      email: 'idle',
      teamName: 'idle',
      teamSize: 'idle',
      track: 'idle',
    });

    useEffect(() => {
      preloadPumpkinSprites();
      const timers = debounceTimersRef.current;
      return () => {
        Object.values(timers).forEach((id) => {
          if (id !== undefined) window.clearTimeout(id);
        });
        if (submitTimerRef.current !== null) {
          window.clearTimeout(submitTimerRef.current);
        }
      };
    }, []);

    const fieldStates: Record<FieldKey, PumpkinState> = useMemo(
      () => ({
        name: resolveTextFieldState(values.name, touched.name, typingActive.name, validateName),
        email: resolveTextFieldState(
          values.email,
          touched.email,
          typingActive.email,
          validateEmail
        ),
        teamName: resolveTextFieldState(
          values.teamName,
          touched.teamName,
          typingActive.teamName,
          validateTeamName
        ),
        teamSize: validateTeamSize(values.teamSize)
          ? 'happy'
          : touched.teamSize
            ? 'angry'
            : 'idle',
        track: validateTrack(values.track)
          ? 'happy'
          : touched.track
            ? 'angry'
            : 'idle',
      }),
      [values, touched, typingActive]
    );

    const orderedStates: PumpkinState[] = [
      fieldStates.name,
      fieldStates.email,
      fieldStates.teamName,
      fieldStates.teamSize,
      fieldStates.track,
    ];
    const validCount = orderedStates.filter((s) => s === 'happy').length;
    const allValid = validCount === 5;

    // Horizontal shake + red border flash whenever a field transitions into angry
    useEffect(() => {
      const keys: FieldKey[] = ['name', 'email', 'teamName', 'teamSize', 'track'];
      keys.forEach((key) => {
        const prev = prevStatesRef.current[key];
        const next = fieldStates[key];
        prevStatesRef.current[key] = next;

        if (next === 'angry' && prev !== 'angry' && !reducedMotion) {
          const el = rowControlBoxRefs.current[key];
          if (el) {
            gsap.fromTo(
              el,
              { x: 0 },
              {
                keyframes: [
                  { x: -7, duration: 0.06 },
                  { x: 7, duration: 0.06 },
                  { x: -5, duration: 0.05 },
                  { x: 4, duration: 0.05 },
                  { x: 0, duration: 0.06 },
                ],
                ease: 'power2.out',
                overwrite: 'auto',
              }
            );
          }
        }
      });
    }, [fieldStates, reducedMotion]);

    const handleTextChange = (key: 'name' | 'email' | 'teamName', nextVal: string) => {
      setValues((prev) => ({ ...prev, [key]: nextVal }));

      if (debounceTimersRef.current[key] !== undefined) {
        window.clearTimeout(debounceTimersRef.current[key]);
      }

      if (nextVal.trim().length > 0) {
        setTypingActive((prev) => ({ ...prev, [key]: true }));
        debounceTimersRef.current[key] = window.setTimeout(() => {
          setTypingActive((prev) => ({ ...prev, [key]: false }));
        }, TYPING_DEBOUNCE_MS);
      } else {
        setTypingActive((prev) => ({ ...prev, [key]: false }));
      }
    };

    const handleTextBlur = (key: 'name' | 'email' | 'teamName') => {
      if (debounceTimersRef.current[key] !== undefined) {
        window.clearTimeout(debounceTimersRef.current[key]);
      }
      setTypingActive((prev) => ({ ...prev, [key]: false }));
      setTouched((prev) => ({ ...prev, [key]: true }));
    };

    const handleGroupBlur = (
      e: React.FocusEvent<HTMLDivElement>,
      key: 'teamSize' | 'track'
    ) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
        setTouched((prev) => ({ ...prev, [key]: true }));
      }
    };

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (isSubmitting) return;

      // Mark all touched; if any invalid, shake all invalid fields & focus first invalid control
      setTouched({
        name: true,
        email: true,
        teamName: true,
        teamSize: true,
        track: true,
      });
      setTypingActive({ name: false, email: false, teamName: false });

      if (!allValid) {
        if (!validateName(values.name)) {
          nameInputRef.current?.focus();
        } else if (!validateEmail(values.email)) {
          emailInputRef.current?.focus();
        } else if (!validateTeamName(values.teamName)) {
          teamNameInputRef.current?.focus();
        } else if (!validateTeamSize(values.teamSize)) {
          firstTeamSizeBtnRef.current?.focus();
        } else if (!validateTrack(values.track)) {
          firstTrackBtnRef.current?.focus();
        }
        return;
      }

      setIsSubmitting(true);
      submitTimerRef.current = window.setTimeout(() => {
        setIsSubmitting(false);
        setIsSubmitted(true);
      }, SUBMIT_LOADING_MS);
    };

    const selectedTrackObj = EVENT.registration.tracks.find(
      (t) => t.id === values.track
    );

    return (
      <div ref={cardRef} className="reg-card">
        {/* Slowly rotating blood-crimson edge glow ring + texture + corner cobweb SVGs */}
        <div className="reg-card-glow-ring" aria-hidden="true" />
        <div className="reg-card-veins" aria-hidden="true" />
        <svg className="reg-cobweb reg-cobweb--tl" viewBox="0 0 80 80" aria-hidden="true">
          <path d="M0 0 L76 0 M0 0 L64 40 M0 0 L40 64 M0 0 L0 76 M22 0 Q18 18 0 22 M44 0 Q38 34 0 44 M66 0 Q54 50 0 66" fill="none" stroke="currentColor" strokeWidth="1" />
        </svg>
        <svg className="reg-cobweb reg-cobweb--tr" viewBox="0 0 80 80" aria-hidden="true">
          <path d="M80 0 L4 0 M80 0 L16 40 M80 0 L40 64 M80 0 L80 76 M58 0 Q62 18 80 22 M36 0 Q42 34 80 44 M14 0 Q26 50 80 66" fill="none" stroke="currentColor" strokeWidth="1" />
        </svg>
        <svg className="reg-cobweb reg-cobweb--bl" viewBox="0 0 80 80" aria-hidden="true">
          <path d="M0 80 L76 80 M0 80 L64 40 M0 80 L40 16 M0 80 L0 4 M22 80 Q18 62 0 58 M44 80 Q38 46 0 36 M66 80 Q54 30 0 14" fill="none" stroke="currentColor" strokeWidth="1" />
        </svg>
        <svg className="reg-cobweb reg-cobweb--br" viewBox="0 0 80 80" aria-hidden="true">
          <path d="M80 80 L4 80 M80 80 L16 40 M80 80 L40 16 M80 80 L80 4 M58 80 Q62 62 80 58 M36 80 Q42 46 80 36 M14 80 Q26 30 80 14" fill="none" stroke="currentColor" strokeWidth="1" />
        </svg>

        <div className="reg-card-inner">
          {/* 5-segment progress strip */}
          <div
            className="reg-progress"
            role="progressbar"
            aria-label={EVENT.registration.progressLabel}
            aria-valuemin={0}
            aria-valuemax={5}
            aria-valuenow={validCount}
          >
            {orderedStates.map((st, idx) => (
              <span
                key={idx}
                className={`reg-progress-seg${st === 'happy' ? ' is-lit' : ''}`}
              />
            ))}
          </div>

          {!isSubmitted ? (
            <>
              <div ref={headingBlockRef} className="reg-card-header">
                <p className="reg-eyebrow">{EVENT.registration.eyebrow}</p>
                <h2 id="reg-heading" className="reg-heading">
                  {EVENT.registration.title}
                </h2>
                <p className="reg-subtitle">{EVENT.registration.subtitle}</p>
              </div>

              <form className="reg-form" onSubmit={handleSubmit} noValidate>
                {/* 1. Name */}
                <div
                  ref={(el) => {
                    fieldRowRefs.current[0] = el;
                  }}
                  className={`reg-row reg-row--${fieldStates.name}`}
                >
                  <div
                    ref={(el) => {
                      rowControlBoxRefs.current.name = el;
                    }}
                    className="reg-field-col"
                  >
                    <label htmlFor="reg-name" className="reg-label">
                      {EVENT.registration.fields.name.label}
                    </label>
                    <input
                      ref={nameInputRef}
                      id="reg-name"
                      name="name"
                      type="text"
                      autoComplete={EVENT.registration.fields.name.autoComplete}
                      placeholder={EVENT.registration.fields.name.placeholder}
                      value={values.name}
                      aria-invalid={fieldStates.name === 'angry'}
                      aria-describedby="reg-name-help"
                      className="reg-input"
                      onChange={(e) => handleTextChange('name', e.target.value)}
                      onBlur={() => handleTextBlur('name')}
                    />
                    <p id="reg-name-help" className="reg-helper" aria-live="polite">
                      {getHelperCopy('name', fieldStates.name, values.name)}
                    </p>
                  </div>
                  <PumpkinMascot
                    state={fieldStates.name}
                    reducedMotion={reducedMotion}
                    label={EVENT.registration.fields.name.label}
                  />
                </div>

                {/* 2. Email Address */}
                <div
                  ref={(el) => {
                    fieldRowRefs.current[1] = el;
                  }}
                  className={`reg-row reg-row--${fieldStates.email}`}
                >
                  <div
                    ref={(el) => {
                      rowControlBoxRefs.current.email = el;
                    }}
                    className="reg-field-col"
                  >
                    <label htmlFor="reg-email" className="reg-label">
                      {EVENT.registration.fields.email.label}
                    </label>
                    <input
                      ref={emailInputRef}
                      id="reg-email"
                      name="email"
                      type="email"
                      autoComplete={EVENT.registration.fields.email.autoComplete}
                      placeholder={EVENT.registration.fields.email.placeholder}
                      value={values.email}
                      aria-invalid={fieldStates.email === 'angry'}
                      aria-describedby="reg-email-help"
                      className="reg-input"
                      onChange={(e) => handleTextChange('email', e.target.value)}
                      onBlur={() => handleTextBlur('email')}
                    />
                    <p id="reg-email-help" className="reg-helper" aria-live="polite">
                      {getHelperCopy('email', fieldStates.email, values.email)}
                    </p>
                  </div>
                  <PumpkinMascot
                    state={fieldStates.email}
                    reducedMotion={reducedMotion}
                    label={EVENT.registration.fields.email.label}
                  />
                </div>

                {/* 3. Team Name */}
                <div
                  ref={(el) => {
                    fieldRowRefs.current[2] = el;
                  }}
                  className={`reg-row reg-row--${fieldStates.teamName}`}
                >
                  <div
                    ref={(el) => {
                      rowControlBoxRefs.current.teamName = el;
                    }}
                    className="reg-field-col"
                  >
                    <label htmlFor="reg-team-name" className="reg-label">
                      {EVENT.registration.fields.teamName.label}
                    </label>
                    <input
                      ref={teamNameInputRef}
                      id="reg-team-name"
                      name="teamName"
                      type="text"
                      autoComplete={EVENT.registration.fields.teamName.autoComplete}
                      placeholder={EVENT.registration.fields.teamName.placeholder}
                      value={values.teamName}
                      aria-invalid={fieldStates.teamName === 'angry'}
                      aria-describedby="reg-team-name-help"
                      className="reg-input"
                      onChange={(e) => handleTextChange('teamName', e.target.value)}
                      onBlur={() => handleTextBlur('teamName')}
                    />
                    <p id="reg-team-name-help" className="reg-helper" aria-live="polite">
                      {getHelperCopy('teamName', fieldStates.teamName, values.teamName)}
                    </p>
                  </div>
                  <PumpkinMascot
                    state={fieldStates.teamName}
                    reducedMotion={reducedMotion}
                    label={EVENT.registration.fields.teamName.label}
                  />
                </div>

                {/* 4. Team Size (segmented 1 / 2 / 3) */}
                <div
                  ref={(el) => {
                    fieldRowRefs.current[3] = el;
                  }}
                  className={`reg-row reg-row--${fieldStates.teamSize}`}
                >
                  <div
                    ref={(el) => {
                      rowControlBoxRefs.current.teamSize = el;
                    }}
                    className="reg-field-col"
                    role="group"
                    aria-labelledby="reg-team-size-label"
                    aria-describedby="reg-team-size-help"
                    onBlur={(e) => handleGroupBlur(e, 'teamSize')}
                  >
                    <span id="reg-team-size-label" className="reg-label">
                      {EVENT.registration.fields.teamSize.label}
                    </span>
                    <div className="reg-segmented">
                      {EVENT.registration.teamSizes.map((num, idx) => {
                        const selected = values.teamSize === num;
                        return (
                          <button
                            key={num}
                            ref={idx === 0 ? firstTeamSizeBtnRef : undefined}
                            type="button"
                            className={`reg-seg-btn${selected ? ' is-selected' : ''}`}
                            aria-pressed={selected}
                            onClick={() => {
                              setValues((prev) => ({ ...prev, teamSize: num }));
                              setTouched((prev) => ({ ...prev, teamSize: true }));
                            }}
                          >
                            {num}
                          </button>
                        );
                      })}
                    </div>
                    <p id="reg-team-size-help" className="reg-helper" aria-live="polite">
                      {getHelperCopy('teamSize', fieldStates.teamSize, values.teamSize)}
                    </p>
                  </div>
                  <PumpkinMascot
                    state={fieldStates.teamSize}
                    reducedMotion={reducedMotion}
                    label={EVENT.registration.fields.teamSize.label}
                  />
                </div>

                {/* 5. Preferred Haunted Track (4 selectable chips) */}
                <div
                  ref={(el) => {
                    fieldRowRefs.current[4] = el;
                  }}
                  className={`reg-row reg-row--${fieldStates.track}`}
                >
                  <div
                    ref={(el) => {
                      rowControlBoxRefs.current.track = el;
                    }}
                    className="reg-field-col"
                    role="group"
                    aria-labelledby="reg-track-label"
                    aria-describedby="reg-track-help"
                    onBlur={(e) => handleGroupBlur(e, 'track')}
                  >
                    <span id="reg-track-label" className="reg-label">
                      {EVENT.registration.fields.track.label}
                    </span>
                    <div className="reg-track-chips">
                      {EVENT.registration.tracks.map((tr, idx) => {
                        const selected = values.track === tr.id;
                        return (
                          <button
                            key={tr.id}
                            ref={idx === 0 ? firstTrackBtnRef : undefined}
                            type="button"
                            className={`reg-track-chip${selected ? ' is-selected' : ''}`}
                            aria-pressed={selected}
                            onClick={() => {
                              setValues((prev) => ({ ...prev, track: tr.id }));
                              setTouched((prev) => ({ ...prev, track: true }));
                            }}
                          >
                            {tr.name}
                          </button>
                        );
                      })}
                    </div>
                    <p id="reg-track-help" className="reg-helper" aria-live="polite">
                      {getHelperCopy('track', fieldStates.track, values.track)}
                    </p>
                  </div>
                  <PumpkinMascot
                    state={fieldStates.track}
                    reducedMotion={reducedMotion}
                    label={EVENT.registration.fields.track.label}
                  />
                </div>

                {/* Submit CTA */}
                <div
                  ref={(el) => {
                    fieldRowRefs.current[5] = el;
                  }}
                  className="reg-submit-row"
                >
                  <Button
                    type="submit"
                    size="lg"
                    className={!allValid && !isSubmitting ? 'reg-submit--inactive' : ''}
                    aria-busy={isSubmitting}
                  >
                    {isSubmitting
                      ? EVENT.registration.submittingLabel
                      : EVENT.registration.submitLabel}
                  </Button>
                </div>
              </form>
            </>
          ) : (
            <div className="reg-success" role="status" aria-live="polite">
              <div className="reg-success-pumpkins" aria-hidden="true">
                {Array.from({ length: 5 }, (_, idx) => (
                  <img
                    key={idx}
                    src={PUMPKIN_SPRITE_URLS.happy}
                    alt=""
                    className="reg-success-pumpkin"
                    loading="lazy"
                    decoding="async"
                  />
                ))}
              </div>

              <h2 className="reg-heading reg-success-heading">
                {`${EVENT.registration.success.titlePrefix} ${values.name.trim()}!`}
              </h2>

              <dl className="reg-summary">
                <div className="reg-summary-item">
                  <dt>Email</dt>
                  <dd>{values.email.trim()}</dd>
                </div>
                <div className="reg-summary-item">
                  <dt>Team</dt>
                  <dd>{values.teamName.trim()}</dd>
                </div>
                <div className="reg-summary-item">
                  <dt>Team Size</dt>
                  <dd>{values.teamSize}</dd>
                </div>
                <div className="reg-summary-item">
                  <dt>Haunted Track</dt>
                  <dd>{selectedTrackObj?.name ?? values.track}</dd>
                </div>
              </dl>

              <div className="reg-success-actions">
                <Button
                  href={EVENT.registration.devpostUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  size="md"
                >
                  {EVENT.registration.success.devpostLabel}
                </Button>

                <p className="reg-success-note">
                  {EVENT.registration.success.devpostNote}
                </p>

                <button
                  type="button"
                  className="reg-edit-link"
                  onClick={() => setIsSubmitted(false)}
                >
                  {EVENT.registration.success.editLabel}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }
);
