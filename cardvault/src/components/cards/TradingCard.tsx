import { useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { getTemplate } from '@/data/cards/catalog';
import { cn } from '@/lib/cn';
import type { GradeInfo, ParallelId } from '@/types';
import { CardArt } from './CardArt';
import { useCardImage } from '@/store/imageStore';

export interface CardLike {
  templateId: string;
  parallel: ParallelId;
  serial: number | null;
  grade?: GradeInfo | null;
}

const FOIL: Partial<Record<ParallelId, string>> = {
  silver: 'foil-silver foil-prizm',
  holo: 'foil-holo',
  red: 'foil-color',
  purple: 'foil-color',
  green: 'foil-color',
  black: 'foil-color',
  gold: 'foil-gold',
  auto: 'foil-silver',
  patch: 'foil-gold',
  oneofone: 'foil-mythic',
};

const GLOW: Partial<Record<ParallelId, string>> = {
  gold: '0 0 0 1px rgba(214,178,94,.5), 0 14px 40px -12px rgba(214,178,94,.55)',
  patch: '0 0 0 1px rgba(200,169,97,.5), 0 14px 40px -12px rgba(200,169,97,.55)',
  oneofone: '0 0 0 1px rgba(241,222,163,.7), 0 16px 50px -10px rgba(241,222,163,.6)',
  holo: '0 14px 36px -14px rgba(159,211,255,.45)',
};

interface Props {
  card: CardLike;
  className?: string;
  style?: CSSProperties;
  /** Tilt + light-follow on pointer move (inspect mode). */
  interactive?: boolean;
  /** Idle foil animation. */
  animate?: boolean;
  detail?: boolean;
  glow?: boolean;
}

export function TradingCard({ card, className, style, interactive = false, animate = false, detail = true, glow = true }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const template = getTemplate(card.templateId);
  const real = useCardImage(card.templateId, card.parallel);
  const foil = FOIL[card.parallel];

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!interactive || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    const el = ref.current;
    el.style.setProperty('--mx', `${x * 100}%`);
    el.style.setProperty('--my', `${y * 100}%`);
    el.style.transform = `perspective(900px) rotateY(${(x - 0.5) * 22}deg) rotateX(${(0.5 - y) * 22}deg)`;
  };
  const onLeave = () => {
    if (!interactive || !ref.current) return;
    ref.current.style.transform = 'perspective(900px) rotateY(0deg) rotateX(0deg)';
    ref.current.style.setProperty('--mx', '50%');
    ref.current.style.setProperty('--my', '50%');
  };

  return (
    <div
      ref={ref}
      className={cn('tc select-none', animate && 'tc-animate', interactive && 'tc-interactive', className)}
      style={{
        boxShadow: glow ? GLOW[card.parallel] : undefined,
        transition: interactive ? 'transform 120ms ease-out' : undefined,
        willChange: interactive ? 'transform' : undefined,
        touchAction: interactive ? 'none' : undefined,
        ...style,
      }}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      onPointerUp={onLeave}
    >
      {real && !imgFailed ? (
        <img src={real} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover" onError={() => setImgFailed(true)} loading="lazy" />
      ) : (
        <CardArt templateId={card.templateId} parallel={card.parallel} serial={card.serial} detail={detail} />
      )}
      {template?.image && !real && !imgFailed && (
        <img
          src={template.image}
          alt=""
          className="absolute inset-[3.6%] z-[1] h-[92.8%] w-[92.8%] rounded-[2%] object-cover"
          onError={() => setImgFailed(true)}
          loading="lazy"
        />
      )}
      {foil && <div className={cn('tc-foil', foil)} />}
      <div className="tc-sheen" />
    </div>
  );
}
