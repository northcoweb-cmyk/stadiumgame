import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, type LucideIcon } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { goBack } from '@/hooks/useRoute';
import { cn } from '@/lib/cn';
import { money, pct } from '@/lib/format';

// ── Page shell ──

export function Screen({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.main
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className={cn('mx-auto w-full max-w-[560px] px-4 pb-nav', className)}
    >
      {children}
    </motion.main>
  );
}

export function PageHeader({ title, subtitle, back, right, backTo }: { title: string; subtitle?: string; back?: boolean; backTo?: string; right?: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 -mx-4 mb-3 px-4 pt-safe">
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-ink-950 via-ink-950/95 to-ink-950/0" />
      <div className="flex min-h-[48px] items-center gap-2 pb-2">
        {back && (
          <button aria-label="Back" onClick={() => goBack(backTo)} className="-ml-2 flex h-10 w-10 items-center justify-center rounded-full text-ink-100 active:bg-white/10">
            <ChevronLeft size={26} />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[22px] font-bold tracking-tight text-white">{title}</h1>
          {subtitle && <p className="truncate text-[12.5px] text-ink-300">{subtitle}</p>}
        </div>
        {right}
      </div>
    </header>
  );
}

export function SectionTitle({ title, action, onAction, icon: Icon }: { title: string; action?: string; onAction?: () => void; icon?: LucideIcon }) {
  return (
    <div className="mb-2.5 mt-6 flex items-center justify-between">
      <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-white">
        {Icon && <Icon size={16} className="text-gold" />}
        {title}
      </h2>
      {action && (
        <button onClick={onAction} className="text-[13px] font-medium text-gold active:opacity-70">
          {action}
        </button>
      )}
    </div>
  );
}

// ── Money & numbers ──

export function Money({ value, className, sign, compact, colored }: { value: number; className?: string; sign?: boolean; compact?: boolean; colored?: boolean }) {
  const color = colored ? (value > 0.004 ? 'text-gain' : value < -0.004 ? 'text-loss' : 'text-ink-200') : '';
  return <span className={cn('num', color, className)}>{money(value, { sign, compact })}</span>;
}

export function Delta({ value, className }: { value: number; className?: string }) {
  return <span className={cn('num text-[12px] font-semibold', value >= 0 ? 'text-gain' : 'text-loss', className)}>{pct(value)}</span>;
}

export function Stat({ label, children, sub, className }: { label: string; children: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <div className={cn('panel p-3.5', className)}>
      <div className="label">{label}</div>
      <div className="num mt-1 text-[19px] font-bold text-white">{children}</div>
      {sub && <div className="mt-0.5 text-[12px] text-ink-300">{sub}</div>}
    </div>
  );
}

export function ProgressBar({ value, className, gold }: { value: number; className?: string; gold?: boolean }) {
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]', className)}>
      <motion.div
        className={cn('h-full rounded-full', gold ? 'bg-gradient-to-r from-gold-dim to-gold-light' : 'bg-gradient-to-r from-silver-dim to-silver')}
        initial={{ width: 0 }}
        animate={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
      />
    </div>
  );
}

export function EmptyState({ icon: Icon, title, body, action }: { icon: LucideIcon; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="panel flex flex-col items-center px-6 py-10 text-center">
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04]">
        <Icon size={26} className="text-silver" />
      </div>
      <div className="text-[16px] font-semibold text-white">{title}</div>
      {body && <p className="mt-1 max-w-[280px] text-[13.5px] leading-relaxed text-ink-300">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange, className }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={cn('flex rounded-xl border border-white/[0.07] bg-ink-900 p-1', className)} role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn('relative h-8 flex-1 rounded-lg text-[13px] font-semibold transition', value === o.value ? 'text-white' : 'text-ink-300')}
        >
          {value === o.value && <motion.span layoutId={`seg-${options.map((x) => x.value).join('')}`} className="absolute inset-0 rounded-lg bg-white/[0.09]" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export function Chips<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string; icon?: ReactNode }[]; onChange: (v: T) => void }) {
  return (
    <div className="scroll-x">
      {options.map((o) => (
        <button key={o.value} onClick={() => onChange(o.value)} className={cn('chip', value === o.value && 'chip-active')}>
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ── Bottom sheet ──

export function Sheet({ open, onClose, title, children, footer, tall }: { open: boolean; onClose: () => void; title?: string; children: ReactNode; footer?: ReactNode; tall?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center" role="dialog" aria-modal="true" aria-label={title}>
          <motion.div className="absolute inset-0 bg-black/70 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            className={cn('relative flex w-full max-w-[560px] flex-col rounded-t-[26px] border-t border-white/10 bg-ink-850 shadow-2xl', tall ? 'h-[92dvh]' : 'max-h-[90dvh]')}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 420, damping: 40 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 120 || info.velocity.y > 600) onClose();
            }}
          >
            <div className="flex justify-center pb-1 pt-2.5">
              <div className="h-1.5 w-10 rounded-full bg-white/20" />
            </div>
            {title && <div className="px-5 pb-2 pt-1 text-[17px] font-semibold text-white">{title}</div>}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4" onPointerDownCapture={(e) => e.stopPropagation()}>
              {children}
            </div>
            {footer && <div className="border-t border-white/[0.06] px-5 pb-safe pt-3">{footer}</div>}
            {!footer && <div className="pb-safe" />}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function Stepper({ value, min = 1, max = 20, onChange }: { value: number; min?: number; max?: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center rounded-xl border border-white/10 bg-ink-900">
      <button aria-label="Decrease" className="h-10 w-10 text-[20px] text-ink-200 disabled:opacity-30" disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
        −
      </button>
      <div className="num w-8 text-center text-[16px] font-bold text-white">{value}</div>
      <button aria-label="Increase" className="h-10 w-10 text-[20px] text-ink-200 disabled:opacity-30" disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
        +
      </button>
    </div>
  );
}

export function Row({ label, children, className }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-center justify-between gap-3 py-2.5 text-[14px]', className)}>
      <span className="text-ink-300">{label}</span>
      <span className="text-right font-medium text-ink-100">{children}</span>
    </div>
  );
}

export function IconButton({ icon: Icon, label, onClick, active, className }: { icon: LucideIcon; label: string; onClick?: () => void; active?: boolean; className?: string }) {
  return (
    <button aria-label={label} title={label} onClick={onClick} className={cn('flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-ink-100 transition active:scale-90', active && 'border-gold/50 bg-gold/15 text-gold-light', className)}>
      <Icon size={18} />
    </button>
  );
}
