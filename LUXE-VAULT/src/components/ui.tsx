import { AnimatePresence, motion, useDragControls } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect, useId, type ReactNode } from 'react';
import { RARITY_INFO } from '../data/catalog';
import { haptic } from '../lib/haptics';
import type { Rarity } from '../lib/types';

export function RarityTag({ rarity, className = '' }: { rarity: Rarity; className?: string }) {
  return <span className={`rarity r-${rarity} ${className}`}>{RARITY_INFO[rarity].label}</span>;
}

export function rarityColor(r: Rarity): string {
  return `var(--r-${r})`;
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  const id = useId();
  return (
    <div className="segmented" role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={o.value === value}
          className={o.value === value ? 'on' : ''}
          onClick={() => {
            if (o.value !== value) haptic('select');
            onChange(o.value);
          }}
        >
          {o.value === value && (
            <motion.span layoutId={`seg-${id}`} className="seg-pill" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />
          )}
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** iOS-style bottom sheet with drag-to-dismiss on the grip/header. */
export function Sheet({
  open,
  onClose,
  title,
  children,
  full,
  headerRight,
  footer,
}: {
  footer?: ReactNode;
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  full?: boolean;
  headerRight?: ReactNode;
}) {
  const controls = useDragControls();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            className={`sheet ${full ? 'full' : ''}`}
            role="dialog"
            aria-modal="true"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 40 }}
            drag="y"
            dragListener={false}
            dragControls={controls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 120 || info.velocity.y > 600) onClose();
            }}
          >
            <div className="sheet-grip" onPointerDown={(e) => controls.start(e)}>
              <span />
            </div>
            {(title || headerRight) && (
              <div className="sheet-head" onPointerDown={(e) => controls.start(e)}>
                <h3 className="ellipsis">{title}</h3>
                <div className="row" style={{ gap: 8 }}>
                  {headerRight}
                  <button className="icon-btn" aria-label="Close" onClick={onClose}>
                    <X size={20} />
                  </button>
                </div>
              </div>
            )}
            <div className="sheet-body" style={footer ? { paddingBottom: 16 } : undefined}>
              {children}
            </div>
            {footer && <div className="sheet-footer">{footer}</div>}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

export function ProgressRing({ value, size = 42, stroke = 3, done }: { value: number; size?: number; stroke?: number; done?: boolean }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <svg className="ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={done ? 'var(--pos)' : 'var(--gold)'}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - Math.max(0, Math.min(1, value)))}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: 'stroke-dashoffset .5s' }}
      />
    </svg>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={`toggle ${on ? 'on' : ''}`}
      onClick={() => {
        haptic('select');
        onChange(!on);
      }}
    />
  );
}

export function EmptyState({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="empty-state">
      {icon}
      <h3>{title}</h3>
      {children}
    </div>
  );
}
