import { Heart, Tag, Gem } from 'lucide-react';
import { WATCH_BY_ID } from '../data/catalog';
import { money, pct } from '../lib/format';
import { haptic } from '../lib/haptics';
import { WatchImage } from './WatchImage';
import { RarityTag, rarityColor } from './ui';

interface Props {
  watchId: string;
  value: number;
  change?: number;
  favorite?: boolean;
  listed?: boolean;
  displayed?: boolean;
  count?: number;
  onClick?: () => void;
}

export function WatchCard({ watchId, value, change, favorite, listed, displayed, count, onClick }: Props) {
  const w = WATCH_BY_ID[watchId];
  return (
    <button
      className="wcard"
      onClick={() => {
        haptic('tap');
        onClick?.();
      }}
    >
      <div className="rarity-bar" style={{ background: rarityColor(w.rarity) }} />
      <div className="wcard-badges">
        <span>
          {count && count > 1 ? <span className="badge">×{count}</span> : null}
          {listed ? (
            <span className="badge" style={{ marginLeft: 4 }}>
              <Tag size={11} /> Listed
            </span>
          ) : null}
          {displayed ? (
            <span className="badge" style={{ marginLeft: 4 }}>
              <Gem size={11} />
            </span>
          ) : null}
        </span>
        {favorite ? (
          <span className="badge" style={{ color: 'var(--gold-hi)' }}>
            <Heart size={12} fill="currentColor" />
          </span>
        ) : (
          <span />
        )}
      </div>
      <WatchImage watchId={watchId} thumb />
      <div className="wcard-body">
        <div className="wcard-brand ellipsis">{w.brand}</div>
        <div className="wcard-model">{w.model}</div>
        <RarityTag rarity={w.rarity} />
        <div className="row between">
          <span className="wcard-value">{money(value, { compact: true })}</span>
          {change !== undefined && (
            <span className={`tiny num ${change >= 0 ? 'pos' : 'neg'}`} style={{ marginTop: 4 }}>
              {pct(change)}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}
