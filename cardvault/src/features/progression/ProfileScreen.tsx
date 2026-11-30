import { Award, BarChart3, ChevronRight, Lock, Settings, Star, Trophy, Unlock } from 'lucide-react';
import { PageHeader, ProgressBar, Screen, SectionTitle } from '@/components/common/ui';
import { ACHIEVEMENTS } from '@/data/achievements';
import { useGame, usePortfolio } from '@/hooks/useGame';
import { navigate } from '@/hooks/useRoute';
import { cn } from '@/lib/cn';
import { money, num, shortDate } from '@/lib/format';
import { LEVEL_UNLOCKS, levelProgress, levelTitle } from '@/services/progression';
import { GAME_CONFIG } from '@/config/gameConfig';

export function ProfileScreen() {
  const username = useGame((s) => s.profile.username);
  const createdAt = useGame((s) => s.createdAt);
  const xp = useGame((s) => s.xp);
  const lifetime = useGame((s) => s.lifetime);
  const ach = useGame((s) => s.achievements);
  const sets = useGame((s) => s.setRewardsClaimed.length);
  const discovered = useGame((s) => s.discovered.length);
  const p = usePortfolio();
  const lp = levelProgress(xp);

  return (
    <Screen>
      <PageHeader title="Collector Profile" back right={<button aria-label="Settings" className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.05]" onClick={() => navigate('/settings')}><Settings size={18} /></button>} />
      <div className="panel-raised relative overflow-hidden p-5 text-center">
        <div className="pointer-events-none absolute inset-x-0 -top-24 mx-auto h-48 w-48 rounded-full bg-gold/15 blur-3xl" />
        <div className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-full border-2 border-gold/60 bg-gradient-to-b from-ink-700 to-ink-900 text-[30px] font-bold text-white">
          {(username || 'C').slice(0, 1).toUpperCase()}
          <span className="absolute -bottom-2 rounded-md bg-gold px-1.5 text-[12px] font-black text-ink-950">LV {lp.level}</span>
        </div>
        <div className="mt-4 text-[22px] font-bold text-white">{username}</div>
        <div className="text-[13px] text-gold-light">{levelTitle(lp.level)}</div>
        <div className="mt-4 text-left">
          <div className="mb-1 flex justify-between text-[12px] text-ink-300">
            <span>Level {lp.level}</span>
            <span className="num">{lp.level >= GAME_CONFIG.levels.max ? 'Max level' : `${num(lp.into)} / ${num(lp.span)} XP`}</span>
          </div>
          <ProgressBar value={lp.pct} gold />
        </div>
        <div className="mt-3 text-[11.5px] text-ink-400">Collecting since {shortDate(createdAt)}</div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2.5">
        <Mini label="Net worth" value={money(p.netWorth, { compact: true })} />
        <Mini label="Discovered" value={num(discovered)} />
        <Mini label="Sets done" value={num(sets)} />
        <Mini label="Packs" value={num(lifetime.packsOpened)} />
        <Mini label="Gem 10s" value={num(lifetime.gem10s)} />
        <Mini label="Trades" value={num(lifetime.tradesCompleted)} />
      </div>

      <SectionTitle title="Level Unlocks" icon={Unlock} />
      <div className="panel divide-y divide-white/[0.05]">
        {LEVEL_UNLOCKS.map((u, i) => {
          const open = lp.level >= u.level;
          return (
            <div key={i} className="flex items-center gap-3 px-4 py-3">
              <div className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[12px] font-bold', open ? 'bg-gold/15 text-gold-light' : 'bg-white/[0.04] text-ink-400')}>{u.level}</div>
              <div className={cn('flex-1 text-[13px]', open ? 'text-ink-100' : 'text-ink-400')}>{u.text}</div>
              {open ? <Unlock size={15} className="text-gold" /> : <Lock size={15} className="text-ink-500" />}
            </div>
          );
        })}
      </div>
      <div className="mt-2 text-[11.5px] text-ink-400">Each level up also pays {money(GAME_CONFIG.levels.cashPerLevel, { whole: true })} × your new level.</div>

      <SectionTitle title="Titles" icon={Trophy} />
      <div className="scroll-x">
        {GAME_CONFIG.levels.titles.map((t) => (
          <div key={t.level} className={cn('panel w-[140px] shrink-0 p-3', lp.level >= t.level ? 'border-gold/30' : 'opacity-50')}>
            <div className="label">Level {t.level}</div>
            <div className="mt-1 text-[13.5px] font-semibold text-white">{t.title}</div>
          </div>
        ))}
      </div>

      <SectionTitle title="More" />
      <div className="panel divide-y divide-white/[0.05]">
        {[
          { to: '/achievements', label: `Achievements (${Object.keys(ach).length}/${ACHIEVEMENTS.length})`, icon: Award },
          { to: '/stats', label: 'Statistics', icon: BarChart3 },
          { to: '/showcase', label: 'Showcase', icon: Star },
          { to: '/settings', label: 'Settings & backups', icon: Settings },
        ].map((l) => (
          <button key={l.to} onClick={() => navigate(l.to)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
            <l.icon size={18} className="text-silver" />
            <span className="flex-1 text-[14px] text-ink-100">{l.label}</span>
            <ChevronRight size={17} className="text-ink-400" />
          </button>
        ))}
      </div>
    </Screen>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="panel p-3">
      <div className="text-[11px] text-ink-300">{label}</div>
      <div className="num mt-0.5 text-[16px] font-bold text-white">{value}</div>
    </div>
  );
}
