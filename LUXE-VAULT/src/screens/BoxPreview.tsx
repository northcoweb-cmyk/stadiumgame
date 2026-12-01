import { Minus, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { BOX_BY_ID, WATCH_BY_ID, RARITY_INFO } from '../data/catalog';
import { BoxArt } from '../components/BoxArt';
import { WatchImage } from '../components/WatchImage';
import { Sheet } from '../components/ui';
import { bestPossible, dropOdds, expectedValue, tierOdds } from '../lib/boxes';
import { chance, money } from '../lib/format';
import { haptic } from '../lib/haptics';
import { priceOf } from '../lib/market';
import { useGame } from '../lib/store';
import { useUI } from '../lib/ui-context';

export function BoxPreview({ boxId, onClose }: { boxId: string | null; onClose: () => void }) {
  const s = useGame();
  const ui = useUI();
  const [qty, setQty] = useState(1);
  useEffect(() => setQty(1), [boxId]);
  const box = boxId ? BOX_BY_ID[boxId] : null;

  return (
    <Sheet
      open={!!box}
      onClose={onClose}
      title={box ? `${box.name} Box` : ''}
      full
      footer={
        box ? (
          <div className="row" style={{ gap: 10 }}>
            <div className="qty">
              <button aria-label="Fewer" onClick={() => (haptic('select'), setQty((q) => Math.max(1, q - 1)))}>
                <Minus size={18} />
              </button>
              <span>{qty}</span>
              <button aria-label="More" onClick={() => (haptic('select'), setQty((q) => Math.min(10, q + 1)))}>
                <Plus size={18} />
              </button>
            </div>
            <button
              className="btn btn-gold grow"
              disabled={s.balance < box.price * qty}
              onClick={() => {
                haptic('heavy');
                ui.openBox(box.id, qty);
              }}
              data-testid="preview-open"
            >
              {s.balance < box.price * qty ? 'Insufficient balance' : `Open ${qty > 1 ? qty + ' · ' : ''}${money(box.price * qty)}`}
            </button>
          </div>
        ) : undefined
      }
    >
      {box && (
        <>
          <div style={{ display: 'flex', justifyContent: 'center', padding: '18px 0 26px' }}>
            <BoxArt box={box} size={150} />
          </div>
          <div className="price-table card" style={{ padding: '2px 16px' }}>
            <div className="pr">
              <span className="muted">Price</span>
              <span className="num" style={{ fontWeight: 700 }}>
                {money(box.price)}
              </span>
            </div>
            <div className="pr">
              <span className="muted">Expected value (current market)</span>
              <span className="num">{money(expectedValue(box, (id) => priceOf(s, id)))}</span>
            </div>
            <div className="pr">
              <span className="muted">Expected value (real-world ref.)</span>
              <span className="num">{money(expectedValue(box, (id) => WATCH_BY_ID[id].marketValue))}</span>
            </div>
            <div className="pr">
              <span className="muted">Best possible pull</span>
              <span className="num gold">{money(bestPossible(box, (id) => priceOf(s, id)))}</span>
            </div>
          </div>

          <div className="section" style={{ marginTop: 20 }}>
            <div className="eyebrow" style={{ marginBottom: 10 }}>
              Rarity odds
            </div>
            <div className="card" style={{ padding: '4px 16px' }}>
              {tierOdds(box).map((t) => (
                <div key={t.rarity} className="row between" style={{ minHeight: 40 }}>
                  <span className={`rarity r-${t.rarity}`}>{RARITY_INFO[t.rarity].label}</span>
                  <span className="small muted">{t.count} watches</span>
                  <span className="num" style={{ fontWeight: 650, minWidth: 64, textAlign: 'right' }}>
                    {chance(t.probability)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="section" style={{ marginTop: 20 }}>
            <div className="eyebrow" style={{ marginBottom: 10 }}>
              Possible watches · individual odds
            </div>
            <div className="card" style={{ padding: '0 14px' }}>
              {dropOdds(box)
                .slice()
                .reverse()
                .map((d) => {
                  const w = WATCH_BY_ID[d.watchId];
                  return (
                    <button key={d.watchId + d.rarity} className="list-row" onClick={() => ui.openWatch({ watchId: d.watchId })}>
                      <WatchImage watchId={d.watchId} thumb className="thumb" />
                      <div className="grow">
                        <div className="tiny muted ellipsis" style={{ letterSpacing: '.12em', textTransform: 'uppercase' }}>
                          {w.brand}
                        </div>
                        <div className="ellipsis serif" style={{ fontSize: 15 }}>
                          {w.model}
                        </div>
                        <span className={`rarity r-${d.rarity}`}>{RARITY_INFO[d.rarity].label}</span>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div className="small num" style={{ fontWeight: 650 }}>
                          {chance(d.probability)}
                        </div>
                        <div className="tiny dim num">{money(priceOf(s, d.watchId), { compact: true })}</div>
                      </div>
                    </button>
                  );
                })}
            </div>
          </div>
        </>
      )}
    </Sheet>
  );
}
