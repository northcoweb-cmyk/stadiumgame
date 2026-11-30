import { Component, type ReactNode } from 'react';
import { exportSave } from '@/services/persistence';
import { flushSave, getState } from '@/store/gameStore';

interface State {
  error: Error | null;
}

/** Last line of defence: never lose a save to a rendering bug. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error('CARDVAULT crashed:', error);
    try {
      flushSave();
    } catch {
      /* ignore */
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    const copy = () => {
      try {
        void navigator.clipboard?.writeText(exportSave(getState()));
      } catch {
        /* ignore */
      }
    };
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-ink-950 px-8 text-center">
        <div className="text-[20px] font-bold text-white">Something went wrong</div>
        <p className="mt-2 text-[14px] text-ink-300">Your progress is saved. Reload to continue playing.</p>
        <div className="mt-6 flex gap-3">
          <button className="btn btn-primary" onClick={() => (window.location.hash = '#/home', window.location.reload())}>
            Reload
          </button>
          <button className="btn btn-secondary" onClick={copy}>
            Copy save
          </button>
        </div>
        <p className="mt-6 max-w-xs text-[11px] text-ink-400">{this.state.error.message}</p>
      </div>
    );
  }
}
