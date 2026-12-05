import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#08080A] text-[#F4F4F6] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl border border-[#D4AF37]/40 bg-[#111216] p-6 sm:p-8 space-y-4 text-center">
            <p className="text-xs uppercase tracking-[0.2em] text-[#D4AF37] font-semibold">
              JM DRUMS ABC · Recuperação Segura
            </p>
            <h1 className="font-display text-2xl font-bold text-white">
              Ocorreu uma falha inesperada na interface
            </h1>
            <p className="text-sm text-zinc-400">
              Recarregue a página para restaurar o palco. Caso o problema persista por dados locais antigos, limpe apenas o cache do aplicativo.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2.5 rounded-xl bg-[#D4AF37] text-[#08080A] text-xs font-semibold cursor-pointer"
              >
                Recarregar Aplicativo
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.removeItem('jm_drums_app_data_v1');
                    localStorage.removeItem('jm_drums_player_progress_v1');
                  } catch {
                    // Ignore storage restrictions
                  }
                  window.location.reload();
                }}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-medium cursor-pointer"
              >
                Restaurar Dados Locais
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
