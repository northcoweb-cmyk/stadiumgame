import { BarChart3, Clock, PieChart, Trophy, Wallet } from 'lucide-react';
import { useMemo } from 'react';
import { TradingCard } from '@/components/cards/TradingCard';
import { BarList, LineChart } from '@/components/common/Charts';
import { Money, PageHeader, Row, Screen, SectionTitle, Stat } from '@/components/common/ui';
import { cardInfo, parallelName } from '@/data/cards/catalog';
import { useGame, useNow, usePortfolio } from '@/hooks/useGame';
import { navigate } from '@/hooks/useRoute';
import { money, num, shortDate } from '@/lib/format';
import { cardValue } from '@/services/pricing';
import type { Sport } from '@/types';

const SPORT_COLOR: Record<Sport, string> = { NBA: '#e56020', NFL: '#4fbf8a', MLB: '#7fb4ff', NHL: '#c9ced6' };

export function StatsScreen() {
  const now = useNow(60_000);
  const p = usePortfolio();
  const cards = useGame((s) => s.cards);
  const lifetime = useGame((s) => s.lifetime);
  const snapshots = useGame((s) => s.snapshots);
  const ledger = useGame((s) => s.ledger);

  const d = useMemo(() => {
    const bySport: Record<Sport, number> = { NBA: 0, NFL: 0, MLB: 0, NHL: 0 };
    const byPlayer = new Map<string, { n: number; v: number }>();
    let highest: (typeof cards)[number] | null = null;
    let highestV = 0;
    for (const c of cards) {
      const info = cardInfo(c.templateId);
      if (!info) continue;
      const v = cardValue(c, now);
      bySport[info.player.sport] += v;
      const e = byPlayer.get(info.player.name) ?? { n: 0, v: 0 };
      byPlayer.set(info.player.name, { n: e.n + 1, v: e.v + v });
      if (v > highestV) {
        highestV = v;
        highest = c;
      }
    }
    const topSport = (Object.entries(bySport) as [Sport, number][]).sort((a, b) => b[1] - a[1])[0];
    const topPlayer = [...byPlayer.entries()].sort((a, b) => b[1].n - a[1].n || b[1].v - a[1].v)[0];
    // Spending per day (packs, market, grading)
    const spend = new Map<string, number>();
    for (const t of ledger) {
      if (t.amount >= 0 || t.type === 'market-fee' || t.type === 'trade-cash') continue;
      const day = new Date(t.ts);
      day.setHours(12, 0, 0, 0);
      const k = String(day.getTime());
      spend.set(k, (spend.get(k) ?? 0) - t.amount);
    }
    const spendPoints = [...spend.entries()].map(([k, v]) => ({ ts: Number(k), value: v })).sort((a, b) => a.ts - b.ts).slice(-30);
    let cum = 0;
    const cumSpend = spendPoints.map((x) => ({ ts: x.ts, value: (cum += x.value) }));
    const graded = cards.filter((c) => c.grade).length;
    const gem = cards.filter((c) => c.grade?.grade === 10).length;
    const timeline = [...cards].sort((a, b) => b.acquiredAt - a.acquiredAt).slice(0, 12);
    return { bySport, topSport, topPlayer, highest, highestV, spendPoints, cumSpend, graded, gem, timeline };
  }, [cards, ledger, now]);

  const avgPack = lifetime.packsOpened ? lifetime.packValueTotal / lifetime.packsOpened : 0;
  const bestInfo = lifetime.bestPull ? cardInfo(lifetime.bestPull.templateId) : null;

  return (
    <Screen>
      <PageHeader title="Statistics" subtitle="Collection analytics" back />
      <div className="grid grid-cols-2 gap-2.5">
        <Stat label="Collection value">{money(p.value, { compact: true })}</Stat>
        <Stat label="Total invested">{money(lifetime.totalInvested, { compact: true })}</Stat>
        <Stat label="Realized P/L"><Money value={p.realized} sign colored compact /></Stat>
        <Stat label="Unrealized P/L"><Money value={p.unrealized} sign colored compact /></Stat>
        <Stat label="Cards owned">{num(cards.length)}</Stat>
        <Stat label="Packs opened">{num(lifetime.packsOpened)}</Stat>
        <Stat label="Avg. pack value">{money(avgPack, { compact: true })}</Stat>
        <Stat label="Lifetime earnings">{money(lifetime.lifetimeEarnings, { compact: true })}</Stat>
      </div>

      <SectionTitle title="Collection Value" icon={BarChart3} />
      <div className="panel p-4">
        <LineChart
          series={[
            { label: 'Collection', color: '#c8a961', points: snapshots.map((s) => ({ ts: s.ts, value: s.collection })), fill: true },
            { label: 'Cost basis', color: '#8a909b', points: snapshots.map((s) => ({ ts: s.ts, value: s.invested })) },
          ]}
          height={170}
        />
        <div className="mt-2 flex gap-4 text-[11.5px]">
          <span className="flex items-center gap-1.5 text-ink-300"><span className="h-2 w-2 rounded-full bg-gold" /> Collection value</span>
          <span className="flex items-center gap-1.5 text-ink-300"><span className="h-2 w-2 rounded-full bg-ink-300" /> Cost basis</span>
        </div>
      </div>

      <SectionTitle title="Spending History" icon={Wallet} />
      <div className="panel p-4">
        <LineChart series={[{ label: 'Cumulative spend', color: '#7fb4ff', points: d.cumSpend, fill: true }]} height={140} />
        <div className="mt-3 divide-y divide-white/[0.05]">
          <Row label="Packs">{money(lifetime.totalSpentPacks)}</Row>
          <Row label="Marketplace">{money(lifetime.totalSpentMarket)}</Row>
          <Row label="Grading">{money(lifetime.totalSpentGrading)}</Row>
          <Row label="Total sold (net)">{money(lifetime.totalSold)}</Row>
        </div>
      </div>

      <SectionTitle title="Value by Sport" icon={PieChart} />
      <div className="panel p-4">
        <BarList rows={(Object.keys(d.bySport) as Sport[]).map((s) => ({ label: s, value: d.bySport[s], color: SPORT_COLOR[s] }))} />
      </div>

      <SectionTitle title="Highlights" icon={Trophy} />
      <div className="panel divide-y divide-white/[0.05] px-4">
        <Row label="Highest-value card">{d.highest ? `${cardInfo(d.highest.templateId)?.player.name} · ${money(d.highestV)}` : '—'}</Row>
        <Row label="Best pull ever">{bestInfo && lifetime.bestPull ? `${bestInfo.player.name} ${parallelName(bestInfo.set.id, lifetime.bestPull.parallel, bestInfo.player.id)} · ${money(lifetime.bestPull.value)}` : '—'}</Row>
        <Row label="Most valuable sport">{d.topSport && d.topSport[1] > 0 ? d.topSport[0] : '—'}</Row>
        <Row label="Most collected player">{d.topPlayer ? `${d.topPlayer[0]} (${d.topPlayer[1].n})` : '—'}</Row>
        <Row label="Graded cards">{num(d.graded)}</Row>
        <Row label="Gem Mint 10s (owned)">{num(d.gem)}</Row>
        <Row label="Cards pulled (lifetime)">{num(lifetime.cardsPulled)}</Row>
        <Row label="Cards sold (lifetime)">{num(lifetime.cardsSold)}</Row>
        <Row label="One of Ones pulled">{num(lifetime.oneOfOnes)}</Row>
        <Row label="Peak collection value">{money(lifetime.peakCollection)}</Row>
      </div>

      <SectionTitle title="Acquisition Timeline" icon={Clock} action="Ledger" onAction={() => navigate('/ledger')} />
      <div className="relative pl-5">
        <div className="absolute bottom-2 left-[7px] top-2 w-px bg-white/10" />
        {d.timeline.map((c) => {
          const info = cardInfo(c.templateId);
          if (!info) return null;
          return (
            <button key={c.uid} onClick={() => navigate(`/card/${c.uid}`)} className="relative mb-2.5 flex w-full items-center gap-3 text-left">
              <span className="absolute -left-[17px] h-2.5 w-2.5 rounded-full border-2 border-ink-950 bg-gold" />
              <div className="w-[34px] shrink-0"><TradingCard card={c} detail={false} glow={false} /></div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-semibold text-white">{info.player.name}</div>
                <div className="truncate text-[11.5px] text-ink-400">{c.source === 'pack' ? 'Pulled' : c.source === 'market' ? 'Bought' : 'Traded for'} · {shortDate(c.acquiredAt)}</div>
              </div>
              <div className="num text-[12.5px] text-ink-200">{money(cardValue(c, now), { compact: true })}</div>
            </button>
          );
        })}
        {d.timeline.length === 0 && <div className="text-[13px] text-ink-400">No cards yet.</div>}
      </div>
    </Screen>
  );
}
