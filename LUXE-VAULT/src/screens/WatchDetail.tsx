import { ArrowLeftRight, Gem, Heart, Tag } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ECONOMY, PRICE_SOURCE_NOTE, WATCH_BY_ID, imageFor } from '../data/catalog';
import { PriceChart } from '../components/PriceChart';
import { WatchImage } from '../components/WatchImage';
import { RarityTag, Sheet } from '../components/ui';
import { instantSellValue, listWatch, quickSell, setDisplay, toggleFavorite, unlist } from '../lib/actions';
import { money, pct, timeAgo } from '../lib/format';
import { haptic } from '../lib/haptics';
import { changeOf, priceOf } from '../lib/market';
import { sfx } from '../lib/sound';
import { notify, useGame } from '../lib/store';
import { useUI, type WatchTarget } from '../lib/ui-context';

export function WatchDetail({ target, onClose }: { target: WatchTarget | null; onClose: () => void }) {
  const s = useGame();
  const ui = useUI();
  const [mode, setMode] = useState<'view' | 'sell' | 'list'>('view');
  const [ask, setAsk] = useState('');
  useEffect(() => setMode('view'), [target]);

  const w = target ? WATCH_BY_ID[target.watchId] : null;
  const owned = target?.uid ? s.owned.find((o) => o.uid === target.uid) : undefined;
  const listing = owned ? s.listings.find((l) => l.uid === owned.uid) : undefined;
  const onDisplay = owned ? s.display.includes(owned.uid) : false;
  const copies = w ? s.owned.filter((o) => o.watchId === w.id).length : 0;
  const img = w ? imageFor(w.id) : null;

  return (
    <Sheet
      open={!!w}
      onClose={onClose}
      full
      title={w ? w.brand : ''}
      headerRight={
        owned ? (
          <button
            className="icon-btn"
            aria-label={owned.favorite ? 'Remove favorite' : 'Add favorite'}
            onClick={() => {
              haptic('select');
              toggleFavorite(owned.uid);
            }}
            style={{ color: owned.favorite ? 'var(--gold-hi)' : undefined }}
          >
            <Heart size={19} fill={owned.favorite ? 'currentColor' : 'none'} />
          </button>
        ) : null
      }
    >
      {w && (
        <div data-testid="watch-detail">
          <WatchImage watchId={w.id} className="detail-hero" eager />
          <div style={{ marginTop: 18 }}>
            <RarityTag rarity={w.rarity} />
            <h2 className="serif" style={{ fontWeight: 400, fontSize: 30, lineHeight: 1.1, margin: '8px 0 4px' }}>
              {w.model}
            </h2>
            <div className="muted small">
              Ref. {w.reference}
              {w.nickname ? ` · “${w.nickname}”` : ''}
            </div>
          </div>

          <div className="card" style={{ marginTop: 16 }}>
            <div className="row between">
              <div>
                <div className="stat-label">Simulated game price</div>
                <div className="num" style={{ fontSize: 28, fontWeight: 650, marginTop: 2 }}>
                  {money(priceOf(s, w.id))}
                </div>
              </div>
              <div className={`num ${changeOf(s, w.id) >= 0 ? 'pos' : 'neg'}`} style={{ fontWeight: 650 }}>
                {pct(changeOf(s, w.id))}
                <div className="tiny dim" style={{ textAlign: 'right', fontWeight: 400 }}>
                  20 ticks
                </div>
              </div>
            </div>
            <div style={{ marginTop: 12 }}>
              <PriceChart data={s.prices[w.id] ?? []} reference={w.marketValue} />
            </div>
          </div>

          <div className="card price-table" style={{ marginTop: 12, padding: '2px 16px' }}>
            <div className="pr">
              <span className="muted small">Original retail (approx.)</span>
              <span className="num">{w.retailPrice ? money(w.retailPrice) : '—'}</span>
            </div>
            <div className="pr">
              <span className="muted small">Est. secondary-market reference</span>
              <span className="num">{money(w.marketValue)}</span>
            </div>
            <div className="pr">
              <span className="muted small">Simulated in-game price</span>
              <span className="num gold">{money(priceOf(s, w.id))}</span>
            </div>
            <div className="pr">
              <span className="muted small">Reference date · confidence</span>
              <span className="small">
                {w.priceDate} · {w.priceConfidence}
              </span>
            </div>
          </div>
          <p className="credit" style={{ marginTop: 8 }}>
            {PRICE_SOURCE_NOTE}
          </p>

          {owned && (
            <div className="card" style={{ marginTop: 12 }}>
              <div className="eyebrow" style={{ marginBottom: 8 }}>
                Your piece
              </div>
              <div className="price-table">
                <div className="pr">
                  <span className="muted small">Vault number</span>
                  <span className="num small">{owned.serial}</span>
                </div>
                <div className="pr">
                  <span className="muted small">Acquired</span>
                  <span className="small">
                    {timeAgo(owned.acquiredAt)} · {owned.source}
                  </span>
                </div>
                <div className="pr">
                  <span className="muted small">Cost basis</span>
                  <span className="num small">{money(owned.cost)}</span>
                </div>
                <div className="pr">
                  <span className="muted small">Unrealised gain</span>
                  <span className={`num small ${priceOf(s, w.id) - owned.cost >= 0 ? 'pos' : 'neg'}`}>
                    {money(priceOf(s, w.id) - owned.cost, { sign: true })}
                  </span>
                </div>
                {copies > 1 && (
                  <div className="pr">
                    <span className="muted small">Copies owned</span>
                    <span className="num small">{copies}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {owned && mode === 'view' && (
            <div className="stack" style={{ marginTop: 14 }}>
              {listing ? (
                <div className="card row">
                  <Tag size={18} className="gold" />
                  <div className="grow">
                    <div style={{ fontWeight: 600 }}>Listed for {money(listing.price)}</div>
                    <div className="tiny dim">Collectors are considering it · {timeAgo(listing.listedAt)}</div>
                  </div>
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      unlist(owned.uid);
                      haptic('tap');
                      notify('Listing removed', undefined, 'info');
                    }}
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <div className="action-bar">
                  <button
                    className="btn btn-ghost"
                    onClick={() => {
                      setAsk(String(Math.round(priceOf(s, w.id) * 1.05)));
                      setMode('list');
                    }}
                  >
                    <Tag size={17} /> List
                  </button>
                  <button className="btn btn-ghost" onClick={() => setMode('sell')} data-testid="detail-sell">
                    Sell now
                  </button>
                </div>
              )}
              <div className="action-bar">
                <button
                  className="btn btn-ghost"
                  disabled={!!listing}
                  onClick={() => {
                    if (onDisplay) {
                      setDisplay(s.display.indexOf(owned.uid), null);
                      notify('Removed from showroom', undefined, 'info');
                      return;
                    }
                    let slot = s.display.indexOf(null);
                    if (slot < 0) {
                      // Replace the least valuable displayed watch.
                      let low = Infinity;
                      s.display.forEach((u, i) => {
                        const o = s.owned.find((x) => x.uid === u);
                        const v = o ? priceOf(s, o.watchId) : 0;
                        if (v < low) {
                          low = v;
                          slot = i;
                        }
                      });
                    }
                    const r = setDisplay(slot, owned.uid);
                    if (r.ok) {
                      haptic('success');
                      notify('Placed in your showroom', `Case ${slot + 1}`, 'good');
                    } else notify('Cannot display', r.error, 'bad');
                  }}
                >
                  <Gem size={17} /> {onDisplay ? 'Undisplay' : 'Display'}
                </button>
                <button className="btn btn-ghost" disabled={!!listing} onClick={() => ui.startTrade(owned.uid)}>
                  <ArrowLeftRight size={17} /> Trade
                </button>
              </div>
            </div>
          )}

          {owned && mode === 'sell' && (
            <div className="card" style={{ marginTop: 14 }}>
              <div style={{ fontWeight: 650, fontSize: 17 }}>Sell to the house dealer?</div>
              <p className="small muted" style={{ margin: '6px 0 14px' }}>
                Instant sale at {Math.round(ECONOMY.instantSellRate * 100)}% of the simulated market price. List it on the market to ask
                more.
              </p>
              <div className="row between" style={{ marginBottom: 14 }}>
                <span className="muted">You receive</span>
                <span className="num" style={{ fontSize: 22, fontWeight: 700 }}>
                  {money(instantSellValue(s, w.id))}
                </span>
              </div>
              <div className="action-bar">
                <button className="btn btn-ghost" onClick={() => setMode('view')}>
                  Cancel
                </button>
                <button
                  className="btn btn-gold"
                  data-testid="confirm-sell"
                  onClick={() => {
                    const r = quickSell([owned.uid]);
                    if (r.ok) {
                      sfx.coin();
                      haptic('success');
                      notify('Sold', `${w.model} · +${money(r.total)}`, 'good');
                      onClose();
                    } else notify('Could not sell', r.error, 'bad');
                  }}
                >
                  Confirm sale
                </button>
              </div>
            </div>
          )}

          {owned && mode === 'list' && (
            <div className="card" style={{ marginTop: 14 }}>
              <div style={{ fontWeight: 650, fontSize: 17 }}>List on the market</div>
              <p className="small muted" style={{ margin: '6px 0 14px' }}>
                NPC collectors browse listings every market tick. Closer to market price sells faster; favorite brands sell quicker.
              </p>
              <label className="field">
                <span className="muted">$</span>
                <input
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={ask}
                  onChange={(e) => setAsk(e.target.value.replace(/[^0-9]/g, ''))}
                  aria-label="Asking price"
                />
              </label>
              <div className="chips" style={{ margin: '10px 0 0', padding: 0 }}>
                {[0.95, 1, 1.05, 1.1, 1.2].map((m) => (
                  <button key={m} className="chip" onClick={() => setAsk(String(Math.round(priceOf(s, w.id) * m)))}>
                    {m === 1 ? 'Market' : pct((m - 1) * 100, 0)}
                  </button>
                ))}
              </div>
              <div className="action-bar" style={{ marginTop: 14 }}>
                <button className="btn btn-ghost" onClick={() => setMode('view')}>
                  Cancel
                </button>
                <button
                  className="btn btn-gold"
                  onClick={() => {
                    const r = listWatch(owned.uid, Number(ask));
                    if (r.ok) {
                      haptic('success');
                      notify('Listed', `${w.model} at ${money(Number(ask))}`, 'good');
                      setMode('view');
                    } else notify('Could not list', r.error, 'bad');
                  }}
                >
                  List for {money(Number(ask) || 0, { compact: true })}
                </button>
              </div>
            </div>
          )}

          <div className="section" style={{ marginTop: 22 }}>
            <div className="eyebrow" style={{ marginBottom: 10 }}>
              Specifications
            </div>
            <div className="spec-grid">
              <div>
                <div className="k">Brand</div>
                <div className="v">{w.brand}</div>
              </div>
              <div>
                <div className="k">Reference</div>
                <div className="v">{w.reference}</div>
              </div>
              <div>
                <div className="k">Case</div>
                <div className="v">{w.caseMaterial}</div>
              </div>
              <div>
                <div className="k">Size</div>
                <div className="v">{w.caseSize}</div>
              </div>
              <div>
                <div className="k">Dial</div>
                <div className="v">{w.dial}</div>
              </div>
              <div>
                <div className="k">Movement</div>
                <div className="v">{w.movement}</div>
              </div>
              {w.production && (
                <div className="wide">
                  <div className="k">Production</div>
                  <div className="v">{w.production}</div>
                </div>
              )}
            </div>
            <p className="small muted" style={{ marginTop: 14, lineHeight: 1.55 }}>
              {w.description}
            </p>
          </div>

          <div className="divider" />
          {img ? (
            <p className="credit">
              Photograph: {img.author ?? 'Unknown'} · {img.license}
              {img.photoShows ? ` · Shows ${img.photoShows}` : ''} ·{' '}
              <a href={img.sourceUrl ?? '#'} target="_blank" rel="noreferrer">
                Wikimedia Commons
              </a>
              . Resized/cropped for the game.
            </p>
          ) : (
            <p className="credit">
              No freely licensed photograph of this exact model could be verified, so none is shown. See the image manifest for details.
            </p>
          )}
        </div>
      )}
    </Sheet>
  );
}
