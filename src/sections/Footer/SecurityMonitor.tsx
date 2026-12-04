import { useCallback, useEffect, useRef, useState } from 'react';
import { EVENT, FEED_POSTER, FEED_SRC } from '../../content/event';

type CameraId = 'cam01' | 'cam02' | 'cam04';

const STATIC_BURST_MS = 250;
const GLITCH_BURST_MS = 600;
const DEFAULT_NOISE_FPS = 15;
const NOISE_GRID_W = 120;
const NOISE_GRID_H = 190;

interface SecurityMonitorProps {
  inView: boolean;
  reducedMotion: boolean;
  glitchIntensity: number;
  scanlineOpacity: number;
  noiseFps: number;
  shellRef?: React.RefObject<HTMLDivElement>;
  screenStageRef?: React.RefObject<HTMLDivElement>;
  crtLineRef?: React.RefObject<HTMLDivElement>;
  statusRef?: React.RefObject<HTMLSpanElement>;
  onMounted?: () => void;
}

function formatClockHHMMSS(date: Date): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  const s = String(date.getSeconds()).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

function SpeakerIcon({ muted }: { muted: boolean }) {
  if (muted) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
        <line x1="22" y1="9" x2="16" y2="15" />
        <line x1="16" y1="9" x2="22" y2="15" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    </svg>
  );
}

function SignalIcon() {
  return (
    <svg className="monitor-header-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9" />
      <path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5" />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
      <path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5" />
      <path d="M19.1 4.9C23 8.8 23 15.1 19.1 19" />
    </svg>
  );
}

function BoltIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  );
}

export function SecurityMonitor({
  inView,
  reducedMotion,
  glitchIntensity,
  scanlineOpacity,
  noiseFps = DEFAULT_NOISE_FPS,
  shellRef,
  screenStageRef,
  crtLineRef,
  statusRef,
  onMounted,
}: SecurityMonitorProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const grainCanvasRef = useRef<HTMLCanvasElement>(null);
  const staticTimerRef = useRef<number | null>(null);
  const glitchTimerRef = useRef<number | null>(null);

  const [activeCam, setActiveCam] = useState<CameraId>('cam04');
  const [muted, setMuted] = useState(true);
  const [videoFailed, setVideoFailed] = useState(false);
  const [staticBurstActive, setStaticBurstActive] = useState(false);
  const [glitchActive, setGlitchActive] = useState(false);
  const [clockText, setClockText] = useState(() => formatClockHHMMSS(new Date()));

  const hasFeedVideo = Boolean(FEED_SRC);
  const isFeedLive = hasFeedVideo && activeCam === 'cam04' && !videoFailed;
  const showFallbackPoster = !hasFeedVideo && activeCam === 'cam04';
  const effectiveMuted = muted || !inView || !isFeedLive;

  useEffect(() => {
    onMounted?.();
  }, [onMounted]);

  // Live HH:MM:SS clock ticking once per second ONLY while Footer is visible
  useEffect(() => {
    if (!inView) return;
    const initId = window.setTimeout(() => setClockText(formatClockHHMMSS(new Date())), 0);
    const id = window.setInterval(() => {
      if (!document.hidden) setClockText(formatClockHHMMSS(new Date()));
    }, 1000);
    return () => {
      window.clearTimeout(initId);
      window.clearInterval(id);
    };
  }, [inView]);

  // Play / pause & auto-mute CAM 04 <video> strictly when in view, tab active & live
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;

    const syncVideoPlayback = () => {
      const shouldPlay = inView && isFeedLive && !document.hidden;
      if (shouldPlay) {
        vid.volume = 0.6;
        vid.muted = effectiveMuted;
        vid.play().catch(() => {});
      } else {
        vid.pause();
        vid.muted = true;
      }
    };

    syncVideoPlayback();
    document.addEventListener('visibilitychange', syncVideoPlayback);
    return () => {
      document.removeEventListener('visibilitychange', syncVideoPlayback);
      vid.pause();
    };
  }, [inView, isFeedLive, effectiveMuted]);

  // Procedural 15fps film grain / full static canvas (CAM 01 & CAM 02 + burst/grain)
  useEffect(() => {
    const canvas = grainCanvasRef.current;
    if (!canvas) return;
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d', { alpha: true });
    } catch {
      ctx = null;
    }
    if (!ctx) return;

    canvas.width = NOISE_GRID_W;
    canvas.height = NOISE_GRID_H;
    const imgData = ctx.createImageData(NOISE_GRID_W, NOISE_GRID_H);
    const buf32 = new Uint32Array(imgData.data.buffer);

    let disposed = false;
    let rafId = 0;
    let lastDrawMs = 0;
    let scanBandY = 0;

    const drawStaticFrame = (nowMs: number) => {
      if (disposed || !ctx) {
        rafId = 0;
        return;
      }
      if (!inView || document.hidden) {
        rafId = 0;
        return;
      }

      const fps = Math.max(4, Math.min(30, noiseFps));
      const intervalMs = 1000 / fps;
      if (nowMs - lastDrawMs >= intervalMs) {
        lastDrawMs = nowMs;

        const isOfflineCam = activeCam !== 'cam04' || videoFailed;
        const isBurst = staticBurstActive || glitchActive;
        const alphaBase = isOfflineCam
          ? isBurst
            ? 235
            : 185
          : isBurst
            ? 195
            : 32;

        // Pre-fill monochrome grain without heap allocations
        for (let i = 0; i < buf32.length; i++) {
          const v = (Math.random() * 255) | 0;
          const a = isOfflineCam ? alphaBase : (Math.random() * alphaBase) | 0;
          buf32[i] = (a << 24) | (v << 16) | (v << 8) | v;
        }
        ctx.putImageData(imgData, 0, 0);

        if (isOfflineCam) {
          // Subtle camera-specific procedural tint + drifting slow scan band
          ctx.fillStyle =
            activeCam === 'cam01'
              ? 'rgba(255, 164, 72, 0.14)'
              : 'rgba(116, 178, 224, 0.14)';
          ctx.fillRect(0, 0, NOISE_GRID_W, NOISE_GRID_H);

          scanBandY = (scanBandY + 3.2) % NOISE_GRID_H;
          ctx.fillStyle = 'rgba(239, 228, 230, 0.14)';
          ctx.fillRect(0, scanBandY, NOISE_GRID_W, 14);
        }
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(drawStaticFrame);
      }
    };

    if (reducedMotion) {
      // Single static noise snapshot for reduced-motion accessibility
      for (let i = 0; i < buf32.length; i++) {
        const v = ((i * 73) % 190) + 24;
        const a = activeCam !== 'cam04' ? 140 : 22;
        buf32[i] = (a << 24) | (v << 16) | (v << 8) | v;
      }
      ctx.putImageData(imgData, 0, 0);
      return;
    }

    if (inView && !document.hidden) {
      rafId = window.requestAnimationFrame(drawStaticFrame);
    }

    return () => {
      disposed = true;
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
    };
  }, [inView, activeCam, videoFailed, staticBurstActive, glitchActive, reducedMotion, noiseFps]);

  useEffect(() => {
    return () => {
      if (staticTimerRef.current !== null) window.clearTimeout(staticTimerRef.current);
      if (glitchTimerRef.current !== null) window.clearTimeout(glitchTimerRef.current);
    };
  }, []);

  const handleCameraSwitch = useCallback(
    (camId: CameraId) => {
      if (camId === activeCam) return;
      if (camId !== 'cam04' && !muted) {
        setMuted(true);
        if (videoRef.current) videoRef.current.muted = true;
      }
      setActiveCam(camId);

      if (!reducedMotion) {
        setStaticBurstActive(true);
        if (staticTimerRef.current !== null) window.clearTimeout(staticTimerRef.current);
        staticTimerRef.current = window.setTimeout(() => {
          setStaticBurstActive(false);
          staticTimerRef.current = null;
        }, STATIC_BURST_MS);
      }
    },
    [activeCam, muted, reducedMotion]
  );

  const handleToggleMute = useCallback(() => {
    if (!isFeedLive || !videoRef.current) return;
    const vid = videoRef.current;
    const nextMuted = !muted;
    vid.volume = 0.6;
    vid.muted = nextMuted;
    if (!nextMuted && vid.paused) {
      vid.play().catch(() => {});
    }
    setMuted(nextMuted);
  }, [isFeedLive, muted]);

  const handleGlitchClick = useCallback(() => {
    if (reducedMotion || glitchActive) return;
    setGlitchActive(true);
    if (glitchTimerRef.current !== null) window.clearTimeout(glitchTimerRef.current);
    glitchTimerRef.current = window.setTimeout(() => {
      setGlitchActive(false);
      glitchTimerRef.current = null;
    }, GLITCH_BURST_MS);
  }, [reducedMotion, glitchActive]);

  const activeCamMeta =
    EVENT.footer.monitor.cameras.find((c) => c.id === activeCam) ??
    EVENT.footer.monitor.cameras[2];
  const camHudLabel = activeCamMeta.badge
    ? `[ ${activeCamMeta.label} [${activeCamMeta.badge}] ]`
    : `[ ${activeCamMeta.label} ]`;

  return (
    <aside
      ref={shellRef}
      className="monitor-card"
      aria-label="Security terminal monitor"
    >
      {/* Header Row: Signal Icon + SEC-TERM 09 / WATCHING */}
      <header className="monitor-header">
        <div className="monitor-header-left">
          <SignalIcon />
          <span className="monitor-id">{EVENT.footer.monitor.headerId}</span>
        </div>
        <span ref={statusRef} className="monitor-status">
          <span className="monitor-status-dot" aria-hidden="true" />
          {EVENT.footer.monitor.statusText}
        </span>
      </header>

      {/* Portrait CRT Screen with Boot Line + Live Video + Procedural Grain */}
      <div
        className={`monitor-screen-frame${
          staticBurstActive ? ' is-static-burst' : ''
        }${glitchActive ? ' is-glitching' : ''}`}
        style={
          {
            '--crt-scanline-alpha': scanlineOpacity,
            '--crt-glitch-power': glitchIntensity,
          } as React.CSSProperties
        }
      >
        <div ref={crtLineRef} className="crt-boot-line" aria-hidden="true" />

        <div ref={screenStageRef} className="monitor-screen-stage">
          {/* Feed Video (CAM 04 Live) or Procedural Static + Pumpkin Poster Fallback */}
          <div
            className={`monitor-media-layer${
              isFeedLive || showFallbackPoster ? ' is-active' : ''
            }`}
          >
            {hasFeedVideo && !videoFailed ? (
              <video
                ref={videoRef}
                className="monitor-video"
                src={FEED_SRC}
                poster={FEED_POSTER}
                muted
                loop
                playsInline
                preload="metadata"
                aria-label={EVENT.footer.monitor.feedAriaLabel}
                onError={() => setVideoFailed(true)}
              />
            ) : (
              <img
                src={FEED_POSTER}
                alt=""
                className="monitor-video monitor-video--poster"
                loading="lazy"
                decoding="async"
              />
            )}
          </div>

          {/* Procedural Static + 15fps Film Grain Canvas */}
          <canvas
            ref={grainCanvasRef}
            className={`monitor-grain-canvas${!isFeedLive ? ' is-offline-cam' : ''}`}
            aria-hidden="true"
          />

          {/* Centered NO SIGNAL card on CAM 01/02 or fallback */}
          {!isFeedLive && (
            <div className="monitor-nosignal" role="status">
              <span>{EVENT.footer.monitor.noSignalText}</span>
            </div>
          )}

          {/* Scanlines, Vignette & Occasional Rolling Scan Bar */}
          <div className="monitor-scanlines" aria-hidden="true" />
          <div className="monitor-rolling-bar" aria-hidden="true" />
          <div className="monitor-vignette" aria-hidden="true" />

          {/* Screen HUD Overlays */}
          <div className="monitor-hud" aria-hidden="true">
            <div className="monitor-hud-top">
              <span className="monitor-rec">
                <span className="monitor-rec-dot" />
                {EVENT.footer.monitor.recText}
              </span>
              <div className="monitor-clock-col">
                <span className="monitor-clock">{clockText}</span>
                <span className="monitor-caption-top">
                  {EVENT.footer.monitor.topCaption}
                </span>
              </div>
            </div>

            <div className="monitor-hud-bottom">
              <span className="monitor-cam-tag">{camHudLabel}</span>
              <span className="monitor-caption-bottom">
                {EVENT.footer.monitor.bottomCaption}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Camera Selector Buttons: CAM 01, CAM 02, CAM 04 [LIVE] */}
      <div className="monitor-cam-row" role="group" aria-label="Camera channels">
        {EVENT.footer.monitor.cameras.map((cam) => {
          const isActive = activeCam === cam.id;
          return (
            <button
              key={cam.id}
              type="button"
              className={`monitor-cam-btn${isActive ? ' is-active' : ''}`}
              aria-pressed={isActive}
              onClick={() => handleCameraSwitch(cam.id)}
            >
              <span>{cam.label}</span>
              {cam.badge && (
                <span className="monitor-cam-live-badge">{cam.badge}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Bottom Controls Row: Unmute/Mute Feed + Glitch Button */}
      <div className="monitor-actions-row">
        <button
          type="button"
          className={`monitor-mute-btn${!effectiveMuted ? ' is-unmuted' : ''}`}
          aria-pressed={!effectiveMuted}
          disabled={!isFeedLive}
          onClick={handleToggleMute}
          title={
            isFeedLive
              ? effectiveMuted
                ? EVENT.footer.monitor.unmuteLabel
                : EVENT.footer.monitor.muteLabel
              : hasFeedVideo
                ? 'Audio available on CAM 04'
                : 'Static & poster fallback active'
          }
        >
          <SpeakerIcon muted={effectiveMuted} />
          <span>
            {effectiveMuted
              ? EVENT.footer.monitor.unmuteLabel
              : EVENT.footer.monitor.muteLabel}
          </span>
        </button>

        <button
          type="button"
          className={`monitor-glitch-btn${glitchActive ? ' is-active' : ''}`}
          aria-label="Trigger screen glitch effect"
          disabled={reducedMotion}
          onClick={handleGlitchClick}
        >
          <BoltIcon />
          <span>{EVENT.footer.monitor.glitchLabel}</span>
        </button>
      </div>
    </aside>
  );
}
