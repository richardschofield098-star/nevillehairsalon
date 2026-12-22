import { Component, type ErrorInfo, type ReactNode } from 'react';
import { formatUserFacingError } from '../lib/firebase';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: formatUserFacingError(error),
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught application error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F9F8F6] flex items-center justify-center px-6">
          <div className="max-w-md w-full bg-white border border-[#E4E0D8] p-8 text-center">
            <h1 className="font-display text-3xl text-[#18181B] mb-3">Something paused unexpectedly</h1>
            <p className="text-sm text-[#52525B] leading-relaxed mb-6">
              {this.state.message || 'We ran into an unexpected error while loading your studio view.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-medium bg-[#18181B] text-white hover:bg-[#7C5A3B] transition-colors cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
