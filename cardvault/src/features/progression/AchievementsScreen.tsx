import { Award, CheckCircle2, Lock } from 'lucide-react';
import { useMemo } from 'react';
import { PageHeader, ProgressBar, Screen, SectionTitle } from '@/components/common/ui';
import { ACHIEVEMENTS, type AchievementDef } from '@/data/achievements';
import { useGame, useNow } from '@/hooks/useGame';
import { cn } from '@/lib/cn';
import { money, num, shortDate } from '@/lib/format';
import { achievementCtx } from '@/services/progression';
import { getState } from '@/store/gameStore';

export function AchievementsScreen() {
  const now = useNow(30_000);
  const unlocked = useGame((s) => s.achievements);
  const cards = useGame((s) => s.cards);
  const ctx = useMemo(() => achievementCtx(getState(), now), [cards, now, unlocked]); // eslint-disable-line react-hooks/exhaustive-deps
  const done = ACHIEVEMENTS.filter((a) => unlocked[a.id]).length;
  const cats = [...new Set(ACHIEVEMENTS.map((a) => a.category))];
  const isMoney = (a: AchievementDef) => a.target >= 10_000 && a.id !== 'packs-250';

  return (
    <Screen>
      <PageHeader title="Achievements" subtitle={`${done} of ${ACHIEVEMENTS.length} unlocked`} back />
      <div className="panel-raised flex items-center gap-4 p-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-gold/40 bg-gold/10">
          <Award size={26} className="text-gold-light" />
        </div>
        <div className="flex-1">
          <div className="num text-[22px] font-bold text-white">{Math.round((done / ACHIEVEMENTS.length) * 100)}%</div>
          <ProgressBar value={done / ACHIEVEMENTS.length} gold className="mt-1.5" />
        </div>
      </div>
      {cats.map((cat) => (
        <div key={cat}>
          <SectionTitle title={cat} />
          <div className="space-y-2">
            {ACHIEVEMENTS.filter((a) => a.category === cat).map((a) => {
              const at = unlocked[a.id];
              const prog = Math.min(a.target, a.progress(getState(), ctx));
              return (
                <div key={a.id} className={cn('panel flex items-center gap-3 p-3.5', at && 'border-gold/30')}>
                  <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', at ? 'bg-gold/15' : 'bg-white/[0.04]')}>
                    {at ? <CheckCircle2 size={19} className="text-gold-light" /> : <Lock size={17} className="text-ink-400" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-2">
                      <span className={cn('truncate text-[14px] font-semibold', at ? 'text-white' : 'text-ink-100')}>{a.title}</span>
                      <span className="shrink-0 text-[12px] text-gold-light">{a.rewardCash ? `+${money(a.rewardCash, { whole: true })}` : ''}</span>
                    </div>
                    <div className="text-[12px] text-ink-300">{a.description}</div>
                    {at ? (
                      <div className="mt-1 text-[11px] text-ink-400">Unlocked {shortDate(at)}</div>
                    ) : (
                      <div className="mt-1.5 flex items-center gap-2">
                        <ProgressBar value={prog / a.target} className="flex-1" />
                        <span className="num text-[11px] text-ink-400">{isMoney(a) ? `${money(prog, { compact: true })}/${money(a.target, { compact: true })}` : `${num(Math.floor(prog))}/${num(a.target)}`}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </Screen>
  );
}
