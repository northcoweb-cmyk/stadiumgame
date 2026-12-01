import { motion, type MotionStyle } from 'framer-motion';
import type { BoxDef } from '../lib/types';

const PATTERNS: Record<string, string> = {
  starter: 'repeating-linear-gradient(90deg, rgba(255,255,255,.035) 0 1px, transparent 1px 6px)',
  classic: 'repeating-linear-gradient(0deg, rgba(0,0,0,.12) 0 2px, transparent 2px 7px)',
  luxury: 'repeating-radial-gradient(circle at 50% 120%, rgba(255,255,255,.06) 0 1px, transparent 1px 5px)',
  premium:
    'linear-gradient(120deg, transparent 30%, rgba(255,255,255,.08) 32%, transparent 36%), linear-gradient(60deg, transparent 60%, rgba(255,255,255,.05) 62%, transparent 65%)',
  elite:
    'repeating-linear-gradient(45deg, rgba(255,255,255,.05) 0 2px, transparent 2px 4px), repeating-linear-gradient(-45deg, rgba(0,0,0,.2) 0 2px, transparent 2px 4px)',
  royal: 'repeating-conic-gradient(from 0deg at 50% 50%, rgba(255,255,255,.05) 0 8deg, transparent 8deg 16deg)',
  grail: 'repeating-radial-gradient(circle at 50% 50%, rgba(255,240,200,.08) 0 1px, transparent 1px 4px)',
  billionaire:
    'linear-gradient(115deg, transparent 20%, rgba(255,255,255,.12) 22%, transparent 26%), linear-gradient(160deg, transparent 50%, rgba(255,255,255,.07) 52%, transparent 56%), linear-gradient(30deg, transparent 70%, rgba(255,255,255,.06) 71%, transparent 74%)',
};

interface Props {
  box: BoxDef;
  size?: number;
  open?: boolean;
  shaking?: boolean;
}

/** A presentation box rendered with CSS — each tier has its own material, trim and pattern. */
export function BoxArt({ box, size = 132, open = false, shaking = false }: Props) {
  const f = box.finish;
  const style = {
    '--w': `${size}px`,
    '--box-base': f.base,
    '--box-lid': f.base,
    '--box-trim': f.trim,
    '--box-trim-hi': f.accent,
    '--box-pattern': PATTERNS[box.id] ?? 'none',
  } as unknown as MotionStyle;
  return (
    <motion.div
      className="pbox"
      style={style}
      animate={shaking ? { rotate: [0, -2.5, 2.5, -2, 2, -1, 0], y: [0, -2, 0, -3, 0] } : { rotate: 0 }}
      transition={shaking ? { duration: 0.6, repeat: Infinity, repeatDelay: 0.15 } : { duration: 0.3 }}
    >
      <div className="pbox-base">
        <div className="pbox-plaque">{f.label}</div>
      </div>
      <motion.div
        className="pbox-lid"
        initial={false}
        animate={open ? { rotateX: 0, y: -size * 0.9, opacity: 0, scale: 1.05 } : { y: 0, opacity: 1, scale: 1 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      />
    </motion.div>
  );
}
