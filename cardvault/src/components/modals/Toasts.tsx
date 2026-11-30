import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, Sparkles } from 'lucide-react';
import { useUi } from '@/store/uiStore';

const ICON = { success: CheckCircle2, error: AlertCircle, info: Info, gold: Sparkles };
const COLOR = { success: 'text-gain', error: 'text-loss', info: 'text-silver', gold: 'text-gold-light' };

export function Toasts() {
  const toasts = useUi((s) => s.toasts);
  const dismiss = useUi((s) => s.dismiss);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[90] flex flex-col items-center gap-2 px-4" style={{ paddingTop: 'max(var(--safe-top), 12px)' }} aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.map((t) => {
          const Icon = ICON[t.kind];
          return (
            <motion.button
              key={t.id}
              layout
              initial={{ opacity: 0, y: -16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.96 }}
              onClick={() => dismiss(t.id)}
              className={`glass pointer-events-auto flex w-full max-w-[420px] items-start gap-3 rounded-2xl px-4 py-3 text-left shadow-2xl ${t.kind === 'gold' ? 'border-gold/40' : ''}`}
            >
              <Icon size={19} className={`mt-0.5 shrink-0 ${COLOR[t.kind]}`} />
              <div className="min-w-0">
                <div className="text-[14px] font-semibold text-white">{t.title}</div>
                {t.body && <div className="mt-0.5 text-[12.5px] leading-snug text-ink-300">{t.body}</div>}
              </div>
            </motion.button>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
