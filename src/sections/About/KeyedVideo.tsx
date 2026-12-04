import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { withBase } from '../../config/paths';
import { EVENT } from '../../content/event';
import type { KeyingParams } from './KeyedVideoDebug';

const KEYED_VIDEO_DEFAULTS: KeyingParams = {
  uBoost: 2.2,
  uSatMin: 0.08,
  uSatMax: 0.25,
};

const KeyedVideoDebugControls = lazy(() =>
  import('./KeyedVideoDebug').then((m) => ({
    default: m.KeyedVideoDebugControls,
  }))
);

const VERTEX_SHADER = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

// Strict ASCII-only GLSL ES 1.00 shader (non-ASCII characters in comments fail compileShader in ANGLE/WebGL1)
const FRAGMENT_SHADER = `
precision mediump float;
uniform sampler2D uTex;
uniform float uBoost;
uniform vec2 uSat;
varying vec2 vUv;
void main(){
  vec3 c = texture2D(uTex, vUv).rgb;
  float m = min(c.r, min(c.g, c.b));
  float sat = max(c.r, max(c.g, c.b)) - m;
  float at = 1.0 - m;
  float k = smoothstep(uSat.x, uSat.y, sat);
  float a = mix(at, clamp(at * uBoost, 0.0, 1.0), k) * smoothstep(0.02, 0.08, at);
  vec3 un = clamp((c - (1.0 - at)) / max(at, 0.001), 0.0, 1.0);
  vec3 col = mix(un, c, k);
  gl_FragColor = vec4(col * a, a);
}
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const denom = edge1 - edge0;
  if (Math.abs(denom) < 1e-6) return x >= edge1 ? 1 : 0;
  const t = Math.max(0, Math.min(1, (x - edge0) / denom));
  return t * t * (3 - 2 * t);
}

interface KeyedVideoProps {
  sectionRef: React.RefObject<HTMLElement>;
  reducedMotion: boolean;
}

export function KeyedVideo({ sectionRef, reducedMotion }: KeyedVideoProps) {
  const isDebug = useMemo(
    () => new URLSearchParams(window.location.search).has('debug'),
    []
  );

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paramsRef = useRef<KeyingParams>({ ...KEYED_VIDEO_DEFAULTS });
  const inViewRef = useRef(false);

  const [videoFailed, setVideoFailed] = useState(false);
  const [renderMode, setRenderMode] = useState<'webgl' | '2d'>('webgl');

  const handleDebugChange = useCallback((next: KeyingParams) => {
    paramsRef.current = next;
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || videoFailed) return;

    // Ensure muted/playsInline/loop DOM properties are set before play() for reliable autoplay
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.loop = true;

    let disposed = false;
    let rafId: number | null = null;
    let vfcId: number | null = null;
    let lastDrawnTime = -1;

    let gl: WebGLRenderingContext | null = null;
    let program: WebGLProgram | null = null;
    let vertexShader: WebGLShader | null = null;
    let fragmentShader: WebGLShader | null = null;
    let buffer: WebGLBuffer | null = null;
    let texture: WebGLTexture | null = null;
    let uBoostLoc: WebGLUniformLocation | null = null;
    let uSatLoc: WebGLUniformLocation | null = null;

    let ctx2d: CanvasRenderingContext2D | null = null;
    let scratchCanvas: HTMLCanvasElement | null = null;
    let scratchCtx: CanvasRenderingContext2D | null = null;

    if (renderMode === 'webgl') {
      gl = canvas.getContext('webgl', {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        powerPreference: 'high-performance',
      });

      if (!gl) {
        setRenderMode('2d');
        return;
      }

      vertexShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
      fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);

      if (!vertexShader || !fragmentShader) {
        if (vertexShader) gl.deleteShader(vertexShader);
        if (fragmentShader) gl.deleteShader(fragmentShader);
        setRenderMode('2d');
        return;
      }

      program = gl.createProgram();
      if (!program) {
        gl.deleteShader(vertexShader);
        gl.deleteShader(fragmentShader);
        setRenderMode('2d');
        return;
      }

      gl.attachShader(program, vertexShader);
      gl.attachShader(program, fragmentShader);
      gl.linkProgram(program);

      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program);
        gl.deleteShader(vertexShader);
        gl.deleteShader(fragmentShader);
        setRenderMode('2d');
        return;
      }

      gl.useProgram(program);

      buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        gl.STATIC_DRAW
      );

      const posLoc = gl.getAttribLocation(program, 'aPos');
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

      const uTexLoc = gl.getUniformLocation(program, 'uTex');
      uBoostLoc = gl.getUniformLocation(program, 'uBoost');
      uSatLoc = gl.getUniformLocation(program, 'uSat');
      gl.uniform1i(uTexLoc, 0);
    } else {
      ctx2d = canvas.getContext('2d', { willReadFrequently: false });
      scratchCanvas = document.createElement('canvas');
      scratchCanvas.width = canvas.width;
      scratchCanvas.height = canvas.height;
      scratchCtx = scratchCanvas.getContext('2d', { willReadFrequently: true });
    }

    const drawFrame = (forceUpload = false) => {
      if (disposed || video.readyState < 2) return;
      if (!forceUpload && video.currentTime === lastDrawnTime) return;
      lastDrawnTime = video.currentTime;

      const { uBoost, uSatMin, uSatMax } = paramsRef.current;

      if (renderMode === 'webgl' && gl && texture && program) {
        try {
          gl.viewport(0, 0, canvas.width, canvas.height);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);

          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);

          gl.uniform1f(uBoostLoc, uBoost);
          gl.uniform2f(uSatLoc, uSatMin, uSatMax);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        } catch {
          setRenderMode('2d');
        }
        return;
      }

      if (ctx2d && scratchCtx && scratchCanvas) {
        const w = canvas.width;
        const h = canvas.height;
        scratchCtx.drawImage(video, 0, 0, w, h);
        const imgData = scratchCtx.getImageData(0, 0, w, h);
        const data = imgData.data;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i] / 255;
          const g = data[i + 1] / 255;
          const b = data[i + 2] / 255;
          const m = Math.min(r, g, b);
          const sat = Math.max(r, g, b) - m;
          const at = 1 - m;
          const k = smoothstep(uSatMin, uSatMax, sat);
          const boosted = Math.min(1, Math.max(0, at * uBoost));
          const a = (at + (boosted - at) * k) * smoothstep(0.02, 0.08, at);

          const invAt = 1 / Math.max(at, 0.001);
          const unR = Math.min(1, Math.max(0, (r - (1 - at)) * invAt));
          const unG = Math.min(1, Math.max(0, (g - (1 - at)) * invAt));
          const unB = Math.min(1, Math.max(0, (b - (1 - at)) * invAt));

          data[i] = Math.round((unR + (r - unR) * k) * 255);
          data[i + 1] = Math.round((unG + (g - unG) * k) * 255);
          data[i + 2] = Math.round((unB + (b - unB) * k) * 255);
          data[i + 3] = Math.round(a * 255);
        }

        ctx2d.putImageData(imgData, 0, 0);
      }
    };

    const hasRVFC =
      typeof (
        video as HTMLVideoElement & {
          requestVideoFrameCallback?: (cb: () => void) => number;
        }
      ).requestVideoFrameCallback === 'function';

    const shouldKeepRunning = () =>
      !disposed && !reducedMotion && inViewRef.current && !document.hidden;

    const scheduleNextFrame = () => {
      if (!shouldKeepRunning()) {
        vfcId = null;
        rafId = null;
        return;
      }

      if (hasRVFC) {
        const vWithCallback = video as HTMLVideoElement & {
          requestVideoFrameCallback: (cb: () => void) => number;
        };
        vfcId = vWithCallback.requestVideoFrameCallback(() => {
          vfcId = null;
          drawFrame(true);
          if (shouldKeepRunning()) {
            scheduleNextFrame();
          }
        });
      } else {
        rafId = window.requestAnimationFrame(() => {
          rafId = null;
          drawFrame(isDebug);
          if (shouldKeepRunning()) {
            scheduleNextFrame();
          }
        });
      }
    };

    const cancelPendingFrame = () => {
      if (vfcId !== null && 'cancelVideoFrameCallback' in video) {
        (
          video as HTMLVideoElement & {
            cancelVideoFrameCallback: (id: number) => void;
          }
        ).cancelVideoFrameCallback(vfcId);
        vfcId = null;
      }
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const ensureLoopRunning = () => {
      if (vfcId === null && rafId === null && shouldKeepRunning()) {
        scheduleNextFrame();
      }
    };

    const syncPlayback = () => {
      if (disposed) return;

      if (reducedMotion) {
        video.pause();
        cancelPendingFrame();
        if (video.readyState >= 1 && Math.abs(video.currentTime - 2) > 0.1) {
          video.currentTime = Math.min(2, video.duration || 2);
        }
        drawFrame(true);
        return;
      }

      const shouldPlay = inViewRef.current && !document.hidden;
      if (shouldPlay) {
        if (video.paused) {
          const playPromise = video.play();
          if (playPromise) {
            playPromise
              .then(() => {
                if (shouldKeepRunning()) {
                  drawFrame(true);
                  ensureLoopRunning();
                }
              })
              .catch(() => {
                // Keep static frame if autoplay is blocked
              });
          }
        }
        ensureLoopRunning();
      } else {
        video.pause();
        cancelPendingFrame();
      }
    };

    const onLoadedData = () => {
      if (reducedMotion) {
        video.currentTime = Math.min(2, video.duration || 2);
      }
      drawFrame(true);
      syncPlayback();
    };

    const onPlaying = () => {
      drawFrame(true);
      ensureLoopRunning();
    };

    const onTimeUpdate = () => {
      if (shouldKeepRunning()) {
        drawFrame(false);
        ensureLoopRunning();
      }
    };

    const onSeeked = () => {
      drawFrame(true);
    };

    const onVisibilityChange = () => {
      syncPlayback();
    };

    video.addEventListener('loadeddata', onLoadedData);
    video.addEventListener('canplay', syncPlayback);
    video.addEventListener('playing', onPlaying);
    video.addEventListener('timeupdate', onTimeUpdate);
    video.addEventListener('seeked', onSeeked);
    document.addEventListener('visibilitychange', onVisibilityChange);

    // Pause when off-screen, play only while About section is in view
    const observeTarget = sectionRef.current ?? canvas;
    const rect = observeTarget.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) {
      inViewRef.current = true;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          inViewRef.current = entry.isIntersecting;
          syncPlayback();
        }
      },
      { threshold: 0.01 }
    );
    observer.observe(observeTarget);

    if (video.readyState >= 2) {
      onLoadedData();
    } else {
      syncPlayback();
    }

    let debugIntervalId: number | null = null;
    if (isDebug) {
      debugIntervalId = window.setInterval(() => {
        drawFrame(true);
      }, 100);
    }

    return () => {
      disposed = true;
      cancelPendingFrame();
      if (debugIntervalId !== null) window.clearInterval(debugIntervalId);
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      video.removeEventListener('loadeddata', onLoadedData);
      video.removeEventListener('canplay', syncPlayback);
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('timeupdate', onTimeUpdate);
      video.removeEventListener('seeked', onSeeked);
      video.pause();

      if (gl) {
        if (texture) gl.deleteTexture(texture);
        if (buffer) gl.deleteBuffer(buffer);
        if (vertexShader) gl.deleteShader(vertexShader);
        if (fragmentShader) gl.deleteShader(fragmentShader);
        if (program) gl.deleteProgram(program);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    };
  }, [sectionRef, reducedMotion, videoFailed, renderMode, isDebug]);

  return (
    <>
      {isDebug && (
        <Suspense fallback={null}>
          <KeyedVideoDebugControls onChange={handleDebugChange} />
        </Suspense>
      )}

      {videoFailed ? (
        <div className="about-fallback-card" role="img" aria-label="Trick or Treat card">
          <span className="about-fallback-card-title">
            {EVENT.about.fallbackCardTitle}
          </span>
        </div>
      ) : (
        <div className="about-video-stage">
          <video
            ref={videoRef}
            className="about-hidden-video"
            src={withBase('/video/trick-or-treat.mp4')}
            width={720}
            height={900}
            muted
            loop
            playsInline
            preload="auto"
            aria-hidden="true"
            onError={() => setVideoFailed(true)}
          />
          <canvas
            key={renderMode}
            ref={canvasRef}
            className="about-keyed-canvas"
            width={720}
            height={900}
            aria-label="Animated hand holding a Trick or Treat card"
          />
        </div>
      )}
    </>
  );
}
