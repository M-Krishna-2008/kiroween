import { Component, type ReactNode } from 'react';

interface SectionErrorBoundaryProps {
  label: string;
  fallback?: ReactNode;
  children: ReactNode;
}

interface SectionErrorBoundaryState {
  hasError: boolean;
}

/**
 * Isolates rendering errors within a single landing section or route so a
 * WebGL/media failure never blanks the rest of the application.
 */
export class SectionErrorBoundary extends Component<
  SectionErrorBoundaryProps,
  SectionErrorBoundaryState
> {
  state: SectionErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): SectionErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Error UI handled gracefully via getDerivedStateFromError without noisy logs
  }

  render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback !== undefined) {
        return this.props.fallback;
      }
      return (
        <section
          aria-label={`${this.props.label} unavailable`}
          style={{
            padding: '3rem 1.5rem',
            textAlign: 'center',
            backgroundColor: 'var(--void)',
            color: 'var(--rose)',
            borderTop: '1px solid rgba(116, 28, 50, 0.35)',
          }}
        >
          <p style={{ margin: 0, fontFamily: 'var(--f-main)', color: 'var(--text)' }}>
            {this.props.label} encountered a rendering error.
          </p>
        </section>
      );
    }

    return this.props.children;
  }
}
