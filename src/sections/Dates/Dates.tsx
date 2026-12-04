import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { withBase } from '../../config/paths';
import { EVENT } from '../../content/event';
import { BatSwarm, type BatSwarmState } from './BatSwarm';
import { computeMarkerFraction, Timeline, type TimelineRefs } from './Timeline';
import { useDatesTimeline, type DatesTimelineRefs } from './useDatesTimeline';
import './Dates.css';

const COUNTDOWN_TICK_MS = 1000;
const MARKER_UPDATE_MS = 60_000;
const NEAR_PASS_FLICKER_MS = 500;

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function formatCountdownText(nowMs: number): {
  prefix: string;
  clock: string | null;
  urgent: boolean;
} {
  const deadlineItem = EVENT.dates.find((d) => d.id === 'deadline');
  const judgingItem = EVENT.dates.find((d) => d.id === 'judging');
  const winnersItem = EVENT.dates.find((d) => d.id === 'winners');

  const deadlineMs = deadlineItem ? Date.parse(deadlineItem.iso) : 0;
  const judgingMs = judgingItem ? Date.parse(judgingItem.iso) : 0;
  const winnersMs = winnersItem ? Date.parse(winnersItem.iso) : 0;

  if (winnersMs && nowMs >= winnersMs) {
    return { prefix: 'Winners announced', clock: null, urgent: false };
  }

  if (deadlineMs && judgingMs && nowMs > deadlineMs && nowMs < judgingMs) {
    return {
      prefix: 'Submissions closed. Judging begins Dec 16',
      clock: null,
      urgent: false,
    };
  }

  // Next upcoming milestone from nowMs
  const nextMilestone = EVENT.dates.find((item) => Date.parse(item.iso) > nowMs);
  if (!nextMilestone) {
    return { prefix: 'Winners announced', clock: null, urgent: false };
  }

  const remainingMs = Math.max(0, Date.parse(nextMilestone.iso) - nowMs);
  const totalSec = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  const clock =
    days > 0
      ? `${days}d ${pad2(hours)}:${pad2(mins)}:${pad2(secs)}`
      : `${pad2(hours)}:${pad2(mins)}:${pad2(secs)}`;

  return {
    prefix: `${nextMilestone.title} in `,
    clock,
    urgent: nextMilestone.id === 'deadline' && days === 0,
  };
}

export function Dates() {
  const sectionRef = useRef<HTMLElement>(null);
  const headerBlockRef = useRef<HTMLDivElement>(null);
  const countdownRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const lineBaseRef = useRef<HTMLDivElement>(null);
  const lineProgressRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef<(HTMLDivElement | null)[]>([]);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const flickerTimerRef = useRef<number | null>(null);

  const swarmStateRef = useRef<BatSwarmState>({
    targetS: 0,
    inTransitionBand: false,
    ambientActive: false,
  });

  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const [spritesFailed, setSpritesFailed] = useState(false);
  const [glowFlicker, setGlowFlicker] = useState(false);
  const [datesInView, setDatesInView] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [markerNowMs, setMarkerNowMs] = useState(() => Date.now());

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => setDatesInView(entries.some((e) => e.isIntersecting)),
      { threshold: 0.01 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Tick live countdown every 1s ONLY while Dates section is visible
  useEffect(() => {
    if (!datesInView) return;
    const initId = window.setTimeout(() => setNowMs(Date.now()), 0);
    const id = window.setInterval(() => {
      if (!document.hidden) setNowMs(Date.now());
    }, COUNTDOWN_TICK_MS);
    return () => {
      window.clearTimeout(initId);
      window.clearInterval(id);
    };
  }, [datesInView]);

  // Update "you are here" timestamp marker every 60s while section is visible
  useEffect(() => {
    if (!datesInView) return;
    const initId = window.setTimeout(() => setMarkerNowMs(Date.now()), 0);
    const id = window.setInterval(() => {
      if (!document.hidden) setMarkerNowMs(Date.now());
    }, MARKER_UPDATE_MS);
    return () => {
      window.clearTimeout(initId);
      window.clearInterval(id);
    };
  }, [datesInView]);

  const handleNearPassFlicker = useCallback(() => {
    setGlowFlicker(true);
    if (flickerTimerRef.current !== null) {
      window.clearTimeout(flickerTimerRef.current);
    }
    flickerTimerRef.current = window.setTimeout(() => {
      setGlowFlicker(false);
      flickerTimerRef.current = null;
    }, NEAR_PASS_FLICKER_MS);
  }, []);

  useEffect(() => {
    return () => {
      if (flickerTimerRef.current !== null) {
        window.clearTimeout(flickerTimerRef.current);
      }
    };
  }, []);

  const handleSpritesFailed = useCallback(() => {
    setSpritesFailed(true);
  }, []);

  const timelineRefs = useMemo<TimelineRefs>(
    () => ({
      viewportRef,
      trackRef,
      lineBaseRef,
      lineProgressRef,
      nodeRefs,
      cardRefs,
    }),
    []
  );

  const datesRefs = useMemo<DatesTimelineRefs>(
    () => ({
      sectionRef,
      headerBlockRef,
      countdownRef,
      timelineRefs,
    }),
    [timelineRefs]
  );

  useDatesTimeline({
    refs: datesRefs,
    swarmStateRef,
    reducedMotion,
    spritesFailed,
  });

  const countdown = formatCountdownText(nowMs);
  const markerFraction = computeMarkerFraction(markerNowMs);

  return (
    <>
      <BatSwarm
        swarmStateRef={swarmStateRef}
        reducedMotion={reducedMotion}
        onNearPass={handleNearPassFlicker}
        onSpritesFailed={handleSpritesFailed}
      />

      <section
        id="dates"
        ref={sectionRef}
        className={`dates${glowFlicker ? ' dates--glow-flicker' : ''}`}
        aria-labelledby="dates-heading"
      >
        {/* Background: sky-forest graded into oxblood/wine palette + fog + void fades */}
        <div className="dates-bg" aria-hidden="true">
          <img
            src={withBase('/img/sky-forest.webp')}
            alt=""
            className="dates-bg-img"
            loading="lazy"
            decoding="async"
            onLoad={() => ScrollTrigger.refresh()}
          />
          <div className="dates-color-grade" />
          <div className="dates-vignette" />
          <div className="dates-fog dates-fog--slow" />
          <div className="dates-fog dates-fog--alt" />
        </div>

        <div className="dates-inner">
          <header className="dates-header">
            <div ref={headerBlockRef} className="dates-heading-block">
              <p className="dates-eyebrow">{EVENT.datesSection.eyebrow}</p>
              <h2 id="dates-heading" className="dates-heading">
                {EVENT.datesSection.title}
              </h2>
            </div>

            <div
              ref={countdownRef}
              className={`dates-countdown${
                countdown.urgent ? ' dates-countdown--urgent' : ''
              }`}
              role="status"
              aria-live="polite"
            >
              <span className="dates-countdown-dot" aria-hidden="true" />
              <span className="dates-countdown-text">
                {countdown.prefix}
                {countdown.clock !== null && (
                  <span className="dates-countdown-clock">{countdown.clock}</span>
                )}
              </span>
            </div>
          </header>

          <Timeline
            nowMs={nowMs}
            refs={timelineRefs}
            markerFraction={markerFraction}
          />
        </div>
      </section>
    </>
  );
}
