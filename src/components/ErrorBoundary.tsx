import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || "Unexpected application error.",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Application ErrorBoundary:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF3DD] flex items-center justify-center p-6">
          <div className="max-w-lg w-full rounded-xl border border-[#C8D5B9] bg-white p-8 space-y-4">
            <h1 className="font-display text-2xl font-semibold text-[#222630]">
              Algo deu errado / Something went wrong
            </h1>
            <p className="text-sm text-[#4A4F5E] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-semibold rounded-lg bg-[#68B0AB] text-[#1A2426] hover:bg-[#579F9A] cursor-pointer"
            >
              Recarregar / Reload
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
