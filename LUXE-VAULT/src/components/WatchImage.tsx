import { useState } from 'react';
import { WATCH_BY_ID, imageFor } from '../data/catalog';

interface Props {
  watchId: string;
  className?: string;
  style?: React.CSSProperties;
  eager?: boolean;
  plain?: boolean;
  /** Use the small thumbnail variant (lists, cases). */
  thumb?: boolean;
}

/**
 * Shows the bundled, verified photograph of a watch. If no verified photo is
 * bundled, an explicit "photograph not bundled" plate is shown — never an
 * unrelated watch.
 */
export function WatchImage({ watchId, className = '', style, eager, plain, thumb }: Props) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const rec = imageFor(watchId);
  const w = WATCH_BY_ID[watchId];
  const showPlate = !rec || failed;
  const src = rec?.file ? (thumb ? rec.file.replace(/\.webp$/, '.thumb.webp') : rec.file) : '';
  return (
    <div className={`photo ${plain ? 'plain' : ''} ${className}`} style={style}>
      {!showPlate && (
        <img
          src={src}
          alt={`${w?.brand} ${w?.model} ${w?.reference}`}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          className={loaded ? 'loaded' : ''}
          style={{ objectPosition: rec?.focus ?? '50% 50%' }}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
        />
      )}
      {showPlate && (
        <div className="plate" role="img" aria-label={`${w?.brand} ${w?.model} — photograph not bundled`}>
          <div className="plate-mono">{monogram(w?.brand ?? '')}</div>
          {!thumb && <div className="plate-note">Verified photograph not bundled</div>}
        </div>
      )}
    </div>
  );
}

export function monogram(brand: string): string {
  const special: Record<string, string> = {
    'Patek Philippe': 'PP',
    'Audemars Piguet': 'AP',
    'Richard Mille': 'RM',
    'Vacheron Constantin': 'VC',
    'Jaeger-LeCoultre': 'JL',
    'Grand Seiko': 'GS',
    'TAG Heuer': 'TH',
    'A. Lange & Söhne': 'AL',
  };
  return special[brand] ?? brand.slice(0, 1);
}
