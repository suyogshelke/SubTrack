import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';

export class ErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  state = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('SubTrack UI boundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[var(--bg-primary)] p-6 text-center">
          <div className="glass-card max-w-md p-8 space-y-4">
            <h1 className="font-display text-xl font-bold">Something went wrong</h1>
            <p className="text-xs text-[var(--text-secondary)]">
              {this.state.message || 'An unexpected interface error occurred.'}
            </p>
            <Button onClick={() => window.location.assign('/')}>Return to Landing</Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

