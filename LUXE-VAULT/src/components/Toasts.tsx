import { AnimatePresence, motion } from 'framer-motion';
import { Award, CircleAlert, CircleCheck, Info } from 'lucide-react';
import { useEffect, useState } from 'react';
import { onClearNotices, onNotice, type Notice } from '../lib/store';
import { haptic } from '../lib/haptics';

export function Toasts() {
  const [items, setItems] = useState<Notice[]>([]);
  useEffect(() => {
    const off = onNotice((n) => {
      setItems((cur) => [...cur.slice(-1), n]);
      haptic(n.tone === 'bad' ? 'error' : n.tone === 'gold' ? 'success' : 'tap');
      setTimeout(() => setItems((cur) => cur.filter((x) => x.id !== n.id)), n.tone === 'gold' ? 3800 : 2800);
    });
    const offClear = onClearNotices(() => setItems([]));
    return () => {
      off();
      offClear();
    };
  }, []);
  return (
    <div className="toasts" aria-live="polite">
      <AnimatePresence initial={false}>
        {items.map((n) => (
          <motion.div
            key={n.id}
            layout
            className={`toast ${n.tone}`}
            initial={{ opacity: 0, y: -24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            onClick={() => setItems((cur) => cur.filter((x) => x.id !== n.id))}
          >
            <div className="toast-icon">
              {n.tone === 'gold' ? (
                <Award size={18} />
              ) : n.tone === 'good' ? (
                <CircleCheck size={18} />
              ) : n.tone === 'bad' ? (
                <CircleAlert size={18} />
              ) : (
                <Info size={18} />
              )}
            </div>
            <div className="grow">
              <div className="toast-title">{n.title}</div>
              {n.body && <div className="toast-body">{n.body}</div>}
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
