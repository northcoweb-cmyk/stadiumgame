import { Info } from 'lucide-react';
import { BOXES, RARITY_INFO } from '../data/catalog';
import { BoxArt } from '../components/BoxArt';
import { TopBar } from '../components/TopBar';
import { expectedValue, tierOdds } from '../lib/boxes';
import { chance, money } from '../lib/format';
import { haptic } from '../lib/haptics';
import { priceOf } from '../lib/market';
import { useGame } from '../lib/store';
import { useUI } from '../lib/ui-context';

export function Boxes() {
  const s = useGame();
  const ui = useUI();
  return (
    <>
      <TopBar />
      <h1 className="page-title">Mystery Boxes</h1>
      <p className="page-sub">Every box holds one real reference. Odds shown are the exact odds used when you open.</p>

      <div className="stack" style={{ gap: 14 }}>
        {BOXES.map((b) => {
          const tiers = tierOdds(b);
          const ev = expectedValue(b, (id) => priceOf(s, id));
          const top = tiers[tiers.length - 1];
          const afford = s.balance >= b.price;
          return (
            <div key={b.id} className="box-card" data-testid={`box-${b.id}`}>
              <button
                className="box-stage"
                style={{ '--glow': b.finish.accent + '44' } as React.CSSProperties}
                onClick={() => {
                  haptic('tap');
                  ui.previewBox(b.id);
                }}
                aria-label={`${b.name} box details`}
              >
                <BoxArt box={b} />
              </button>
              <div className="box-info">
                <div className="row between">
                  <div>
                    <div className="serif" style={{ fontSize: 24 }}>
                      {b.name}
                    </div>
                    <div className="small muted">{b.tagline}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="num" style={{ fontWeight: 700, fontSize: 20 }}>
                      {money(b.price)}
                    </div>
                    <div className="tiny dim num">EV {money(ev, { compact: true })}</div>
                  </div>
                </div>
                <div className="odds-strip" aria-label="Rarity odds">
                  {tiers.map((t) => (
                    <span key={t.rarity} style={{ flex: Math.max(t.probability, 1.2), background: `var(--r-${t.rarity})` }} />
                  ))}
                </div>
                <div className="row between tiny">
                  <span className="muted">
                    Top tier: <span className={`r-${top.rarity}`}>{RARITY_INFO[top.rarity].label}</span> {chance(top.probability)}
                  </span>
                  <span className="dim">{tiers.reduce((n, t) => n + t.count, 0)} possible watches</span>
                </div>
                <div className="row" style={{ gap: 10 }}>
                  <button
                    className="btn btn-ghost btn-sm"
                    style={{ flex: 'none' }}
                    onClick={() => ui.previewBox(b.id)}
                    aria-label="Contents and odds"
                  >
                    <Info size={16} /> Odds
                  </button>
                  <button
                    className="btn btn-gold btn-sm grow"
                    disabled={!afford}
                    onClick={() => {
                      haptic('heavy');
                      ui.openBox(b.id, 1);
                    }}
                    data-testid={`open-${b.id}`}
                  >
                    {afford ? `Open · ${money(b.price)}` : `Need ${money(b.price - s.balance)} more`}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <p className="tiny dim" style={{ marginTop: 18, textAlign: 'center' }}>
        All currency is fictional. EV = expected value at current simulated market prices.
      </p>
    </>
  );
}
