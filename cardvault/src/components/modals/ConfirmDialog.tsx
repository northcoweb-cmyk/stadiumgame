import { AnimatePresence, motion } from 'framer-motion';
import { useUi } from '@/store/uiStore';

export function ConfirmDialog() {
  const req = useUi((s) => s.confirm);
  const close = useUi((s) => s.closeConfirm);
  return (
    <AnimatePresence>
      {req && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center px-6" role="alertdialog" aria-modal="true" aria-label={req.title}>
          <motion.div className="absolute inset-0 bg-black/70" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} />
          <motion.div
            className="panel-raised relative w-full max-w-[340px] p-5"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 500, damping: 34 }}
          >
            <div className="text-[17px] font-semibold text-white">{req.title}</div>
            {req.body && <p className="mt-2 whitespace-pre-line text-[14px] leading-relaxed text-ink-200">{req.body}</p>}
            <div className="mt-5 flex gap-2.5">
              <button className="btn btn-secondary flex-1" onClick={close}>
                Cancel
              </button>
              <button
                className={`btn flex-1 ${req.danger ? 'btn-danger' : 'btn-primary'}`}
                onClick={() => {
                  close();
                  req.onConfirm();
                }}
              >
                {req.confirmLabel ?? 'Confirm'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
