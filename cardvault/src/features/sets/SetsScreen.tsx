import { CheckCircle2, Gift } from 'lucide-react';
import { useState } from 'react';
import { TradingCard } from '@/components/cards/TradingCard';
import { Chips, PageHeader, ProgressBar, Screen } from '@/components/common/ui';
import { ALL_SETS, TEMPLATES_BY_SET } from '@/data/cards/catalog';
import { useGame } from '@/hooks/useGame';
import { navigate } from '@/hooks/useRoute';
import { cn } from '@/lib/cn';
import { LeagueLogo } from '@/components/common/Logo';
import { money } from '@/lib/format';
import type { Sport } from '@/types';

export function SetsScreen() {
  const cards = useGame((s) => s.cards);
  const claimed = useGame((s) => s.setRewardsClaimed);
  const [sport, setSport] = useState<'ALL' | Sport>('ALL');
  const owned = new Set(cards.map((c) => c.templateId));
  const sets = ALL_SETS.filter((s) => sport === 'ALL' || s.sport === sport);
  const completed = claimed.length;

  return (
    <Screen>
      <PageHeader title="Set Collections" subtitle={`${completed} of ${ALL_SETS.length} sets completed`} back />
      <Chips value={sport} onChange={setSport} options={[{ value: 'ALL', label: 'All' }, { value: 'NBA', label: 'Basketball', icon: <LeagueLogo sport="NBA" size={15} /> }, { value: 'NFL', label: 'Football', icon: <LeagueLogo sport="NFL" size={15} /> }, { value: 'MLB', label: 'Baseball', icon: <LeagueLogo sport="MLB" size={15} /> }, { value: 'NHL', label: 'Hockey', icon: <LeagueLogo sport="NHL" size={15} /> }]} />
      <div className="mt-3 space-y-3">
        {sets.map((s) => {
          const list = TEMPLATES_BY_SET[s.id];
          const have = list.filter((t) => owned.has(t.id)).length;
          const pct = have / list.length;
          const done = have === list.length;
          const isClaimed = claimed.includes(s.id);
          const cover = list.find((t) => t.rookie) ?? list[0];
          return (
            <button key={s.id} onClick={() => navigate(`/sets/${s.id}`)} className={cn('panel flex w-full items-center gap-3.5 p-3.5 text-left active:scale-[0.99]', done && 'border-gold/40')}>
              <div className="w-[52px] shrink-0">
                <TradingCard card={{ templateId: cover.id, parallel: done ? 'gold' : 'base', serial: done ? 1 : null }} detail={false} glow={false} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-[14px] font-semibold text-white">{s.name}</span>
                  {isClaimed && <CheckCircle2 size={15} className="shrink-0 text-gold" />}
                </div>
                <div className="mt-0.5 flex justify-between text-[12px] text-ink-300">
                  <span>{have}/{list.length} cards{s.premium ? ' · premium' : ''}</span>
                  <span className="num">{Math.round(pct * 100)}%</span>
                </div>
                <ProgressBar value={pct} className="mt-1.5" gold={done} />
                <div className="mt-1.5 flex items-center gap-1 text-[11.5px] text-ink-400">
                  <Gift size={12} className={done && !isClaimed ? 'text-gold-light' : ''} /> {isClaimed ? 'Reward claimed' : `${money(s.rewardCash, { whole: true })} + ${s.rewardXp} XP reward`}
                  {done && !isClaimed && <span className="ml-1 font-semibold text-gold-light">· Ready to claim!</span>}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </Screen>
  );
}
