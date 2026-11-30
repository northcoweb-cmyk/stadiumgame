import { Copy, Filter, Gem, Heart, LayoutGrid, Layers, List, Lock, Search, ShieldCheck, Star, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { create } from 'zustand';
import { CardView } from '@/components/cards/GradedSlab';
import { TradingCard } from '@/components/cards/TradingCard';
import { Chips, EmptyState, PageHeader, Screen, Sheet } from '@/components/common/ui';
import { ALL_SETS, cardInfo, parallelName } from '@/data/cards/catalog';
import { PARALLELS, RARITY_META, RARITY_ORDER } from '@/data/cards/parallels';
import { TEAM_BY_ID } from '@/data/players';
import { useGame, useNow } from '@/hooks/useGame';
import { navigate } from '@/hooks/useRoute';
import { cn } from '@/lib/cn';
import { LeagueLogo, TeamLogo } from '@/components/common/Logo';
import { money, num } from '@/lib/format';
import { cardLock, duplicateGroups } from '@/services/collection';
import { cardValue, conditionFromQuality, quickSellPrice } from '@/services/pricing';
import { game } from '@/store/actions';
import { getState } from '@/store/gameStore';
import { useUi } from '@/store/uiStore';
import type { Manufacturer, OwnedCard, RarityTier, Sport } from '@/types';

type SortKey = 'value-desc' | 'value-asc' | 'recent' | 'oldest' | 'name' | 'pl-desc' | 'serial';
interface Filters {
  q: string;
  sport: 'ALL' | Sport;
  sort: SortKey;
  view: 'grid' | 'list';
  rarity: RarityTier | 'ALL';
  setId: string;
  manufacturer: Manufacturer | 'ALL';
  year: string;
  team: string;
  rookie: boolean;
  graded: 'ALL' | 'graded' | 'raw';
  favorites: boolean;
  duplicates: boolean;
  minValue: string;
  maxValue: string;
}
const DEFAULT: Filters = { q: '', sport: 'ALL', sort: 'value-desc', view: 'grid', rarity: 'ALL', setId: 'ALL', manufacturer: 'ALL', year: 'ALL', team: 'ALL', rookie: false, graded: 'ALL', favorites: false, duplicates: false, minValue: '', maxValue: '' };

const useFilters = create<{ f: Filters; set: (p: Partial<Filters>) => void; reset: () => void }>((set) => ({
  f: DEFAULT,
  set: (p) => set((s) => ({ f: { ...s.f, ...p } })),
  reset: () => set((s) => ({ f: { ...DEFAULT, view: s.f.view, sort: s.f.sort } })),
}));

export function CollectionScreen() {
  const cards = useGame((s) => s.cards);
  const listings = useGame((s) => s.market.listings);
  const grading = useGame((s) => s.grading);
  const now = useNow(60_000);
  const { f, set, reset } = useFilters();
  const [filterOpen, setFilterOpen] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const askConfirm = useUi((s) => s.askConfirm);

  const dupUids = useMemo(() => {
    const out = new Set<string>();
    for (const g of duplicateGroups({ cards } as never)) {
      // keep the best copy, flag the rest
      const sorted = [...g].sort((a, b) => cardValue(b, now) - cardValue(a, now));
      sorted.slice(1).forEach((c) => out.add(c.uid));
    }
    return out;
  }, [cards, now]);

  const list = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    const min = parseFloat(f.minValue);
    const max = parseFloat(f.maxValue);
    let out = cards.filter((c) => {
      const info = cardInfo(c.templateId);
      if (!info) return false;
      if (f.sport !== 'ALL' && info.player.sport !== f.sport) return false;
      if (f.rarity !== 'ALL' && PARALLELS[c.parallel].rarity !== f.rarity) return false;
      if (f.setId !== 'ALL' && info.set.id !== f.setId) return false;
      if (f.manufacturer !== 'ALL' && info.set.manufacturer !== f.manufacturer) return false;
      if (f.year !== 'ALL' && info.set.year !== f.year) return false;
      if (f.team !== 'ALL' && info.team.id !== f.team) return false;
      if (f.rookie && !info.template.rookie) return false;
      if (f.graded === 'graded' && !c.grade) return false;
      if (f.graded === 'raw' && c.grade) return false;
      if (f.favorites && !c.favorite) return false;
      if (f.duplicates && !dupUids.has(c.uid)) return false;
      if (!Number.isNaN(min) || !Number.isNaN(max)) {
        const v = cardValue(c, now);
        if (!Number.isNaN(min) && v < min) return false;
        if (!Number.isNaN(max) && v > max) return false;
      }
      if (q) {
        const hay = `${info.player.name} ${info.team.city} ${info.team.name} ${info.set.name} ${parallelName(info.set.id, c.parallel, info.player.id)} ${info.template.number}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const val = (c: OwnedCard) => cardValue(c, now);
    out = [...out].sort((a, b) => {
      switch (f.sort) {
        case 'value-asc': return val(a) - val(b);
        case 'recent': return b.acquiredAt - a.acquiredAt;
        case 'oldest': return a.acquiredAt - b.acquiredAt;
        case 'name': return (cardInfo(a.templateId)?.player.name ?? '').localeCompare(cardInfo(b.templateId)?.player.name ?? '');
        case 'pl-desc': return val(b) - b.cost - (val(a) - a.cost);
        case 'serial': return (a.serial ?? 9999) - (b.serial ?? 9999);
        default: return val(b) - val(a);
      }
    });
    return out;
  }, [cards, f, now, dupUids]);

  const totalValue = list.reduce((a, c) => a + cardValue(c, now), 0);
  const activeFilters = [f.rarity !== 'ALL', f.setId !== 'ALL', f.manufacturer !== 'ALL', f.year !== 'ALL', f.team !== 'ALL', f.rookie, f.graded !== 'ALL', f.favorites, f.duplicates, !!f.minValue, !!f.maxValue].filter(Boolean).length;
  const teams = useMemo(() => [...new Set(cards.map((c) => cardInfo(c.templateId)?.team.id).filter(Boolean) as string[])].sort(), [cards]);
  const years = useMemo(() => [...new Set(ALL_SETS.map((s) => s.year))].sort().reverse(), []);

  const status = (c: OwnedCard) => {
    if (grading.some((g) => g.cardUid === c.uid && !g.revealed)) return 'grading';
    if (listings.some((l) => l.sellerIsPlayer && l.card.uid === c.uid)) return 'listed';
    return null;
  };

  const sellSelected = () => {
    const s = getState();
    const ok = selected.filter((u) => !cardLock(s, u));
    const total = ok.reduce((a, u) => a + quickSellPrice(s.cards.find((c) => c.uid === u)!), 0);
    askConfirm({
      title: `Quick sell ${ok.length} card${ok.length === 1 ? '' : 's'}?`,
      body: `You'll receive ${money(total)} instantly.${ok.length < selected.length ? `\n${selected.length - ok.length} locked card(s) will be skipped.` : ''}`,
      confirmLabel: 'Sell',
      danger: true,
      onConfirm: () => {
        game.quickSell(ok);
        setSelected([]);
        setSelecting(false);
      },
    });
  };

  return (
    <Screen>
      <PageHeader
        title="Collection Vault"
        subtitle={`${num(cards.length)} cards · ${money(cards.reduce((a, c) => a + cardValue(c, now), 0))}`}
        right={
          <div className="flex gap-2">
            <button aria-label="Toggle view" className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.05]" onClick={() => set({ view: f.view === 'grid' ? 'list' : 'grid' })}>
              {f.view === 'grid' ? <List size={18} /> : <LayoutGrid size={18} />}
            </button>
          </div>
        }
      />
      <div className="mb-3 grid grid-cols-4 gap-2">
        {[
          { to: '/sets', label: 'Sets', icon: Layers },
          { to: '/showcase', label: 'Showcase', icon: Star },
          { to: '/grading', label: 'Grading', icon: Gem },
          { to: '/wishlist', label: 'Wishlist', icon: Heart },
        ].map((l) => (
          <button key={l.to} onClick={() => navigate(l.to)} className="panel flex flex-col items-center gap-1 py-2.5 active:scale-95">
            <l.icon size={17} className="text-gold" />
            <span className="text-[11.5px] font-medium text-ink-200">{l.label}</span>
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
          <input className="input pl-10" placeholder="Search player, team, set…" value={f.q} onChange={(e) => set({ q: e.target.value })} type="search" enterKeyHint="search" />
          {f.q && (
            <button aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-ink-400" onClick={() => set({ q: '' })}>
              <X size={16} />
            </button>
          )}
        </div>
        <button className={cn('relative flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-ink-900', activeFilters && 'border-gold/50 text-gold-light')} onClick={() => setFilterOpen(true)} aria-label="Filters">
          <Filter size={18} />
          {activeFilters > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1 text-[11px] font-bold text-ink-950">{activeFilters}</span>}
        </button>
      </div>
      <div className="mt-3">
        <Chips value={f.sport} onChange={(v) => set({ sport: v })} options={[{ value: 'ALL', label: 'All sports' }, { value: 'NBA', label: 'Basketball', icon: <LeagueLogo sport="NBA" size={15} /> }, { value: 'NFL', label: 'Football', icon: <LeagueLogo sport="NFL" size={15} /> }, { value: 'MLB', label: 'Baseball', icon: <LeagueLogo sport="MLB" size={15} /> }, { value: 'NHL', label: 'Hockey', icon: <LeagueLogo sport="NHL" size={15} /> }]} />
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="text-[12.5px] text-ink-300">
          {list.length} shown · <span className="num text-ink-100">{money(totalValue, { compact: true })}</span>
        </div>
        <div className="flex items-center gap-2">
          <button className={cn('chip h-7 text-[12px]', f.duplicates && 'chip-active')} onClick={() => set({ duplicates: !f.duplicates })}>
            <Copy size={12} /> Dupes {dupUids.size > 0 && `(${dupUids.size})`}
          </button>
          <button className={cn('chip h-7 text-[12px]', selecting && 'chip-active')} onClick={() => { setSelecting(!selecting); setSelected([]); }}>
            {selecting ? 'Cancel' : 'Select'}
          </button>
        </div>
      </div>

      <div className="mt-3">
        {cards.length === 0 ? (
          <EmptyState icon={LayoutGrid} title="Your vault is empty" body="Rip packs or buy cards on the marketplace to start your collection." action={<button className="btn btn-primary" onClick={() => navigate('/shop')}>Shop packs</button>} />
        ) : list.length === 0 ? (
          <EmptyState icon={Search} title="No cards match" body="Try clearing some filters." action={<button className="btn btn-secondary" onClick={reset}>Reset filters</button>} />
        ) : f.view === 'grid' ? (
          <div className="grid grid-cols-3 gap-x-2.5 gap-y-4">
            {list.map((c) => {
              const info = cardInfo(c.templateId)!;
              const sel = selected.includes(c.uid);
              const st = status(c);
              return (
                <button
                  key={c.uid}
                  className="relative text-left active:scale-[0.97]"
                  onClick={() => (selecting ? setSelected(sel ? selected.filter((u) => u !== c.uid) : [...selected, c.uid]) : navigate(`/card/${c.uid}`))}
                >
                  <div className={cn('rounded-[9px] ring-2 transition', sel ? 'ring-gold' : 'ring-transparent')}>
                    <CardView card={c} size="sm" />
                  </div>
                  <div className="absolute left-1 top-1 flex gap-0.5">
                    {c.favorite && <span className="flex h-5 w-5 items-center justify-center rounded-full bg-black/70"><Heart size={11} className="fill-loss text-loss" /></span>}
                    {c.protected && <span className="flex h-5 w-5 items-center justify-center rounded-full bg-black/70"><ShieldCheck size={11} className="text-gain" /></span>}
                  </div>
                  {st && <span className="badge absolute right-1 top-1 bg-black/80 text-[9px] text-gold-light">{st}</span>}
                  <div className="mt-1.5 truncate text-[11.5px] font-semibold text-white">{info.player.name}</div>
                  <div className="num text-[11.5px] font-semibold text-gold-light">{money(cardValue(c, now), { compact: true })}</div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="panel divide-y divide-white/[0.05]">
            {list.map((c) => {
              const info = cardInfo(c.templateId)!;
              const v = cardValue(c, now);
              const sel = selected.includes(c.uid);
              const st = status(c);
              return (
                <button key={c.uid} className={cn('flex w-full items-center gap-3 p-3 text-left', sel && 'bg-gold/10')} onClick={() => (selecting ? setSelected(sel ? selected.filter((u) => u !== c.uid) : [...selected, c.uid]) : navigate(`/card/${c.uid}`))}>
                  <div className="w-[46px] shrink-0"><TradingCard card={c} detail={false} glow={false} /></div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <TeamLogo teamId={info.team.id} size={16} />
                      <span className="truncate text-[14px] font-semibold text-white">{info.player.name}</span>
                      {info.template.rookie && <span className="badge bg-loss/20 text-[#ffb3b3]">RC</span>}
                      {c.protected && <Lock size={12} className="text-gain" />}
                    </div>
                    <div className="truncate text-[12px] text-ink-300">{info.set.year} {info.set.brand} #{info.template.number}</div>
                    <div className="truncate text-[12px]" style={{ color: RARITY_META[PARALLELS[c.parallel].rarity].color }}>
                      {parallelName(info.set.id, c.parallel, info.player.id)}{c.serial != null && c.parallel !== 'oneofone' ? ` · #${c.serial}` : ''} · {c.grade ? `CVG ${c.grade.grade}` : conditionFromQuality(c.quality)}{st ? ` · ${st}` : ''}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="num text-[14px] font-bold text-white">{money(v)}</div>
                    <div className={cn('num text-[11.5px] font-semibold', v - c.cost >= 0 ? 'text-gain' : 'text-loss')}>{money(v - c.cost, { sign: true, compact: true })}</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {selecting && selected.length > 0 && (
        <div className="fixed inset-x-0 z-30 mx-auto max-w-[560px] px-4" style={{ bottom: 'calc(var(--nav-h) + max(var(--safe-bottom), 8px) + 14px)' }}>
          <div className="glass flex items-center gap-3 rounded-2xl p-3 shadow-2xl">
            <div className="flex-1 text-[13.5px] text-ink-100">{selected.length} selected</div>
            <button className="btn btn-sm btn-secondary" onClick={() => setSelected(list.filter((c) => dupUids.has(c.uid)).map((c) => c.uid))}>Select dupes</button>
            <button className="btn btn-sm btn-danger" onClick={sellSelected}>Quick sell</button>
          </div>
        </div>
      )}

      <Sheet
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filter & sort"
        footer={
          <div className="flex gap-2.5">
            <button className="btn btn-secondary flex-1" onClick={reset}>Reset</button>
            <button className="btn btn-primary flex-1" onClick={() => setFilterOpen(false)}>Show {list.length} cards</button>
          </div>
        }
      >
        <div className="space-y-4 pb-2">
          <Field label="Sort by">
            <select className="input" value={f.sort} onChange={(e) => set({ sort: e.target.value as SortKey })}>
              <option value="value-desc">Value: high to low</option>
              <option value="value-asc">Value: low to high</option>
              <option value="pl-desc">Profit / loss</option>
              <option value="recent">Recently acquired</option>
              <option value="oldest">Oldest first</option>
              <option value="name">Player name</option>
              <option value="serial">Lowest serial</option>
            </select>
          </Field>
          <Field label="Rarity">
            <div className="flex flex-wrap gap-2">
              {(['ALL', ...RARITY_ORDER] as const).map((r) => (
                <button key={r} className={cn('chip', f.rarity === r && 'chip-active')} onClick={() => set({ rarity: r })}>
                  {r === 'ALL' ? 'All' : RARITY_META[r].label}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Set">
            <select className="input" value={f.setId} onChange={(e) => set({ setId: e.target.value })}>
              <option value="ALL">All sets</option>
              {ALL_SETS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Manufacturer">
              <select className="input" value={f.manufacturer} onChange={(e) => set({ manufacturer: e.target.value as Manufacturer | 'ALL' })}>
                <option value="ALL">All</option>
                {(['Panini', 'Topps', 'Bowman', 'Upper Deck'] as const).map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </Field>
            <Field label="Year">
              <select className="input" value={f.year} onChange={(e) => set({ year: e.target.value })}>
                <option value="ALL">All</option>
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Team">
            <select className="input" value={f.team} onChange={(e) => set({ team: e.target.value })}>
              <option value="ALL">All teams</option>
              {teams.map((t) => <option key={t} value={t}>{TEAM_BY_ID[t] ? `${TEAM_BY_ID[t].city} ${TEAM_BY_ID[t].name}` : t}</option>)}
            </select>
          </Field>
          <Field label="Grading">
            <div className="flex gap-2">
              {(['ALL', 'graded', 'raw'] as const).map((g) => (
                <button key={g} className={cn('chip', f.graded === g && 'chip-active')} onClick={() => set({ graded: g })}>
                  {g === 'ALL' ? 'All' : g === 'graded' ? 'Graded' : 'Ungraded'}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Value range">
            <div className="flex items-center gap-2">
              <input className="input" inputMode="decimal" placeholder="Min $" value={f.minValue} onChange={(e) => set({ minValue: e.target.value.replace(/[^\d.]/g, '') })} />
              <span className="text-ink-400">–</span>
              <input className="input" inputMode="decimal" placeholder="Max $" value={f.maxValue} onChange={(e) => set({ maxValue: e.target.value.replace(/[^\d.]/g, '') })} />
            </div>
          </Field>
          <div className="flex flex-wrap gap-2">
            <button className={cn('chip', f.rookie && 'chip-active')} onClick={() => set({ rookie: !f.rookie })}>Rookies only</button>
            <button className={cn('chip', f.favorites && 'chip-active')} onClick={() => set({ favorites: !f.favorites })}>Favorites</button>
            <button className={cn('chip', f.duplicates && 'chip-active')} onClick={() => set({ duplicates: !f.duplicates })}>Duplicates</button>
          </div>
        </div>
      </Sheet>
    </Screen>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="label mb-1.5">{label}</div>
      {children}
    </div>
  );
}
