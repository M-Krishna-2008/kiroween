import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { LampRefs } from './components/Navbar/Lamp';
import { Navbar } from './components/Navbar/Navbar';
import { SectionErrorBoundary } from './components/SectionErrorBoundary';
import { stripBase, toAppPath } from './config/paths';
import { useLenis } from './config/useLenis';
import { About } from './sections/About/About';
import { Dates } from './sections/Dates/Dates';
import { Footer } from './sections/Footer/Footer';
import { Hero } from './sections/Hero/Hero';
import { Registration } from './sections/Registration/Registration';
import { Rules } from './sections/Rules/Rules';

const NotFound = lazy(() =>
  import('./pages/NotFound').then((m) => ({ default: m.NotFound }))
);

function LandingPage({ onNavigate404 }: { onNavigate404: () => void }) {
  useLenis();

  const headerRef = useRef<HTMLElement>(null);
  const lampBarRef = useRef<HTMLDivElement>(null);
  const lampConeRef = useRef<HTMLDivElement>(null);
  const lampTileRef = useRef<HTMLDivElement>(null);

  const lampRefs = useMemo<LampRefs>(
    () => ({
      barRef: lampBarRef,
      coneRef: lampConeRef,
      tileRef: lampTileRef,
    }),
    []
  );

  return (
    <>
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>
      <Navbar headerRef={headerRef} lampRefs={lampRefs} />
      <main id="main-content">
        <SectionErrorBoundary label="Hero section">
          <Hero navbarRef={headerRef} lampRefs={lampRefs} />
        </SectionErrorBoundary>
        <SectionErrorBoundary label="About section">
          <About />
        </SectionErrorBoundary>
        <SectionErrorBoundary label="Dates section">
          <Dates />
        </SectionErrorBoundary>
        <SectionErrorBoundary label="Registration section">
          <Registration />
        </SectionErrorBoundary>
        <SectionErrorBoundary label="Rules section">
          <Rules />
        </SectionErrorBoundary>
      </main>
      <SectionErrorBoundary label="Footer section">
        <Footer onNavigate404={onNavigate404} />
      </SectionErrorBoundary>
    </>
  );
}

export function App() {
  const [pathname, setPathname] = useState(() =>
    typeof window !== 'undefined' ? stripBase(window.location.pathname) : '/'
  );
  const refreshRafRef = useRef<number | null>(null);

  useEffect(() => {
    const onPopState = () => {
      setPathname(stripBase(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      if (refreshRafRef.current !== null) {
        window.cancelAnimationFrame(refreshRafRef.current);
      }
    };
  }, []);

  const navigateTo = useCallback((nextRoute: string) => {
    const targetUrl = toAppPath(nextRoute);
    if (window.location.pathname === targetUrl) return;
    window.history.pushState(null, '', targetUrl);
    setPathname(stripBase(targetUrl));
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (refreshRafRef.current !== null) {
      window.cancelAnimationFrame(refreshRafRef.current);
    }
    refreshRafRef.current = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
      refreshRafRef.current = null;
    });
  }, []);

  const isHomeRoute = pathname === '/' || pathname === '';
  if (!isHomeRoute) {
    return (
      <SectionErrorBoundary label="404 page">
        <Suspense fallback={<div style={{ minBlockSize: '100dvh', backgroundColor: 'var(--void)' }} />}>
          <NotFound onNavigateHome={() => navigateTo('/')} />
        </Suspense>
      </SectionErrorBoundary>
    );
  }

  return <LandingPage onNavigate404={() => navigateTo('/404')} />;
}

export default App;
