import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = 'Something went wrong while loading your habit data.';
    if (error?.message) {
      try {
        const parsed = JSON.parse(error.message);
        if (parsed && typeof parsed.error === 'string') {
          if (parsed.error.toLowerCase().includes('quota exceeded')) {
            message =
              'Daily database quota reached. Your local changes remain available and quota resets at midnight Pacific.';
          } else if (parsed.error.toLowerCase().includes('permission')) {
            message = 'Access denied for this database action. Please sign in with a verified Google account.';
          } else {
            message = parsed.error;
          }
        }
      } catch {
        message = error.message;
      }
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error): void {
    console.error('Application boundary caught error:', error);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#F6F6F3] dark:bg-[#0D1110]">
          <div className="max-w-md w-full rounded-2xl border border-[#E2E4E0] dark:border-[#242B28] bg-white dark:bg-[#141A18] p-8 text-center">
            <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
              <AlertCircle className="h-5 w-5" />
            </div>
            <h1 className="font-display text-lg font-semibold text-[#17191A] dark:text-[#EEF2F0]">
              Unable to display Cadence
            </h1>
            <p className="mt-2 text-sm text-[#5C6260] dark:text-[#9AA39E] leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#17191A] dark:bg-[#EEF2F0] px-4 py-2 text-sm font-medium text-white dark:text-[#0D1110] hover:opacity-90 transition-opacity cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              Reload app
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
