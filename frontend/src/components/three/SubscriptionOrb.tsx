import { Component, Suspense, lazy, useEffect, useState, type ReactNode } from 'react';
import { useThemeStore } from '@/store/themeStore';

const SubscriptionOrbCanvas = lazy(() => import('./SubscriptionOrbCanvas'));

class WebGlErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function FallbackOrb() {
  return (
    <div className="relative flex h-full w-full items-center justify-center">
      <div className="animate-pulse-aura absolute h-64 w-64 rounded-full bg-[var(--accent-primary)]/20 blur-3xl" />
      <div className="animate-spin-slow relative flex h-60 w-60 items-center justify-center rounded-full border border-[var(--accent-primary)]/35 bg-gradient-to-br from-[var(--accent-primary)]/20 via-transparent to-[var(--accent-secondary)]/20 shadow-[0_0_60px_var(--accent-glow)]">
        <div className="h-44 w-44 rounded-full border border-[var(--accent-secondary)]/45 border-dashed" />
        <div className="absolute h-24 w-24 rounded-full bg-gradient-to-tr from-[var(--accent-primary)] to-[var(--accent-secondary)] opacity-80 blur-[1px]" />
        <div className="absolute h-16 w-16 rounded-full bg-[var(--bg-primary)]/70 backdrop-blur-md border border-white/20" />
      </div>
    </div>
  );
}

export function SubscriptionOrb() {
  const intensity = useThemeStore((s) => s.animationIntensity);
  const accentColor = useThemeStore((s) => s.accentColor);
  const [canUseWebGl, setCanUseWebGl] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || intensity === 'minimal' || typeof WebGLRenderingContext === 'undefined') {
      setCanUseWebGl(false);
      return;
    }
    try {
      const canvas = document.createElement('canvas');
      const gl =
        canvas.getContext('webgl2') ||
        canvas.getContext('webgl') ||
        canvas.getContext('experimental-webgl');
      setCanUseWebGl(Boolean(gl));
    } catch {
      setCanUseWebGl(false);
    }
  }, [intensity]);

  if (!canUseWebGl) {
    return <FallbackOrb />;
  }

  return (
    <WebGlErrorBoundary fallback={<FallbackOrb />}>
      <Suspense fallback={<FallbackOrb />}>
        <SubscriptionOrbCanvas accentColor={accentColor} reducedMotion={intensity === 'reduced'} />
      </Suspense>
    </WebGlErrorBoundary>
  );
}

