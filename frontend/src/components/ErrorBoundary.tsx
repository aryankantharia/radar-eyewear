import React from 'react';
import { AlertTriangleIcon } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // NFR11: structured client-side error reporting hook.
    console.error('[Radar] Unhandled UI error', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen w-full flex-col items-center justify-center gap-3 bg-paper px-4 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-error-100">
            <AlertTriangleIcon className="h-6 w-6 text-error" />
          </div>
          <h1 className="font-display text-2xl text-ink">Something went wrong</h1>
          <p className="max-w-sm text-sm text-ink-500">
            An unexpected error occurred. Try refreshing the page.
          </p>
          <button
            onClick={() => window.location.assign('/')}
            className="mt-2 rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white hover:bg-ink-700">
            
            Back to home
          </button>
        </div>);

    }
    return this.props.children;
  }
}