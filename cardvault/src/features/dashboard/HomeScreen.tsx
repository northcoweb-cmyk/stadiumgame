import { TeamLogo } from '@/components/common/Logo';
import { motion } from 'framer-motion';
import {
  Activity, Award, CalendarCheck, ChevronRight, Flame, Gem, Gift, Grid3x3, Handshake, Layers, Package, Sparkles, Star, TrendingUp, Trophy,
} from 'lucide-react';
import { useMemo } from 'react';
import { CardView } from '@/components/cards/GradedSlab';
import { TradingCard } from '@/components/cards/TradingCard';
import { Sparkline } from '@/components/common/Charts';
import { Money, ProgressBar, Screen, SectionTitle } from '@/components/common/ui';
import { PackArt } from '@/components/packs/PackArt';
import { ACHIEVEMENTS } from '@/data/achievements';
import { ALL_TEMPLATES, cardInfo } from '@/data/cards/catalog';
import { CHALLENGE_BY_ID } from '@/data/challenges';
import { PACKS } from '@/data/packs';
import { useGame, useNow, usePortfolio } from '@/hooks/useGame';
import { navigate } from '@/hooks/useRoute';
import { cn } from '@/lib/cn';
import { money, num, timeAgo } from '@/lib/format';
import { achievementCtx, levelProgress, levelTitle } from '@/services/progression';
import { challengeProgress, dailyRewardStatus, featuredPack, packPrice } from '@/services/daily';
import { cardValue, trend } from '@/services/pricing';
import { game } from '@/store/actions';
import { getState } from '@/store/gameStore';
import { useUi } from '@/store/uiStore';
import type { ActivityItem } from '@/types';

const ACT_ICON: Record<ActivityItem['icon'], typeof Package> = {
  pack: Package, rookie: Star, grade: Gem, sell: TrendingUp, buy: TrendingUp, trade: Handshake, level: Trophy, achievement: Award, set: Layers, reward: Gift, hit: Sparkles,
};

export function HomeScreen() {
  const now = useNow(15_000);
  const p = usePortfolio();
  const username = useGame((s) => s.profile.username);
  const xp = useGame((s) => s.xp);
  const packs = useGame((s) => s.packs.length);
  const cards = useGame((s) => s.cards);
  const lifetime = useGame((s) => s.lifetime);
  const activity = useGame((s) => s.activity);
  const snapshots = useGame((s) => s.snapshots);
  const daily = useGame((s) => s.daily);
  const listings = useGame((s) => s.market.listings);
  const offers = useGame((s) => s.tradeOffers.length);
  const gradingReady = useGame((s) => s.grading.filter((g) => !g.revealed && g.readyAt <= now).length);
  const achievements = useGame((s) => s.achievements);
  const level = useGame((s) => s.level);
  const balance = useGame((s) => s.balance);
  const setMoreOpen = useUi((s) => s.setMoreOpen);

  const lp = levelProgress(xp);
  const dailyStatus = dailyRewardStatus(getState(), now);
  const featured = featuredPack(now);

  const top = useMemo(() => [...cards].sort((a, b) => cardValue(b, now) - cardValue(a, now)).slice(0, 8), [cards, now]);
  const trending = useMemo(
    () => ALL_TEMPLATES.map((t) => ({ t, d: trend(t.id, 4, now) })).sort((a, b) => b.d - a.d).filter((x, i, arr) => arr.findIndex((y) => y.t.playerId === x.t.playerId) === i).slice(0, 8),
    [now],
  );
  const recommended = useMemo(() => PACKS.filter((pk) => pk.unlockLevel <= level && packPrice(pk, now) <= Math.max(balance, 50)).sort((a, b) => b.price - a.price).slice(0, 6), [level, balance, now]);
  const recentListings = useMemo(() => listings.filter((l) => !l.sellerIsPlayer).sort((a, b) => b.listedAt - a.listedAt).slice(0, 4), [listings]);
  const milestones = useMemo(() => {
    const ctx = achievementCtx(getState(), now);
    return ACHIEVEMENTS.filter((a) => !achievements[a.id])
      .map((a) => ({ a, pr: Math.min(1, a.progress(getState(), ctx) / a.target) }))
      .sort((x, y) => y.pr - x.pr)
      .slice(0, 3);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [achievements, cards, lifetime, now]);
  const spark = snapshots.slice(-30).map((s) => s.collection + s.balance);

  return (
    <Screen>
      {/* Top bar */}
      <header className="flex items-center gap-3 pb-4 pt-safe">
        <button onClick={() => navigate('/profile')} className="relative h-12 w-12 shrink-0" aria-label="Profile">
          <svg viewBox="0 0 48 48" className="absolute inset-0 -rotate-90">
            <circle cx="24" cy="24" r="22" fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="3" />
            <circle cx="24" cy="24" r="22" fill="none" stroke="#c8a961" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${lp.pct * 138.2} 138.2`} />
          </svg>
          <div className="absolute inset-[5px] flex items-center justify-center rounded-full bg-gradient-to-b from-ink-700 to-ink-850 text-[15px] font-bold text-white">
            {(username || 'C').slice(0, 1).toUpperCase()}
          </div>
          <span className="absolute -bottom-1 -right-1 rounded-md border border-ink-950 bg-gold px-1 text-[10px] font-black text-ink-950">{lp.level}</span>
        </button>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[17px] font-semibold text-white">{username}</div>
          <div className="text-[12.5px] text-ink-300">{levelTitle(lp.level)} · {num(lp.into)}/{num(lp.span)} XP</div>
        </div>
        <button onClick={() => setMoreOpen(true)} className="relative flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] active:scale-90" aria-label="More">
          <Grid3x3 size={19} className="text-ink-100" />
          {gradingReady + offers > 0 && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-gold ring-2 ring-ink-950" />}
        </button>
      </header>

      {/* Financial overview */}
      <motion.section className="panel-raised relative overflow-hidden p-5" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-gold/10 blur-3xl" />
        <div className="flex items-start justify-between">
          <div>
            <div className="label">Available balance</div>
            <div className="num mt-1 text-[34px] font-bold leading-none tracking-tight text-white">{money(p.balance)}</div>
            <div className="mt-2 flex items-center gap-1.5 text-[13px]">
              <span className="text-ink-300">Total P/L</span>
              <Money value={p.totalPL} sign colored className="font-semibold" />
            </div>
          </div>
          <div className="pt-1">
            <Sparkline points={spark.length > 1 ? spark : [0, 0]} color={p.totalPL >= 0 ? '#4fbf8a' : '#e06a6a'} width={86} height={36} />
          </div>
        </div>
        <div className="divider my-4" />
        <div className="grid grid-cols-3 gap-y-4">
          <Metric label="Collection" value={money(p.value, { compact: true })} />
          <Metric label="Invested" value={money(p.cost, { compact: true })} />
          <Metric label="Unrealized" value={money(p.unrealized, { compact: true, sign: true })} color={p.unrealized > 0.004 ? 'text-gain' : p.unrealized < -0.004 ? 'text-loss' : undefined} />
          <Metric label="Cards" value={num(cards.length)} />
          <Metric label="Packs opened" value={num(lifetime.packsOpened)} />
          <Metric label="Net worth" value={money(p.netWorth, { compact: true })} />
        </div>
      </motion.section>

      {/* Quick actions */}
      <div className="mt-3 grid grid-cols-3 gap-2.5">
        <QuickAction icon={Package} label="Unopened" value={packs} onClick={() => navigate('/rip')} highlight={packs > 0} />
        <QuickAction icon={Gem} label="Grades ready" value={gradingReady} onClick={() => navigate('/grading')} highlight={gradingReady > 0} />
        <QuickAction icon={Handshake} label="Trade offers" value={offers} onClick={() => navigate('/trading')} highlight={offers > 0} />
      </div>

      {/* Daily */}
      <SectionTitle title="Daily" icon={CalendarCheck} />
      <div className="panel p-4">
        <div className="flex items-center gap-3">
          <div className={cn('flex h-11 w-11 items-center justify-center rounded-xl', dailyStatus.claimedToday ? 'bg-white/[0.05]' : 'bg-gold/15')}>
            <Gift size={20} className={dailyStatus.claimedToday ? 'text-ink-300' : 'text-gold-light'} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[14.5px] font-semibold text-white">{dailyStatus.claimedToday ? 'Daily reward collected' : `Day ${dailyStatus.nextStreak} login reward`}</div>
            <div className="text-[12.5px] text-ink-300">{dailyStatus.claimedToday ? `${dailyStatus.streak}-day streak · come back tomorrow` : `${money(dailyStatus.amount, { whole: true })} is waiting for you`}</div>
          </div>
          <button className="btn btn-primary btn-sm" disabled={dailyStatus.claimedToday} onClick={() => game.claimDaily()}>
            {dailyStatus.claimedToday ? 'Claimed' : 'Claim'}
          </button>
        </div>
        <div className="divider my-3.5" />
        <div className="space-y-3">
          {daily.challenges.map((c) => {
            const def = CHALLENGE_BY_ID[c.id];
            if (!def) return null;
            const prog = challengeProgress(getState(), c.id);
            const done = prog >= def.target;
            return (
              <div key={c.id} className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between text-[13.5px]">
                    <span className={cn('font-medium', c.claimed ? 'text-ink-400 line-through' : 'text-ink-100')}>{def.title}</span>
                    <span className="num text-ink-300">{prog}/{def.target}</span>
                  </div>
                  <ProgressBar value={prog / def.target} className="mt-1.5" gold={done} />
                </div>
                <button className={cn('btn btn-sm w-[86px]', done && !c.claimed ? 'btn-primary' : 'btn-secondary')} disabled={!done || c.claimed} onClick={() => game.claimChallenge(c.id)}>
                  {c.claimed ? 'Done' : money(def.rewardCash, { whole: true })}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Featured release */}
      <SectionTitle title="Featured Release" icon={Flame} action="Shop" onAction={() => navigate('/shop')} />
      <button onClick={() => navigate(`/shop/${featured.id}`)} className="panel-raised flex w-full items-center gap-4 overflow-hidden p-4 text-left active:scale-[0.99]">
        <div className="w-[92px] shrink-0 drop-shadow-2xl">
          <PackArt pack={featured} />
        </div>
        <div className="min-w-0 flex-1">
          <span className="badge bg-gold/15 text-gold-light">This week · 10% off</span>
          <div className="mt-1.5 text-[17px] font-semibold leading-tight text-white">{featured.name}</div>
          <div className="mt-1 line-clamp-2 text-[12.5px] text-ink-300">{featured.description}</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="num text-[17px] font-bold text-gold-light">{money(packPrice(featured, now))}</span>
            <span className="num text-[12.5px] text-ink-400 line-through">{money(featured.price)}</span>
          </div>
        </div>
      </button>

      {/* Recommended packs */}
      {recommended.length > 0 && (
        <>
          <SectionTitle title="Recommended Packs" icon={Package} action="All packs" onAction={() => navigate('/shop')} />
          <div className="scroll-x">
            {recommended.map((pk) => (
              <button key={pk.id} onClick={() => navigate(`/shop/${pk.id}`)} className="panel w-[128px] shrink-0 p-3 text-left active:scale-[0.97]">
                <div className="mx-auto w-[84px]"><PackArt pack={pk} /></div>
                <div className="mt-2 line-clamp-2 h-[34px] text-[12.5px] font-semibold leading-tight text-white">{pk.name}</div>
                <div className="num mt-1 text-[13px] font-bold text-gold-light">{money(packPrice(pk, now), { whole: true })}</div>
              </button>
            ))}
          </div>
        </>
      )}

      {/* Collection highlights */}
      <SectionTitle title="Collection Highlights" icon={Star} action={top.length ? 'Vault' : undefined} onAction={() => navigate('/collection')} />
      {top.length === 0 ? (
        <button onClick={() => navigate('/shop')} className="panel flex w-full items-center gap-4 p-4 text-left">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/[0.05]"><Package size={22} className="text-silver" /></div>
          <div className="flex-1">
            <div className="text-[14.5px] font-semibold text-white">Your vault is empty</div>
            <div className="text-[12.5px] text-ink-300">Buy your first pack to start collecting.</div>
          </div>
          <ChevronRight size={18} className="text-ink-400" />
        </button>
      ) : (
        <div className="scroll-x">
          {top.map((c) => (
            <button key={c.uid} onClick={() => navigate(`/card/${c.uid}`)} className="w-[118px] shrink-0 text-left active:scale-[0.97]">
              <CardView card={c} size="sm" />
              <div className="mt-1.5 truncate text-[12px] font-semibold text-white">{cardInfo(c.templateId)?.player.name}</div>
              <div className="num text-[12px] font-semibold text-gold-light">{money(cardValue(c, now))}</div>
            </button>
          ))}
        </div>
      )}

      {/* Popular / trending players */}
      <SectionTitle title="Trending Players" icon={TrendingUp} action="Market" onAction={() => navigate('/market')} />
      <div className="scroll-x">
        {trending.map(({ t, d }) => {
          const info = cardInfo(t.id)!;
          return (
            <button key={t.id} onClick={() => navigate(`/template/${encodeURIComponent(t.id)}`)} className="panel flex w-[200px] shrink-0 items-center gap-3 p-2.5 text-left active:scale-[0.98]">
              <div className="w-[46px] shrink-0">
                <TradingCard card={{ templateId: t.id, parallel: 'base', serial: null }} detail={false} glow={false} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5"><TeamLogo teamId={info.team.id} size={14} /><span className="truncate text-[13px] font-semibold text-white">{info.player.name}</span></div>
                <div className="truncate text-[11.5px] text-ink-300">{info.set.year} {info.set.brand}</div>
                <div className={cn('num text-[12px] font-bold', d >= 0 ? 'text-gain' : 'text-loss')}>{d >= 0 ? '▲' : '▼'} {(Math.abs(d) * 100).toFixed(1)}% · 24h</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* New releases */}
      <SectionTitle title="New Releases" icon={Sparkles} action="All sets" onAction={() => navigate('/sets')} />
      <div className="scroll-x">
        {['prizm-bk-24', 'prizm-fb-24', 'optic-fb-24', 'bowman-bb-24', 'heritage-bb-24', 'select-fb-24'].map((sid) => {
          const t = ALL_TEMPLATES.find((x) => x.setId === sid && x.rookie) ?? ALL_TEMPLATES.find((x) => x.setId === sid)!;
          const info = cardInfo(t.id)!;
          return (
            <button key={sid} onClick={() => navigate(`/sets/${sid}`)} className="w-[104px] shrink-0 text-left active:scale-[0.97]">
              <TradingCard card={{ templateId: t.id, parallel: 'silver', serial: null }} detail={false} />
              <div className="mt-1.5 line-clamp-2 text-[11.5px] font-semibold leading-tight text-white">{info.set.name.replace(/^\d{4}(-\d{2})? /, '')}</div>
              <div className="text-[11px] text-ink-400">{info.set.year}</div>
            </button>
          );
        })}
      </div>

      {/* Market */}
      <SectionTitle title="Recently Listed" icon={TrendingUp} action="Marketplace" onAction={() => navigate('/market')} />
      <div className="panel divide-y divide-white/[0.05]">
        {recentListings.map((l) => {
          const info = cardInfo(l.card.templateId);
          if (!info) return null;
          return (
            <button key={l.id} onClick={() => navigate(`/market?l=${l.id}`)} className="flex w-full items-center gap-3 p-3 text-left active:bg-white/[0.03]">
              <div className="w-[38px] shrink-0"><TradingCard card={l.card} detail={false} glow={false} /></div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13.5px] font-semibold text-white">{info.player.name}</div>
                <div className="truncate text-[12px] text-ink-300">{info.set.year} {info.set.brand} · {l.card.grade ? `CVG ${l.card.grade.grade}` : 'Raw'}</div>
              </div>
              <div className="text-right">
                <div className="num text-[13.5px] font-bold text-white">{money(l.price)}</div>
                <div className="text-[11px] text-ink-400">{l.seller} · NPC</div>
              </div>
            </button>
          );
        })}
        {recentListings.length === 0 && <div className="p-4 text-[13px] text-ink-400">The market is restocking…</div>}
      </div>

      {/* Milestones */}
      <SectionTitle title="Next Milestones" icon={Trophy} action="All" onAction={() => navigate('/achievements')} />
      <div className="panel space-y-3.5 p-4">
        {milestones.map(({ a, pr }) => (
          <div key={a.id}>
            <div className="flex justify-between text-[13.5px]">
              <span className="font-medium text-white">{a.title}</span>
              <span className="num text-ink-300">{Math.round(pr * 100)}%</span>
            </div>
            <div className="mb-1.5 text-[12px] text-ink-400">{a.description}</div>
            <ProgressBar value={pr} gold />
          </div>
        ))}
        {milestones.length === 0 && <div className="text-[13px] text-ink-300">Every milestone complete. Legendary.</div>}
      </div>

      {/* Activity */}
      <SectionTitle title="Recent Activity" icon={Activity} />
      <div className="panel divide-y divide-white/[0.05]">
        {activity.slice(0, 12).map((a) => {
          const Icon = ACT_ICON[a.icon] ?? Activity;
          return (
            <div key={a.id} className="flex items-center gap-3 px-4 py-3">
              <div className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', a.icon === 'hit' || a.icon === 'achievement' || a.icon === 'level' ? 'bg-gold/15 text-gold-light' : 'bg-white/[0.05] text-silver')}>
                <Icon size={15} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13.5px] text-ink-100">{a.text}</div>
                <div className="text-[11.5px] text-ink-400">{timeAgo(a.ts, now)}</div>
              </div>
              {a.value != null && <div className="num text-[12.5px] font-semibold text-ink-200">{money(a.value, { compact: true })}</div>}
            </div>
          );
        })}
        {activity.length === 0 && <div className="px-4 py-5 text-[13px] text-ink-400">Your collecting story starts with your first pack.</div>}
      </div>
    </Screen>
  );
}

function Metric({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div>
      <div className="text-[11px] font-medium text-ink-300">{label}</div>
      <div className={cn('num mt-0.5 text-[15.5px] font-semibold', color ?? 'text-white')}>{value}</div>
    </div>
  );
}

function QuickAction({ icon: Icon, label, value, onClick, highlight }: { icon: typeof Package; label: string; value: number; onClick: () => void; highlight?: boolean }) {
  return (
    <button onClick={onClick} className={cn('panel flex flex-col items-start p-3 text-left active:scale-[0.97]', highlight && 'border-gold/30')}>
      <Icon size={18} className={highlight ? 'text-gold-light' : 'text-ink-300'} />
      <div className="num mt-2 text-[20px] font-bold leading-none text-white">{value}</div>
      <div className="mt-1 text-[11.5px] text-ink-300">{label}</div>
    </button>
  );
}
