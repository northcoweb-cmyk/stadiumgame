import { Crown, Flame, Handshake, Lock, Plus, RefreshCw, Search, ShoppingBag, Sparkles, Tag, TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CardView } from '@/components/cards/GradedSlab';
import { TradingCard } from '@/components/cards/TradingCard';
import { Chips, EmptyState, Money, PageHeader, Row, Screen, SectionTitle, Segmented, Sheet } from '@/components/common/ui';
import { GAME_CONFIG } from '@/config/gameConfig';
import { cardInfo, parallelName } from '@/data/cards/catalog';
import { PARALLELS, RARITY_META, RARITY_ORDER } from '@/data/cards/parallels';
import { useGame, useNow } from '@/hooks/useGame';
import { navigate, useRoute } from '@/hooks/useRoute';
import { cn } from '@/lib/cn';
import { LeagueLogo, TeamLogo } from '@/components/common/Logo';
import { money, timeAgo } from '@/lib/format';
import { buyerTotal, sellChance } from '@/services/marketplace';
import { cardValue, conditionFromQuality, trend } from '@/services/pricing';
import { game } from '@/store/actions';
import { useUi } from '@/store/uiStore';
import type { MarketListing, RarityTier, Sport } from '@/types';

type Tab = 'buy' | 'mine' | 'sales';
type Sort = 'recent' | 'price-asc' | 'price-desc' | 'deal' | 'value';

export function MarketScreen() {
  const now = useNow(1000);
  const { query } = useRoute();
  const listings = useGame((s) => s.market.listings);
  const sales = useGame((s) => s.market.sales);
  const lastTick = useGame((s) => s.market.lastTick);
  const level = useGame((s) => s.level);
  const cards = useGame((s) => s.cards);
  const [tab, setTab] = useState<Tab>('buy');
  const [q, setQ] = useState('');
  const [sport, setSport] = useState<'ALL' | Sport>('ALL');
  const [rarity, setRarity] = useState<'ALL' | RarityTier>('ALL');
  const [sort, setSort] = useState<Sort>('recent');
  const [maxPrice, setMaxPrice] = useState('');
  const [openId, setOpenId] = useState<string | null>(query.get('l'));
  const [picker, setPicker] = useState(false);

  const npc = useMemo(() => listings.filter((l) => !l.sellerIsPlayer), [listings]);
  const mine = useMemo(() => listings.filter((l) => l.sellerIsPlayer), [listings]);
  const regular = npc.filter((l) => !l.exclusive);
  const exclusive = npc.filter((l) => l.exclusive);
  const valueOf = (l: MarketListing) => cardValue(l.card, now);
  const minuteNow = Math.floor(now / 60_000);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    const mp = parseFloat(maxPrice);
    const out = regular.filter((l) => {
      const info = cardInfo(l.card.templateId);
      if (!info) return false;
      if (sport !== 'ALL' && info.player.sport !== sport) return false;
      if (rarity !== 'ALL' && PARALLELS[l.card.parallel].rarity !== rarity) return false;
      if (!Number.isNaN(mp) && l.price > mp) return false;
      if (t && !`${info.player.name} ${info.team.name} ${info.set.name}`.toLowerCase().includes(t)) return false;
      return true;
    });
    const nowMs = minuteNow * 60_000;
    return out.sort((a, b) => {
      switch (sort) {
        case 'price-asc': return a.price - b.price;
        case 'price-desc': return b.price - a.price;
        case 'value': return cardValue(b.card, nowMs) - cardValue(a.card, nowMs);
        case 'deal': return a.price / cardValue(a.card, nowMs) - b.price / cardValue(b.card, nowMs);
        default: return b.listedAt - a.listedAt;
      }
    });
  }, [regular, q, sport, rarity, sort, maxPrice, minuteNow]);

  const featured = useMemo(() => [...regular].sort((a, b) => cardValue(b.card, minuteNow * 60_000) - cardValue(a.card, minuteNow * 60_000)).slice(0, 6), [regular, minuteNow]);
  const trending = useMemo(() => [...regular].sort((a, b) => trend(b.card.templateId, 4, minuteNow * 60_000) - trend(a.card.templateId, 4, minuteNow * 60_000)).slice(0, 6), [regular, minuteNow]);
  const nextTick = Math.max(0, Math.ceil((lastTick + GAME_CONFIG.market.tickSeconds * 1000 - now) / 1000));
  const open = listings.find((l) => l.id === openId) ?? null;

  return (
    <Screen>
      <PageHeader
        title="Marketplace"
        subtitle={`${regular.length} NPC listings · update in ${nextTick}s`}
        right={
          <button className="btn btn-sm btn-secondary" onClick={() => navigate('/trading')}>
            <Handshake size={15} /> Trade
          </button>
        }
      />
      <Segmented value={tab} onChange={setTab} options={[{ value: 'buy', label: 'Buy' }, { value: 'mine', label: `My listings${mine.length ? ` (${mine.length})` : ''}` }, { value: 'sales', label: 'Sales' }]} />

      {tab === 'buy' && (
        <>
          <SectionTitle title="Featured" icon={Crown} />
          <div className="scroll-x">
            {featured.map((l) => <ListingTile key={l.id} l={l} now={now} onClick={() => setOpenId(l.id)} />)}
          </div>
          <SectionTitle title="Trending" icon={Flame} />
          <div className="scroll-x">
            {trending.map((l) => <ListingTile key={l.id} l={l} now={now} onClick={() => setOpenId(l.id)} showTrend />)}
          </div>

          <SectionTitle title="Vault Exclusives" icon={Sparkles} />
          {level >= GAME_CONFIG.market.exclusiveLevel ? (
            exclusive.length ? (
              <div className="scroll-x">{exclusive.map((l) => <ListingTile key={l.id} l={l} now={now} onClick={() => setOpenId(l.id)} />)}</div>
            ) : (
              <div className="panel p-4 text-[13px] text-ink-400">Restocking exclusive inventory…</div>
            )
          ) : (
            <div className="panel flex items-center gap-3 p-4">
              <Lock size={18} className="text-ink-300" />
              <div className="text-[13px] text-ink-300">Premium graded hits and low serials. Unlocks at collector level {GAME_CONFIG.market.exclusiveLevel}.</div>
            </div>
          )}

          <SectionTitle title="All Listings" icon={ShoppingBag} />
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
            <input className="input pl-10" placeholder="Search players, teams, sets" value={q} onChange={(e) => setQ(e.target.value)} type="search" />
          </div>
          <div className="mt-2.5">
            <Chips value={sport} onChange={setSport} options={[{ value: 'ALL', label: 'All' }, { value: 'NBA', label: 'NBA', icon: <LeagueLogo sport="NBA" size={15} /> }, { value: 'NFL', label: 'NFL', icon: <LeagueLogo sport="NFL" size={15} /> }, { value: 'MLB', label: 'MLB', icon: <LeagueLogo sport="MLB" size={15} /> }, { value: 'NHL', label: 'NHL', icon: <LeagueLogo sport="NHL" size={15} /> }]} />
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            <select className="input h-10 text-[13px]" value={rarity} onChange={(e) => setRarity(e.target.value as 'ALL' | RarityTier)} aria-label="Rarity">
              <option value="ALL">Any rarity</option>
              {RARITY_ORDER.map((r) => <option key={r} value={r}>{RARITY_META[r].label}</option>)}
            </select>
            <select className="input h-10 text-[13px]" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort">
              <option value="recent">Newest</option>
              <option value="deal">Best deals</option>
              <option value="price-asc">Price ↑</option>
              <option value="price-desc">Price ↓</option>
              <option value="value">Most valuable</option>
            </select>
            <input className="input h-10 text-[13px]" inputMode="decimal" placeholder="Max $" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value.replace(/[^\d.]/g, ''))} aria-label="Maximum price" />
          </div>
          <div className="panel mt-3 divide-y divide-white/[0.05]">
            {filtered.map((l) => <ListingRow key={l.id} l={l} value={valueOf(l)} now={now} onClick={() => setOpenId(l.id)} />)}
            {filtered.length === 0 && <div className="p-5 text-center text-[13px] text-ink-400">No listings match your filters.</div>}
          </div>
          <p className="mt-3 text-center text-[11px] text-ink-400">All sellers and buyers are simulated NPC collectors. Listings refresh as the market ticks.</p>
        </>
      )}

      {tab === 'mine' && (
        <div className="mt-4">
          <button className="btn btn-primary w-full" onClick={() => setPicker(true)} disabled={cards.length === 0}>
            <Plus size={16} /> List a card for sale
          </button>
          <div className="mt-2 text-center text-[11.5px] text-ink-400">{GAME_CONFIG.marketplaceFee * 100}% marketplace fee on sales · NPC buyers check listings every {GAME_CONFIG.market.tickSeconds}s</div>
          {mine.length === 0 ? (
            <div className="mt-4"><EmptyState icon={Tag} title="No active listings" body="List cards at a fair price and simulated buyers will snap them up. Price below market value to sell faster." /></div>
          ) : (
            <div className="panel mt-4 divide-y divide-white/[0.05]">
              {mine.map((l) => {
                const v = valueOf(l);
                const ch = sellChance(l.price, v);
                return (
                  <div key={l.id} className="flex items-center gap-3 p-3">
                    <button className="w-[42px] shrink-0" onClick={() => navigate(`/card/${l.card.uid}`)}><TradingCard card={l.card} detail={false} glow={false} /></button>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13.5px] font-semibold text-white">{cardInfo(l.card.templateId)?.player.name}</div>
                      <div className="text-[12px] text-ink-300">Value {money(v)} · {Math.round(ch * 100)}%/tick</div>
                      <div className="text-[11px] text-ink-400">Listed {timeAgo(l.listedAt, now)}</div>
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      <div className="num text-[14px] font-bold text-gold-light">{money(l.price)}</div>
                      <button className="text-[12px] font-medium text-loss" onClick={() => game.delist(l.id)}>Remove</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'sales' && (
        <div className="mt-4">
          <div className="mb-2 flex items-center gap-2 text-[12.5px] text-ink-300"><RefreshCw size={13} /> Marketplace history (simulated)</div>
          <div className="panel divide-y divide-white/[0.05]">
            {sales.slice(0, 60).map((s) => {
              const info = cardInfo(s.templateId);
              if (!info) return null;
              const mineSale = s.buyer === 'You' || s.seller === 'You';
              return (
                <div key={s.id} className={cn('flex items-center gap-3 px-3.5 py-2.5', mineSale && 'bg-gold/[0.06]')}>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-semibold text-white">{info.player.name} · {parallelName(info.set.id, s.parallel, info.player.id)}{s.grade ? ` · CVG ${s.grade}` : ''}</div>
                    <div className="truncate text-[11.5px] text-ink-400">{s.seller} → {s.buyer} · {timeAgo(s.ts, now)}</div>
                  </div>
                  <div className="num text-[13px] font-semibold text-ink-100">{money(s.price)}</div>
                </div>
              );
            })}
            {sales.length === 0 && <div className="p-5 text-center text-[13px] text-ink-400">No sales recorded yet.</div>}
          </div>
        </div>
      )}

      <ListingSheet listing={open} onClose={() => { setOpenId(null); if (query.get('l')) navigate('/market', { replace: true }); }} now={now} />

      <Sheet open={picker} onClose={() => setPicker(false)} title="Choose a card to list" tall>
        <div className="grid grid-cols-3 gap-2.5">
          {[...cards].sort((a, b) => cardValue(b, now) - cardValue(a, now)).slice(0, 90).map((c) => (
            <button key={c.uid} className="text-left" onClick={() => { setPicker(false); navigate(`/card/${c.uid}`); }}>
              <TradingCard card={c} detail={false} />
              <div className="mt-1 truncate text-[11px] font-semibold text-white">{cardInfo(c.templateId)?.player.name}</div>
              <div className="num text-[11px] text-gold-light">{money(cardValue(c, now), { compact: true })}</div>
            </button>
          ))}
        </div>
      </Sheet>
    </Screen>
  );
}

function dealLabel(price: number, value: number) {
  const r = price / value;
  if (r <= 0.97) return { text: 'Great deal', cls: 'bg-gain/15 text-gain' };
  if (r <= 1.08) return { text: 'Fair price', cls: 'bg-white/[0.07] text-ink-200' };
  return { text: 'Above market', cls: 'bg-loss/15 text-[#ffb3b3]' };
}

function ListingTile({ l, now, onClick, showTrend }: { l: MarketListing; now: number; onClick: () => void; showTrend?: boolean }) {
  const info = cardInfo(l.card.templateId);
  if (!info) return null;
  const t = trend(l.card.templateId, 4, now);
  return (
    <button onClick={onClick} className="w-[112px] shrink-0 text-left active:scale-[0.97]">
      <CardView card={l.card} size="sm" />
      <div className="mt-1.5 truncate text-[12px] font-semibold text-white">{info.player.name}</div>
      <div className="flex items-center justify-between">
        <span className="num text-[12px] font-bold text-gold-light">{money(l.price, { compact: true })}</span>
        {showTrend && <span className={cn('num text-[11px] font-semibold', t >= 0 ? 'text-gain' : 'text-loss')}>{t >= 0 ? '+' : ''}{(t * 100).toFixed(1)}%</span>}
      </div>
    </button>
  );
}

function ListingRow({ l, value, now, onClick }: { l: MarketListing; value: number; now: number; onClick: () => void }) {
  const info = cardInfo(l.card.templateId);
  if (!info) return null;
  const d = dealLabel(l.price, value);
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 p-3 text-left active:bg-white/[0.03]">
      <div className="w-[44px] shrink-0"><TradingCard card={l.card} detail={false} glow={false} /></div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <TeamLogo teamId={info.team.id} size={15} />
          <span className="truncate text-[13.5px] font-semibold text-white">{info.player.name}</span>
          {info.template.rookie && <span className="badge bg-loss/20 text-[#ffb3b3]">RC</span>}
        </div>
        <div className="truncate text-[12px] text-ink-300">{info.set.year} {info.set.brand} · {parallelName(info.set.id, l.card.parallel, info.player.id)}</div>
        <div className="mt-0.5 flex items-center gap-1.5 text-[11px]">
          <span className={cn('badge', d.cls)}>{d.text}</span>
          <span className="text-ink-400">{l.card.grade ? `CVG ${l.card.grade.grade}` : conditionFromQuality(l.card.quality)} · {timeAgo(l.listedAt, now)}</span>
        </div>
      </div>
      <div className="text-right">
        <div className="num text-[14px] font-bold text-white">{money(l.price)}</div>
        <div className="num text-[11px] text-ink-400">val {money(value, { compact: true })}</div>
      </div>
    </button>
  );
}

function ListingSheet({ listing, onClose, now }: { listing: MarketListing | null; onClose: () => void; now: number }) {
  const balance = useGame((s) => s.balance);
  const level = useGame((s) => s.level);
  const askConfirm = useUi((s) => s.askConfirm);
  const info = listing ? cardInfo(listing.card.templateId) : null;
  const value = listing ? cardValue(listing.card, now) : 0;
  const { premium, total } = listing ? buyerTotal(listing.price) : { premium: 0, total: 0 };
  const locked = !!listing?.exclusive && level < GAME_CONFIG.market.exclusiveLevel;
  const buy = () => {
    if (!listing || !info) return;
    askConfirm({
      title: 'Confirm purchase',
      body: `${info.player.name} — ${parallelName(info.set.id, listing.card.parallel, info.player.id)}\nTotal ${money(total)} (incl. ${money(premium)} buyer premium).`,
      confirmLabel: `Buy ${money(total, { compact: true })}`,
      onConfirm: () => {
        if (game.buyListing(listing.id)) onClose();
      },
    });
  };
  return (
    <Sheet
      open={!!listing}
      onClose={onClose}
      title={info?.player.name}
      footer={
        listing && !listing.sellerIsPlayer ? (
          <button className="btn btn-primary w-full" disabled={balance < total || locked} onClick={buy}>
            {locked ? `Unlocks at level ${GAME_CONFIG.market.exclusiveLevel}` : balance < total ? 'Insufficient balance' : `Buy now · ${money(total)}`}
          </button>
        ) : undefined
      }
    >
      {listing && info && (
        <>
          <div className="flex justify-center py-2">
            <div className={listing.card.grade ? 'w-[60%]' : 'w-[52%]'}><CardView card={listing.card} size="md" interactive animate /></div>
          </div>
          <div className="mt-2 text-center text-[12.5px] text-ink-300">{info.set.name} #{info.template.number}</div>
          <div className="mt-1 flex justify-center gap-1.5">
            <span className="badge" style={{ background: `${RARITY_META[PARALLELS[listing.card.parallel].rarity].color}22`, color: RARITY_META[PARALLELS[listing.card.parallel].rarity].color }}>{parallelName(info.set.id, listing.card.parallel, info.player.id)}</span>
            {info.template.rookie && <span className="badge bg-loss/20 text-[#ffb3b3]">Rookie</span>}
            {listing.exclusive && <span className="badge bg-gold/15 text-gold-light">Vault Exclusive</span>}
          </div>
          <div className="mt-4 divide-y divide-white/[0.05]">
            <Row label="Seller">{listing.seller} <span className="badge ml-1 bg-white/[0.08] text-ink-300">NPC</span></Row>
            <Row label="Condition">{listing.card.grade ? `Graded CVG ${listing.card.grade.grade} ${listing.card.grade.label}` : conditionFromQuality(listing.card.quality)}</Row>
            {listing.card.serial != null && <Row label="Serial">{listing.card.parallel === 'oneofone' ? '1/1' : `#${listing.card.serial}`}</Row>}
            <Row label="Estimated market value">{money(value)}</Row>
            <Row label="Asking price">{money(listing.price)}</Row>
            <Row label={`Buyer premium (${GAME_CONFIG.buyerPremium * 100}%)`}>{money(premium)}</Row>
            <Row label="Total">
              <span className="num font-bold text-gold-light">{money(total)}</span>
            </Row>
            <Row label="vs. market">
              <Money value={value - total} sign colored />
            </Row>
          </div>
          <button className="btn btn-ghost mt-2 w-full text-[13px]" onClick={() => { onClose(); navigate(`/template/${encodeURIComponent(listing.card.templateId)}`); }}>
            <TrendingUp size={15} /> Price history & parallels
          </button>
        </>
      )}
    </Sheet>
  );
}
