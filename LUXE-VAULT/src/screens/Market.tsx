import { motion } from 'framer-motion';
import { ArrowDownRight, ArrowLeftRight, ArrowUpRight, Check, Clock, Search, Store, Tag, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BRANDS, ECONOMY, NPCS, NPC_BY_ID, WATCHES, WATCH_BY_ID } from '../data/catalog';
import { PriceChart, Sparkline } from '../components/PriceChart';
import { TopBar } from '../components/TopBar';
import { WatchImage } from '../components/WatchImage';
import { EmptyState, RarityTag, Segmented, Sheet } from '../components/ui';
import { acceptCounter, buyListing, evaluateTrade, negotiate, proposeTrade, unlist } from '../lib/actions';
import { money, pct, timeAgo } from '../lib/format';
import { haptic } from '../lib/haptics';
import { brandIndex, changeOf, priceOf } from '../lib/market';
import { sfx } from '../lib/sound';
import { getState, notify, useGame } from '../lib/store';
import { useUI } from '../lib/ui-context';
import type { Npc, NpcListing } from '../lib/types';

type MTab = 'buy' | 'sell' | 'trade' | 'trends';

export const PERSONALITY: Record<Npc['personality'], string> = {
  shrewd: 'Shrewd negotiator',
  generous: 'Generous',
  impulsive: 'Impulsive',
  purist: 'Purist',
  hype: 'Hype chaser',
  patient: 'Patient collector',
};

export function initials(name: string) {
  return name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('');
}

export function Market() {
  const ui = useUI();
  const [tab, setTab] = useState<MTab>('buy');
  useEffect(() => {
    if (ui.sub && ['buy', 'sell', 'trade', 'trends'].includes(ui.sub)) {
      setTab(ui.sub as MTab);
      ui.clearSub();
    }
  }, [ui.sub]);
  return (
    <>
      <TopBar />
      <h1 className="page-title">Market</h1>
      <p className="page-sub">A simulated exchange of private collectors. Prices move every {ECONOMY.market.tickSeconds}s.</p>
      <Segmented<MTab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'buy', label: 'Buy' },
          { value: 'sell', label: 'Sell' },
          { value: 'trade', label: 'Trade' },
          { value: 'trends', label: 'Trends' },
        ]}
      />
      <div style={{ marginTop: 16 }}>
        {tab === 'buy' && <BuyTab />}
        {tab === 'sell' && <SellTab />}
        {tab === 'trade' && <TradeTab />}
        {tab === 'trends' && <TrendsTab />}
      </div>
    </>
  );
}

/* ---------------------------------- Buy ---------------------------------- */

function BuyTab() {
  const s = useGame();
  const [brand, setBrand] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const listings = s.npcListings.filter((l) => !brand || WATCH_BY_ID[l.watchId].brand === brand).sort((a, b) => b.listedAt - a.listedAt);
  const brands = BRANDS.filter((b) => s.npcListings.some((l) => WATCH_BY_ID[l.watchId].brand === b));
  return (
    <>
      <div className="chips">
        <button className={`chip ${!brand ? 'on' : ''}`} onClick={() => setBrand(null)}>
          All · {s.npcListings.length}
        </button>
        {brands.map((b) => (
          <button key={b} className={`chip ${brand === b ? 'on' : ''}`} onClick={() => setBrand(brand === b ? null : b)}>
            {b}
          </button>
        ))}
      </div>
      <div className="stack" style={{ marginTop: 12, gap: 10 }}>
        {listings.map((l) => {
          const w = WATCH_BY_ID[l.watchId];
          const mkt = priceOf(s, l.watchId);
          const diff = ((l.price - mkt) / mkt) * 100;
          const npc = NPC_BY_ID[l.npcId];
          return (
            <motion.button layout key={l.id} className="listing" onClick={() => (haptic('tap'), setOpen(l.id))} data-testid="npc-listing">
              <WatchImage watchId={l.watchId} thumb className="thumb" />
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="tiny muted ellipsis" style={{ letterSpacing: '.12em', textTransform: 'uppercase' }}>
                  {w.brand}
                </div>
                <div className="serif ellipsis" style={{ fontSize: 17 }}>
                  {w.model}
                </div>
                <div className="tiny dim ellipsis">
                  {npc.name} · {timeAgo(l.listedAt)}
                </div>
              </div>
              <div style={{ textAlign: 'right', flex: 'none' }}>
                <div className="num" style={{ fontWeight: 700 }}>
                  {money(l.price, { compact: true })}
                </div>
                <div className={`tiny num ${diff <= 0 ? 'pos' : 'neg'}`}>
                  {diff <= 0 ? '' : '+'}
                  {diff.toFixed(1)}% vs mkt
                </div>
                {l.counter && <div className="tiny gold">Counter {money(l.counter, { compact: true })}</div>}
              </div>
            </motion.button>
          );
        })}
      </div>
      <ListingSheet id={open} onClose={() => setOpen(null)} />
    </>
  );
}

function ListingSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const s = useGame();
  const ui = useUI();
  const l = id ? s.npcListings.find((x) => x.id === id) : undefined;
  const [offer, setOffer] = useState('');
  const [reply, setReply] = useState<{ text: string; tone: 'good' | 'bad' | 'info' } | null>(null);
  const [lastL, setLastL] = useState<NpcListing | null>(null);
  useEffect(() => {
    if (l) {
      setLastL(l);
    }
  }, [l]);
  useEffect(() => {
    setReply(null);
    const cur = id ? getState().npcListings.find((x) => x.id === id) : undefined;
    if (cur) setOffer(String(Math.round((cur.price * 0.9) / 10) * 10));
  }, [id]);
  const shown = l ?? lastL;
  const w = shown ? WATCH_BY_ID[shown.watchId] : null;
  const npc = shown ? NPC_BY_ID[shown.npcId] : null;
  const mkt = shown ? priceOf(s, shown.watchId) : 0;

  const doBuy = () => {
    if (!l) return;
    const r = buyListing(l.id);
    if (r.ok) {
      sfx.purchase();
      haptic('success');
      notify('Purchased', `${w!.model} · ${money(l.price)}`, 'good');
      onClose();
    } else {
      haptic('error');
      notify('Purchase failed', r.error, 'bad');
    }
  };

  return (
    <Sheet
      open={!!id}
      onClose={onClose}
      title={w ? w.model : ''}
      full
      footer={
        l ? (
          <button className="btn btn-gold btn-block" disabled={s.balance < l.price} onClick={doBuy} data-testid="buy-now">
            {s.balance < l.price ? 'Insufficient balance' : `Buy now · ${money(l.price)}`}
          </button>
        ) : undefined
      }
    >
      {shown && w && npc && (
        <>
          <button style={{ width: '100%' }} onClick={() => ui.openWatch({ watchId: w.id })} aria-label="View watch details">
            <WatchImage watchId={w.id} className="detail-hero" eager />
          </button>
          <div style={{ marginTop: 14 }}>
            <RarityTag rarity={w.rarity} />
            <div className="muted small" style={{ marginTop: 6 }}>
              {w.brand} · Ref. {w.reference}
            </div>
          </div>
          <div className="card price-table" style={{ marginTop: 14, padding: '2px 16px' }}>
            <div className="pr">
              <span className="muted">Asking price</span>
              <span className="num" style={{ fontWeight: 700, fontSize: 20 }}>
                {money(shown.price)}
              </span>
            </div>
            <div className="pr">
              <span className="muted">Simulated market</span>
              <span className="num">{money(mkt)}</span>
            </div>
            <div className="pr">
              <span className="muted">Your balance</span>
              <span className={`num ${s.balance < shown.price ? 'neg' : ''}`}>{money(s.balance)}</span>
            </div>
          </div>

          <div className="row" style={{ marginTop: 16 }}>
            <div className="avatar lg">{initials(npc.name)}</div>
            <div className="grow">
              <div style={{ fontWeight: 650 }}>{npc.name}</div>
              <div className="tiny muted">
                {npc.title} · {npc.city}
              </div>
              <div className="tiny gold">{PERSONALITY[npc.personality]}</div>
            </div>
            <div className="tiny dim" style={{ textAlign: 'right' }}>
              Patience
              <div className="row" style={{ gap: 3, justifyContent: 'flex-end', marginTop: 4 }}>
                {Array.from({ length: 4 }, (_, i) => (
                  <span
                    key={i}
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      background: i < (l?.patience ?? 0) ? 'var(--gold)' : 'rgba(255,255,255,.1)',
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
          {reply && (
            <motion.div className="bubble" style={{ marginTop: 12 }} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
              <span className={reply.tone === 'good' ? 'pos' : reply.tone === 'bad' ? 'neg' : ''}>{reply.text}</span>
            </motion.div>
          )}

          {l ? (
            <>
              {l.counter && (
                <div className="card row" style={{ marginTop: 12 }}>
                  <div className="grow">
                    <div className="small muted">Counter-offer</div>
                    <div className="num" style={{ fontWeight: 700, fontSize: 20 }}>
                      {money(l.counter)}
                    </div>
                  </div>
                  <button
                    className="btn btn-gold btn-sm"
                    disabled={s.balance < l.counter}
                    onClick={() => {
                      const r = acceptCounter(l.id);
                      if (r.ok) {
                        sfx.purchase();
                        haptic('success');
                        notify('Deal agreed', `${w.model} · ${money(l.counter!)}`, 'good');
                        onClose();
                      } else notify('Purchase failed', r.error, 'bad');
                    }}
                  >
                    Accept
                  </button>
                </div>
              )}
              <div className="eyebrow" style={{ margin: '20px 0 10px' }}>
                Make an offer
              </div>
              <div className="row" style={{ gap: 10 }}>
                <label className="field grow">
                  <span className="muted">$</span>
                  <input
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={offer}
                    onChange={(e) => setOffer(e.target.value.replace(/[^0-9]/g, ''))}
                    aria-label="Offer amount"
                  />
                </label>
                <button
                  className="btn btn-ghost"
                  onClick={() => {
                    const r = negotiate(l.id, Number(offer));
                    if (!r.ok) {
                      haptic('error');
                      setReply({ text: r.error, tone: 'bad' });
                      return;
                    }
                    if (r.outcome === 'accepted') {
                      sfx.purchase();
                      haptic('success');
                      notify('Offer accepted', `${w.model} · ${money(r.price)}`, 'good');
                      onClose();
                    } else if (r.outcome === 'countered') {
                      haptic('select');
                      setReply({ text: `“${r.message}” — counters at ${money(r.counter)}.`, tone: 'info' });
                    } else if (r.outcome === 'walked') {
                      haptic('error');
                      setReply({ text: r.message, tone: 'bad' });
                    } else {
                      haptic('error');
                      setReply({ text: `“${r.message}”`, tone: 'bad' });
                    }
                  }}
                >
                  Offer
                </button>
              </div>
              <div className="chips" style={{ margin: '10px 0 0', padding: 0 }}>
                {[0.8, 0.85, 0.9, 0.95].map((m) => (
                  <button key={m} className="chip" onClick={() => setOffer(String(Math.round((l.price * m) / 10) * 10))}>
                    {pct((m - 1) * 100, 0)}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p className="muted small" style={{ marginTop: 16 }}>
              This listing is no longer available.
            </p>
          )}
        </>
      )}
    </Sheet>
  );
}

/* ---------------------------------- Sell --------------------------------- */

function SellTab() {
  const s = useGame();
  const ui = useUI();
  const [pick, setPick] = useState(false);
  const listedSet = new Set(s.listings.map((l) => l.uid));
  const available = s.owned.filter((o) => !listedSet.has(o.uid)).sort((a, b) => priceOf(s, b.watchId) - priceOf(s, a.watchId));
  return (
    <>
      <div className="card row">
        <Store size={22} className="gold" />
        <div className="grow small muted">
          Listings sell to NPC collectors over time. Ask near market for a quick sale — or hold out for a premium.
        </div>
      </div>
      <div className="section-head" style={{ marginTop: 20 }}>
        <h2>Your listings</h2>
        <span className="small dim">
          {s.listings.length}/{ECONOMY.market.maxPlayerListings}
        </span>
      </div>
      {s.listings.length === 0 ? (
        <div className="card">
          <EmptyState icon={<Tag size={26} />} title="Nothing listed">
            <p className="small" style={{ margin: 0 }}>
              List a watch to let collectors make it theirs.
            </p>
          </EmptyState>
        </div>
      ) : (
        <div className="stack" style={{ gap: 10 }}>
          {s.listings.map((l) => {
            const o = s.owned.find((x) => x.uid === l.uid);
            if (!o) return null;
            const w = WATCH_BY_ID[o.watchId];
            const mkt = priceOf(s, o.watchId);
            const ratio = l.price / mkt;
            return (
              <div key={l.uid} className="listing">
                <button onClick={() => ui.openWatch({ uid: o.uid, watchId: o.watchId })}>
                  <WatchImage watchId={o.watchId} thumb className="thumb" />
                </button>
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="serif ellipsis" style={{ fontSize: 16 }}>
                    {w.model}
                  </div>
                  <div className="small num">
                    {money(l.price)}{' '}
                    <span className={ratio <= 1.02 ? 'pos' : ratio > 1.15 ? 'neg' : 'muted'}>({pct((ratio - 1) * 100)})</span>
                  </div>
                  <div className="tiny dim row" style={{ gap: 4 }}>
                    <Clock size={11} /> {timeAgo(l.listedAt)} ·{' '}
                    {ratio <= 1.02 ? 'Likely to sell soon' : ratio > 1.15 ? 'Ambitious' : 'Fair ask'}
                  </div>
                </div>
                <button
                  className="icon-btn"
                  aria-label="Remove listing"
                  onClick={() => {
                    unlist(l.uid);
                    haptic('tap');
                  }}
                >
                  <X size={18} />
                </button>
              </div>
            );
          })}
        </div>
      )}
      <button className="btn btn-gold btn-block" style={{ marginTop: 16 }} disabled={!available.length} onClick={() => setPick(true)}>
        <Tag size={17} /> List a watch
      </button>

      <Sheet open={pick} onClose={() => setPick(false)} title="Choose a watch to list">
        <div className="card" style={{ padding: '0 14px' }}>
          {available.map((o) => {
            const w = WATCH_BY_ID[o.watchId];
            return (
              <button
                key={o.uid}
                className="list-row"
                onClick={() => {
                  setPick(false);
                  ui.openWatch({ uid: o.uid, watchId: o.watchId });
                }}
              >
                <WatchImage watchId={o.watchId} thumb className="thumb" />
                <div className="grow">
                  <div className="serif ellipsis">{w.model}</div>
                  <div className="tiny muted">{w.brand}</div>
                </div>
                <span className="small num">{money(priceOf(s, o.watchId), { compact: true })}</span>
              </button>
            );
          })}
        </div>
      </Sheet>
    </>
  );
}

/* --------------------------------- Trade --------------------------------- */

function TradeTab() {
  const s = useGame();
  const ui = useUI();
  const [npcId, setNpcId] = useState<string | null>(null);
  const seed = ui.tradeSeed ? s.owned.find((o) => o.uid === ui.tradeSeed) : undefined;
  return (
    <>
      {seed && (
        <div className="card row" style={{ marginBottom: 14 }}>
          <WatchImage watchId={seed.watchId} thumb className="thumb" />
          <div className="grow small">
            Choose a collector to trade your <span className="gold">{WATCH_BY_ID[seed.watchId].model}</span> with.
          </div>
        </div>
      )}
      <div className="stack" style={{ gap: 10 }}>
        {NPCS.map((n) => {
          const coll = s.npcCollections[n.id] ?? [];
          const val = coll.reduce((t, id) => t + priceOf(s, id), 0);
          return (
            <button key={n.id} className="listing" onClick={() => (haptic('tap'), setNpcId(n.id))} data-testid="npc">
              <div className="avatar lg">{initials(n.name)}</div>
              <div className="grow" style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 650 }}>{n.name}</div>
                <div className="tiny muted ellipsis">
                  {n.title} · {n.city}
                </div>
                <div className="tiny gold ellipsis">
                  {PERSONALITY[n.personality]} · Loves {n.favoriteBrands.join(', ')}
                </div>
              </div>
              <div style={{ textAlign: 'right', flex: 'none' }}>
                <div className="small num">{coll.length} pieces</div>
                <div className="tiny dim num">{money(val, { compact: true })}</div>
              </div>
            </button>
          );
        })}
      </div>
      <TradeSheet npcId={npcId} seedUid={seed?.uid} onClose={() => setNpcId(null)} />
    </>
  );
}

function TradeSheet({ npcId, seedUid, onClose }: { npcId: string | null; seedUid?: string; onClose: () => void }) {
  const s = useGame();
  const [give, setGive] = useState<string[]>([]);
  const [get, setGet] = useState<string[]>([]);
  const [cash, setCash] = useState(0);
  const [reply, setReply] = useState<{ text: string; ok: boolean } | null>(null);
  useEffect(() => {
    setGive(seedUid ? [seedUid] : []);
    setGet([]);
    setCash(0);
    setReply(null);
  }, [npcId, seedUid]);
  const npc = npcId ? NPC_BY_ID[npcId] : null;
  const theirs = npcId ? (s.npcCollections[npcId] ?? []) : [];
  const listed = new Set(s.listings.map((l) => l.uid));
  const mine = s.owned.filter((o) => !listed.has(o.uid)).sort((a, b) => priceOf(s, b.watchId) - priceOf(s, a.watchId));
  const ev = npcId ? evaluateTrade(npcId, give, get, cash) : null;
  const toggle = (arr: string[], v: string, set: (a: string[]) => void, max: number) => {
    haptic('select');
    if (arr.includes(v)) set(arr.filter((x) => x !== v));
    else if (arr.length < max) set([...arr, v]);
  };
  const cashSteps = [-10000, -1000, -100, 100, 1000, 10000];

  return (
    <Sheet
      open={!!npc}
      onClose={onClose}
      title={npc ? `Trade · ${npc.name.split(' ')[0]}` : ''}
      full
      footer={
        npc ? (
          <button
            className="btn btn-gold btn-block"
            disabled={!get.length || (!give.length && cash <= 0)}
            data-testid="propose-trade"
            onClick={() => {
              const r = proposeTrade(npc.id, give, get, cash);
              if (!r.ok) {
                haptic('error');
                setReply({ text: r.error, ok: false });
                return;
              }
              setReply({ text: r.message, ok: r.accepted });
              if (r.accepted) {
                sfx.purchase();
                haptic('success');
                notify('Trade complete', `With ${npc.name}`, 'good');
                setGive([]);
                setGet([]);
                setCash(0);
              } else haptic('error');
            }}
          >
            <ArrowLeftRight size={18} /> Propose trade
          </button>
        ) : undefined
      }
    >
      {npc && (
        <>
          <div className="row">
            <div className="avatar lg">{initials(npc.name)}</div>
            <div className="grow">
              <div className="small">{npc.bio}</div>
              <div className="tiny gold" style={{ marginTop: 4 }}>
                {PERSONALITY[npc.personality]} · Budget {money(npc.budget, { compact: true })}
              </div>
            </div>
          </div>

          <div className="eyebrow" style={{ margin: '20px 0 10px' }}>
            Their collection · pick up to 2
          </div>
          <div className="grid-3">
            {theirs.map((id, i) => (
              <PickCard key={id + i} watchId={id} value={priceOf(s, id)} on={get.includes(id)} onClick={() => toggle(get, id, setGet, 2)} />
            ))}
          </div>

          <div className="eyebrow" style={{ margin: '20px 0 10px' }}>
            Your watches · pick up to 3
          </div>
          {mine.length === 0 ? (
            <p className="small muted">You have no tradeable watches. You can still offer cash.</p>
          ) : (
            <div className="grid-3">
              {mine.map((o) => (
                <PickCard
                  key={o.uid}
                  watchId={o.watchId}
                  value={priceOf(s, o.watchId)}
                  on={give.includes(o.uid)}
                  onClick={() => toggle(give, o.uid, setGive, 3)}
                />
              ))}
            </div>
          )}

          <div className="eyebrow" style={{ margin: '20px 0 10px' }}>
            Cash adjustment
          </div>
          <div className="card">
            <div className="row between">
              <span className="small muted">{cash > 0 ? 'You add' : cash < 0 ? 'They add' : 'No cash'}</span>
              <span className="num" style={{ fontWeight: 700, fontSize: 18 }}>
                {money(Math.abs(cash))}
              </span>
            </div>
            <div className="grid-3" style={{ marginTop: 10, gridTemplateColumns: 'repeat(6, 1fr)', gap: 6 }}>
              {cashSteps.map((d) => (
                <button
                  key={d}
                  className="chip"
                  style={{ justifyContent: 'center', padding: 0, fontSize: 12 }}
                  onClick={() => {
                    haptic('select');
                    setCash((c) => Math.max(-npc.budget, Math.min(s.balance, c + d)));
                  }}
                >
                  {d > 0 ? '+' : '−'}
                  {Math.abs(d) >= 1000 ? `${Math.abs(d) / 1000}K` : Math.abs(d)}
                </button>
              ))}
            </div>
            <div className="tiny dim" style={{ marginTop: 8 }}>
              + adds your cash to the offer · − asks them to add cash
            </div>
          </div>

          {ev && (
            <div className="card" style={{ marginTop: 14 }}>
              <div className="price-table">
                <div className="pr">
                  <span className="muted small">You give (market value)</span>
                  <span className="num">{money(ev.giveValue)}</span>
                </div>
                <div className="pr">
                  <span className="muted small">You receive (market value)</span>
                  <span className="num">{money(ev.getValue)}</span>
                </div>
                <div className="pr">
                  <span className="small">Value difference</span>
                  <span className={`num ${ev.difference >= 0 ? 'pos' : 'neg'}`} style={{ fontWeight: 700 }} data-testid="trade-diff">
                    {money(ev.difference, { sign: true })}
                  </span>
                </div>
              </div>
              <div className="small muted" style={{ margin: '12px 0 6px' }}>
                {npc.name.split(' ')[0]}'s interest
              </div>
              <div className="meter">
                <span
                  style={{
                    width: `${Math.min(100, (ev.interest / 1.5) * 100)}%`,
                    background: ev.accepted ? 'var(--pos)' : ev.interest > 0.9 ? 'var(--gold)' : 'var(--neg)',
                  }}
                />
                <span className="meter-mark" style={{ left: `${(1 / 1.5) * 100}%` }} />
              </div>
              {ev.reason && (
                <div className="tiny neg" style={{ marginTop: 6 }}>
                  {ev.reason}
                </div>
              )}
            </div>
          )}

          {reply && (
            <motion.div className="bubble" style={{ marginTop: 12 }} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
              <span className={reply.ok ? 'pos' : ''}>“{reply.text}”</span>
            </motion.div>
          )}
        </>
      )}
    </Sheet>
  );
}

function PickCard({ watchId, value, on, onClick }: { watchId: string; value: number; on: boolean; onClick: () => void }) {
  const w = WATCH_BY_ID[watchId];
  return (
    <button className={`pick ${on ? 'on' : ''}`} onClick={onClick} aria-pressed={on}>
      <span className="pick-check">{on && <Check size={15} />}</span>
      <WatchImage watchId={watchId} thumb />
      <div style={{ padding: '6px 8px 8px' }}>
        <div className="tiny ellipsis" style={{ fontWeight: 600 }}>
          {w.model}
        </div>
        <div className="tiny num muted">{money(value, { compact: true })}</div>
      </div>
    </button>
  );
}

/* --------------------------------- Trends -------------------------------- */

function TrendsTab() {
  const s = useGame();
  const ui = useUI();
  const [brand, setBrand] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const index = useMemo(() => brandIndex(s, brand), [s.prices, brand]);
  const movers = useMemo(() => WATCHES.map((w) => ({ w, c: changeOf(s, w.id) })).sort((a, b) => b.c - a.c), [s.prices]);
  const all = WATCHES.filter(
    (w) => (!brand || w.brand === brand) && `${w.brand} ${w.model} ${w.reference}`.toLowerCase().includes(q.trim().toLowerCase()),
  ).sort((a, b) => priceOf(s, b.id) - priceOf(s, a.id));
  const last = index[index.length - 1] ?? 100;
  const first = index[0] ?? 100;
  return (
    <>
      <div className="card">
        <div className="row between">
          <div>
            <div className="stat-label">{brand ?? 'Luxe Vault'} index</div>
            <div className="num" style={{ fontSize: 26, fontWeight: 650 }}>
              {last.toFixed(1)}
            </div>
          </div>
          <span className={`num ${last >= first ? 'pos' : 'neg'}`} style={{ fontWeight: 650 }}>
            {pct(((last - first) / first) * 100)}
          </span>
        </div>
        <div style={{ marginTop: 10 }}>
          <PriceChart data={index} format={(n) => n.toFixed(2)} />
        </div>
        <div className="tiny dim">100 = real-world reference values. Simulated — not live market data.</div>
      </div>
      <div className="chips" style={{ marginTop: 12 }}>
        <button className={`chip ${!brand ? 'on' : ''}`} onClick={() => setBrand(null)}>
          All brands
        </button>
        {BRANDS.map((b) => (
          <button key={b} className={`chip ${brand === b ? 'on' : ''}`} onClick={() => setBrand(brand === b ? null : b)}>
            {b}
          </button>
        ))}
      </div>

      <div className="grid-2" style={{ marginTop: 16 }}>
        <MoverList title="Top gainers" icon={<ArrowUpRight size={16} className="pos" />} items={movers.slice(0, 4)} />
        <MoverList title="Top decliners" icon={<ArrowDownRight size={16} className="neg" />} items={movers.slice(-4).reverse()} />
      </div>

      <div className="section-head" style={{ marginTop: 22 }}>
        <h2>Price guide</h2>
        <span className="small dim">{all.length} references</span>
      </div>
      <label className="field">
        <Search size={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the catalog" aria-label="Search catalog" />
      </label>
      <div className="card" style={{ padding: '0 14px', marginTop: 10 }}>
        {all.map((w) => (
          <button key={w.id} className="list-row" onClick={() => ui.openWatch({ watchId: w.id })}>
            <WatchImage watchId={w.id} thumb className="thumb" />
            <div className="grow" style={{ minWidth: 0 }}>
              <div className="tiny muted ellipsis" style={{ letterSpacing: '.12em', textTransform: 'uppercase' }}>
                {w.brand}
              </div>
              <div className="serif ellipsis" style={{ fontSize: 15 }}>
                {w.model}
              </div>
            </div>
            <Sparkline data={(s.prices[w.id] ?? []).slice(-24)} />
            <div style={{ textAlign: 'right', minWidth: 64 }}>
              <div className="small num" style={{ fontWeight: 650 }}>
                {money(priceOf(s, w.id), { compact: true })}
              </div>
              <div className={`tiny num ${changeOf(s, w.id) >= 0 ? 'pos' : 'neg'}`}>{pct(changeOf(s, w.id))}</div>
            </div>
          </button>
        ))}
      </div>
    </>
  );
}

function MoverList({ title, icon, items }: { title: string; icon: React.ReactNode; items: { w: (typeof WATCHES)[0]; c: number }[] }) {
  const ui = useUI();
  return (
    <div className="card" style={{ padding: '12px 12px 4px', minWidth: 0 }}>
      <div className="row small" style={{ gap: 6, fontWeight: 650 }}>
        {icon} {title}
      </div>
      {items.map(({ w, c }) => (
        <button
          key={w.id}
          className="row"
          style={{ width: '100%', padding: '8px 0', minHeight: 44 }}
          onClick={() => ui.openWatch({ watchId: w.id })}
        >
          <div className="grow tiny ellipsis" style={{ textAlign: 'left' }}>
            {w.model}
          </div>
          <span className={`tiny num ${c >= 0 ? 'pos' : 'neg'}`}>{pct(c)}</span>
        </button>
      ))}
    </div>
  );
}
