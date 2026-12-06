import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || '',
    };
  }

  override render() {
    if (this.state.hasError) {
      let isEn = false;
      try {
        isEn = localStorage.getItem('kisahstudio_ui_lang') === 'en';
      } catch {
        // ignore
      }

      let parsedMsg =
        this.state.errorMessage ||
        (isEn
          ? 'An unexpected application error occurred.'
          : 'Terjadi kesalahan aplikasi yang tidak terduga.');
      try {
        const obj = JSON.parse(this.state.errorMessage);
        if (obj?.error) {
          parsedMsg = isEn
            ? `Firestore issue (${obj.operationType || 'operation'}): ${obj.error}`
            : `Kendala Firestore (${obj.operationType || 'operasi'}): ${obj.error}`;
        }
      } catch {
        // Use plain message
      }

      return (
        <div className="min-h-screen bg-[#F5F4F0] text-neutral-900 dark:bg-[#0B0E14] dark:text-[#F3F4F6] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white dark:bg-[#141821] border border-neutral-200 dark:border-white/10 rounded-xl p-6 space-y-4 shadow-lg">
            <h1 className="text-xl font-semibold text-neutral-900 dark:text-white">
              {isEn ? 'Studio Error Encountered' : 'Terjadi Gangguan pada Studio'}
            </h1>
            <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
              {parsedMsg}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium bg-[#E5A93C] text-[#0B0E14] rounded-lg hover:bg-[#F0B84E] transition-colors whitespace-nowrap"
            >
              {isEn ? 'Reload Application' : 'Muat Ulang Aplikasi'}
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
