import * as React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/primitives';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Isolates feature-level rendering failures so a single module error cannot crash the shell.
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Unexpected module error',
    };
  }

  handleRetry = () => {
    this.setState({ hasError: false, message: '' });
    this.props.onReset?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="glass-panel rounded-3xl p-6 sm:p-8 text-center space-y-3"
        >
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[var(--status-danger-bg)] text-[var(--status-danger)]">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="font-editorial text-xl font-medium text-[var(--text-primary)]">
            {this.props.fallbackTitle ?? 'Something went wrong in this section'}
          </h3>
          {this.state.message && (
            <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
              {this.state.message}
            </p>
          )}
          <div className="pt-1">
            <Button type="button" variant="outline" size="sm" onClick={this.handleRetry}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry Section
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
