import { forwardRef, useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import { EVENT, type DateMilestone } from '../../content/event';

export interface TimelineRefs {
  viewportRef: React.RefObject<HTMLDivElement>;
  trackRef: React.RefObject<HTMLDivElement>;
  lineBaseRef: React.RefObject<HTMLDivElement>;
  lineProgressRef: React.RefObject<HTMLDivElement>;
  nodeRefs: React.MutableRefObject<(HTMLDivElement | null)[]>;
  cardRefs: React.MutableRefObject<(HTMLElement | null)[]>;
}

interface TimelineProps {
  nowMs: number;
  refs: TimelineRefs;
  markerFraction: number;
}

type MilestoneStatus = 'Completed' | 'Live now' | 'Upcoming';

function getMilestoneStatus(item: DateMilestone, nowMs: number): MilestoneStatus {
  const startMs = Date.parse(item.iso);
  if (item.endIso) {
    const endMs = Date.parse(item.endIso);
    if (nowMs >= endMs) return 'Completed';
    if (nowMs >= startMs && nowMs < endMs) return 'Live now';
    return 'Upcoming';
  }
  return nowMs >= startMs ? 'Completed' : 'Upcoming';
}

function formatVisitorLocalTime(item: DateMilestone): string {
  try {
    const startDate = new Date(item.iso);
    const tzPart =
      new Intl.DateTimeFormat('en-US', { timeZoneName: 'short' })
        .formatToParts(startDate)
        .find((p) => p.type === 'timeZoneName')?.value ?? '';

    const timeFmt = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });

    if (!item.endIso) {
      return `${timeFmt.format(startDate)}${tzPart ? ` ${tzPart}` : ''}`;
    }

    const endDate = new Date(item.endIso);
    const dayFmt = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
    });
    const endDayYearFmt = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const hourOnlyFmt = new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    return `${dayFmt.format(startDate)} – ${endDayYearFmt.format(endDate)}, ${hourOnlyFmt.format(startDate)}${tzPart ? ` ${tzPart}` : ''}`;
  } catch {
    return item.pt;
  }
}

export function computeMarkerFraction(nowMs: number): number {
  const milestones = EVENT.dates;
  if (milestones.length <= 1) return 0;

  const anchorTimes = milestones.map((m) => Date.parse(m.iso));
  if (nowMs <= anchorTimes[0]) return 0;

  const lastIdx = milestones.length - 1;
  if (nowMs >= anchorTimes[lastIdx]) return 1;

  for (let i = 0; i < lastIdx; i++) {
    const t0 = anchorTimes[i];
    const t1 = anchorTimes[i + 1];
    if (nowMs >= t0 && nowMs <= t1) {
      const span = Math.max(1, t1 - t0);
      const localFrac = (nowMs - t0) / span;
      return (i + localFrac) / lastIdx;
    }
  }
  return 0;
}

export const Timeline = forwardRef<HTMLDivElement, TimelineProps>(
  function Timeline({ nowMs, refs, markerFraction }, _forwardedRef) {
    const [markerPercent, setMarkerPercent] = useState(markerFraction * 100);

    useEffect(() => {
      setMarkerPercent(markerFraction * 100);
    }, [markerFraction]);

    const judgingItem = EVENT.dates.find((d) => d.id === 'judging');
    const judgingRangePct = (() => {
      if (!judgingItem?.endIso) return 0;
      const startMs = Date.parse(judgingItem.iso);
      const endMs = Date.parse(judgingItem.endIso);
      if (nowMs <= startMs) return 0;
      if (nowMs >= endMs) return 100;
      return ((nowMs - startMs) / Math.max(1, endMs - startMs)) * 100;
    })();

    return (
      <div
        ref={refs.viewportRef}
        className="dates-timeline-viewport"
        aria-label="Hackathon timeline"
      >
        <div
          ref={refs.trackRef}
          className="dates-track"
          style={
            {
              '--marker-pct': `${markerPercent.toFixed(2)}%`,
            } as React.CSSProperties
          }
        >
          {/* Base track rail & scroll-progress fill */}
          <div className="dates-rail" aria-hidden="true">
            <div ref={refs.lineBaseRef} className="dates-rail-base" />
            <div ref={refs.lineProgressRef} className="dates-rail-progress" />
            <div
              className="dates-you-are-here"
              title="Current time on schedule"
            >
              <span className="dates-lantern-core" />
              <span className="dates-lantern-label">You are here</span>
            </div>
          </div>

          {/* 6 Milestones */}
          <ol className="dates-list">
            {EVENT.dates.map((item, idx) => {
              const status = getMilestoneStatus(item, nowMs);
              const isPast = status === 'Completed';
              const isLive = status === 'Live now';
              const positionClass = idx % 2 === 0 ? 'is-above' : 'is-below';
              const localTimeStr = formatVisitorLocalTime(item);

              return (
                <li
                  key={item.id}
                  className={`dates-item ${positionClass}${
                    item.highlight ? ' is-highlight' : ''
                  }${isPast ? ' is-past' : isLive ? ' is-live' : ' is-future'}`}
                >
                  <div
                    ref={(el) => {
                      refs.nodeRefs.current[idx] = el;
                    }}
                    className={`dates-node${isPast ? ' is-lit' : ''}${
                      isLive ? ' is-live' : ''
                    }`}
                    aria-hidden="true"
                  >
                    <span className="dates-node-ring" />
                    <span className="dates-node-core" />
                  </div>

                  <span className="dates-stem" aria-hidden="true" />

                  <article
                    ref={(el) => {
                      refs.cardRefs.current[idx] = el;
                    }}
                    className={`dates-card${
                      item.highlight ? ' dates-card--highlight' : ''
                    }${isPast ? ' is-past' : ''}`}
                  >
                    {item.highlight && (
                      <span className="dates-ribbon">
                        {EVENT.datesSection.finalDeadlineRibbon}
                      </span>
                    )}

                    <div className="dates-card-meta">
                      <span
                        className={`dates-status-chip dates-status-chip--${
                          status === 'Live now'
                            ? 'live'
                            : status === 'Completed'
                              ? 'done'
                              : 'upcoming'
                        }`}
                      >
                        {status}
                      </span>
                      <time className="dates-official-time" dateTime={item.iso}>
                        {item.pt}
                      </time>
                    </div>

                    <h3 className="dates-card-title">{item.title}</h3>
                    <p className="dates-card-text">{item.text}</p>

                    {item.endIso && (
                      <div
                        className="dates-judging-range"
                        aria-label="Judging span from Dec 16, 2026 to Jan 29, 2027"
                      >
                        <div className="dates-judging-dates">
                          <span>Dec 16, 2026</span>
                          <span>Jan 29, 2027</span>
                        </div>
                        <div className="dates-judging-bar">
                          <span
                            className="dates-judging-fill"
                            style={{ width: `${judgingRangePct.toFixed(1)}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <p className="dates-local-time">
                      <span className="dates-local-prefix">Your time: </span>
                      {localTimeStr}
                    </p>

                    {item.highlight && (
                      <div className="dates-card-cta">
                        <Button
                          href={EVENT.links.hackathon}
                          target="_blank"
                          rel="noopener"
                          size="md"
                        >
                          {EVENT.datesSection.openDevpostLabel}
                        </Button>
                      </div>
                    )}
                  </article>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    );
  }
);
