import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'something unexpected interrupted this view.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  public render() {
    if (this.state.hasError) {
      let friendly = 'something unexpected happened. please try refreshing or returning home.';
      if (this.state.message.includes('Quota exceeded')) {
        friendly = 'daily database usage limit reached. please try again after the midnight pacific reset.';
      } else if (this.state.message.includes('Missing or insufficient permissions')) {
        friendly = 'you do not have permission to view or change that record. please check your account sign-in.';
      }
      return (
        <div className="min-h-screen bg-[#FAFAFA] flex items-center justify-center px-6">
          <div className="max-w-md w-full bg-white border border-[#E8E8EA] p-8 text-center">
            <p className="font-serif italic text-3xl text-[#1C1C1E] mb-3">sweetener</p>
            <p className="text-sm text-[#52525B] leading-relaxed mb-6">{friendly}</p>
            <button
              type="button"
              onClick={this.handleReset}
              className="px-5 py-2.5 text-sm bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] transition-colors whitespace-nowrap"
            >
              try again
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
