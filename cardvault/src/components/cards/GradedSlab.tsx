import type { CSSProperties } from 'react';
import { cardInfo, parallelName } from '@/data/cards/catalog';
import { cn } from '@/lib/cn';
import { TradingCard, type CardLike } from './TradingCard';

interface Props {
  card: CardLike;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  interactive?: boolean;
  animate?: boolean;
  style?: CSSProperties;
}

const FS = { sm: 6.5, md: 9, lg: 12 };

/** A simulated grading slab. Grades come from CardVault Grading (CVG), an in-game service. */
export function GradedSlab({ card, size = 'md', className, interactive, animate, style }: Props) {
  const info = cardInfo(card.templateId);
  const g = card.grade;
  if (!g || !info) return <TradingCard card={card} className={className} interactive={interactive} animate={animate} />;
  const gem = g.grade === 10;
  return (
    <div
      className={cn('relative select-none rounded-[0.9em] p-[0.55em]', className)}
      style={{
        fontSize: FS[size],
        background: 'linear-gradient(160deg, rgba(255,255,255,0.16), rgba(255,255,255,0.04) 40%, rgba(255,255,255,0.10))',
        border: '1px solid rgba(255,255,255,0.22)',
        boxShadow: '0 18px 40px -18px rgba(0,0,0,.9), inset 0 1px 0 rgba(255,255,255,.25)',
        ...style,
      }}
    >
      {/* Label */}
      <div
        className="mb-[0.55em] flex items-stretch gap-[0.6em] rounded-[0.45em] px-[0.7em] py-[0.55em]"
        style={{
          background: gem ? 'linear-gradient(180deg,#1d1810,#0d0b07)' : 'linear-gradient(180deg,#191b20,#0d0e11)',
          border: `1px solid ${gem ? 'rgba(214,178,94,0.7)' : 'rgba(201,206,214,0.35)'}`,
        }}
      >
        <div className="flex flex-col justify-center">
          <div className="font-black leading-none tracking-wider" style={{ fontSize: '1.35em', color: gem ? '#e6cf8f' : '#c9ced6' }}>CVG</div>
          <div className="mt-[0.2em] font-semibold uppercase leading-none tracking-wider text-ink-300" style={{ fontSize: '0.62em' }}>Simulated</div>
        </div>
        <div className="min-w-0 flex-1 border-l border-white/10 pl-[0.6em]">
          <div className="truncate font-semibold uppercase leading-tight text-ink-200" style={{ fontSize: '0.78em' }}>
            {info.set.year} {info.set.brand} #{info.template.number}
          </div>
          <div className="truncate font-extrabold uppercase leading-tight text-white" style={{ fontSize: '0.98em' }}>{info.player.name}</div>
          <div className="truncate font-medium uppercase leading-tight text-ink-300" style={{ fontSize: '0.72em' }}>
            {parallelName(info.set.id, card.parallel, info.player.id)}
            {card.serial != null && card.parallel !== 'oneofone' ? ` · #${card.serial}` : ''}
            {card.parallel === 'oneofone' ? ' · 1/1' : ''}
          </div>
        </div>
        <div className="flex flex-col items-end justify-center">
          <div className="font-semibold uppercase leading-none tracking-wider" style={{ fontSize: '0.66em', color: gem ? '#e6cf8f' : '#b7bcc5' }}>{g.label}</div>
          <div className={cn('font-black leading-none', gem ? 'text-gold-grad' : 'text-white')} style={{ fontSize: '2.3em' }}>{g.grade}</div>
        </div>
      </div>
      {/* Card well */}
      <div className="rounded-[0.5em] p-[0.45em]" style={{ background: 'rgba(0,0,0,0.35)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.08)' }}>
        <TradingCard card={card} interactive={interactive} animate={animate} glow={false} />
      </div>
      <div className="mt-[0.4em] flex justify-between px-[0.3em] font-mono text-ink-300" style={{ fontSize: '0.62em' }}>
        <span>{g.certId}</span>
        <span>IN-GAME GRADE</span>
      </div>
      <div className="pointer-events-none absolute inset-0 rounded-[0.9em]" style={{ background: 'linear-gradient(115deg, transparent 35%, rgba(255,255,255,.12) 48%, transparent 60%)' }} />
    </div>
  );
}

/** Renders a slab for graded cards and a raw card otherwise. */
export function CardView({ card, size = 'md', className, interactive, animate, style }: Props) {
  if (card.grade) return <GradedSlab card={card} size={size} className={className} interactive={interactive} animate={animate} style={style} />;
  return <TradingCard card={card} className={className} interactive={interactive} animate={animate} style={style} detail={size !== 'sm'} />;
}
