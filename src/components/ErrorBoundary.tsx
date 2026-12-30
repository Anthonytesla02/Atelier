import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error) {
    console.error('Atelier boundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#FAF9F7] p-6 text-[#171614]">
          <div className="w-full max-w-md rounded-2xl border border-[#E4E1DA] bg-white p-6">
            <h1 className="font-display text-3xl font-semibold">Something went wrong</h1>
            <p className="mt-2 text-sm text-[#5C5852]">
              We couldn&apos;t load this screen. Your saved wardrobe items remain safe.
            </p>
            <p className="mt-3 break-words rounded-lg bg-[#F2F0EC] p-3 font-mono text-xs text-[#5C5852]">
              {this.state.message.slice(0, 220)}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 min-h-[44px] w-full rounded-xl bg-[#171614] px-4 py-2.5 text-sm font-medium text-[#FAF9F7]"
            >
              Reload Atelier
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
