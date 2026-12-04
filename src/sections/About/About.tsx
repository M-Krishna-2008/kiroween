import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '../../components/Button';
import { withBase } from '../../config/paths';
import { EVENT } from '../../content/event';
import { KeyedVideo } from './KeyedVideo';
import { useAboutTimeline, type AboutTimelineRefs } from './useAboutTimeline';
import './About.css';

interface EmberDot {
  readonly id: number;
  readonly x: string;
  readonly y: string;
  readonly size: string;
  readonly dur: string;
  readonly delay: string;
  readonly driftX: string;
  readonly alpha: string;
}

const EMBERS: readonly EmberDot[] = Array.from({ length: 18 }, (_, i) => {
  const x = 14 + ((i * 37) % 74);
  const y = 26 + ((i * 29) % 62);
  const size = 2 + (i % 3);
  const dur = 5.5 + (i % 5) * 1.15;
  const delay = -((i * 1.3) % 7);
  const driftX = (i % 2 === 0 ? 1 : -1) * (8 + (i % 4) * 5);
  const alpha = (0.24 + (i % 4) * 0.08).toFixed(2);
  return {
    id: i,
    x: `${x}%`,
    y: `${y}%`,
    size: `${size}px`,
    dur: `${dur.toFixed(2)}s`,
    delay: `${delay.toFixed(2)}s`,
    driftX: `${driftX}px`,
    alpha,
  };
});

export function About() {
  const sectionRef = useRef<HTMLElement>(null);
  const handParallaxRef = useRef<HTMLDivElement>(null);
  const handEntranceRef = useRef<HTMLDivElement>(null);
  const handIdleRef = useRef<HTMLDivElement>(null);
  const eyebrowRef = useRef<HTMLParagraphElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const leadRef = useRef<HTMLParagraphElement>(null);
  const trickCardRef = useRef<HTMLElement>(null);
  const treatCardRef = useRef<HTMLElement>(null);
  const statsRowRef = useRef<HTMLDListElement>(null);
  const statValueRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const chipsRef = useRef<HTMLUListElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);

  const [prefs, setPrefs] = useState(() => ({
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    finePointer: window.matchMedia('(pointer: fine)').matches,
  }));

  useEffect(() => {
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pointerMq = window.matchMedia('(pointer: fine)');
    const sync = () => {
      setPrefs({
        reducedMotion: motionMq.matches,
        finePointer: pointerMq.matches,
      });
    };
    motionMq.addEventListener('change', sync);
    pointerMq.addEventListener('change', sync);
    return () => {
      motionMq.removeEventListener('change', sync);
      pointerMq.removeEventListener('change', sync);
    };
  }, []);

  const refs = useMemo<AboutTimelineRefs>(
    () => ({
      sectionRef,
      handParallaxRef,
      handEntranceRef,
      handIdleRef,
      eyebrowRef,
      headingRef,
      leadRef,
      trickCardRef,
      treatCardRef,
      statsRowRef,
      statValueRefs,
      chipsRef,
      ctaRef,
    }),
    []
  );

  useAboutTimeline({
    refs,
    reducedMotion: prefs.reducedMotion,
    finePointer: prefs.finePointer,
  });

  return (
    <section
      id="about"
      ref={sectionRef}
      className="about"
      aria-labelledby="about-heading"
    >
      {/* Background: sky-moon color-graded into palette + top/bottom fades to --void */}
      <div className="about-bg" aria-hidden="true">
        <img
          src={withBase('/img/sky-moon.webp')}
          alt=""
          className="about-bg-img"
          loading="lazy"
          decoding="async"
        />
        <div className="about-color-grade" />
        <div className="about-vignette" />
      </div>

      <div className="about-container">
        {/* Left Column (~55%) */}
        <div className="about-content">
          <p ref={eyebrowRef} className="about-eyebrow">
            {EVENT.about.eyebrow}
          </p>

          <h2 id="about-heading" ref={headingRef} className="about-heading">
            {EVENT.about.title}
          </h2>

          <p ref={leadRef} className="about-lead">
            {EVENT.about.lead}
          </p>

          <div className="about-cards">
            <article ref={trickCardRef} className="about-mini-card">
              <div className="about-mini-card-head">
                <svg
                  className="about-mini-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 3a7 7 0 0 0-7 7c0 2.5 1.3 4.6 3 5.8V19a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-3.2c1.7-1.2 3-3.3 3-5.8a7 7 0 0 0-7-7Z" />
                  <circle cx="9.25" cy="10.5" r="1.25" fill="currentColor" stroke="none" />
                  <circle cx="14.75" cy="10.5" r="1.25" fill="currentColor" stroke="none" />
                  <path d="M10 20v-2.5M14 20v-2.5M12 14.5l-.8 1.5h1.6L12 14.5Z" />
                </svg>
                <h3 className="about-mini-title">
                  {EVENT.about.cards.trick.title}
                </h3>
              </div>
              <p className="about-mini-body">
                {EVENT.about.cards.trick.body}
              </p>
            </article>

            <article ref={treatCardRef} className="about-mini-card">
              <div className="about-mini-card-head">
                <svg
                  className="about-mini-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="7.5" y="7.5" width="9" height="9" rx="4" transform="rotate(-45 12 12)" />
                  <path d="M6.2 6.2 3 4l1.2 3.8-2 1.2 3.8 1" />
                  <path d="M17.8 17.8 21 20l-1.2-3.8 2-1.2-3.8-1" />
                  <path d="M9.5 14.5 14.5 9.5" />
                </svg>
                <h3 className="about-mini-title">
                  {EVENT.about.cards.treat.title}
                </h3>
              </div>
              <p className="about-mini-body">
                {EVENT.about.cards.treat.body}
              </p>
            </article>
          </div>

          <dl ref={statsRowRef} className="about-stats">
            {EVENT.about.stats.map((stat, idx) => (
              <div key={stat.label} className="about-stat">
                <dd className="about-stat-dd">
                  <span
                    ref={(el) => {
                      statValueRefs.current[idx] = el;
                    }}
                    className="about-stat-value"
                  >
                    {`${stat.prefix}${stat.to}${stat.suffix}`}
                  </span>
                </dd>
                <dt className="about-stat-label">{stat.label}</dt>
              </div>
            ))}
          </dl>

          <div className="about-actions">
            <ul
              ref={chipsRef}
              className="about-chips"
              aria-label="Participation details"
            >
              {EVENT.about.chips.map((chip) => (
                <li key={chip} className="about-chip">
                  {chip}
                </li>
              ))}
            </ul>

            <div ref={ctaRef}>
              <Button href={EVENT.about.cta.href} size="md">
                {EVENT.about.cta.label}
              </Button>
            </div>
          </div>
        </div>

        {/* Right Column (~45%): Keyed Hand Holding Trick or Treat Card */}
        <div className="about-hand-col">
          <div className="about-hand-glow" aria-hidden="true" />
          <div className="about-hand-ring" aria-hidden="true" />
          <div className="about-hand-ground-shadow" aria-hidden="true" />

          <div className="about-embers" aria-hidden="true">
            {EMBERS.map((ember) => (
              <span
                key={ember.id}
                className="about-ember"
                style={
                  {
                    '--ember-x': ember.x,
                    '--ember-y': ember.y,
                    '--ember-size': ember.size,
                    '--ember-dur': ember.dur,
                    '--ember-delay': ember.delay,
                    '--ember-drift-x': ember.driftX,
                    '--ember-alpha': ember.alpha,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>

          <div ref={handParallaxRef} className="about-hand-parallax">
            <div ref={handEntranceRef} className="about-hand-entrance">
              <div ref={handIdleRef} className="about-hand-idle">
                <KeyedVideo
                  sectionRef={sectionRef}
                  reducedMotion={prefs.reducedMotion}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
