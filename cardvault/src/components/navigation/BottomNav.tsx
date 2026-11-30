import { motion } from 'framer-motion';
import { Home, LayoutGrid, Package, Store, TrendingUp } from 'lucide-react';
import { useGame } from '@/hooks/useGame';
import { navigate, useRoute } from '@/hooks/useRoute';
import { cn } from '@/lib/cn';
import { sfx } from '@/lib/sound';

const TABS = [
  { id: 'home', label: 'Home', icon: Home, match: ['home', 'profile', 'achievements', 'stats', 'ledger', 'settings'] },
  { id: 'shop', label: 'Shop', icon: Store, match: ['shop'] },
  { id: 'rip', label: 'Rip', icon: Package, match: ['rip'] },
  { id: 'collection', label: 'Collection', icon: LayoutGrid, match: ['collection', 'card', 'template', 'showcase', 'wishlist', 'sets', 'grading'] },
  { id: 'market', label: 'Market', icon: TrendingUp, match: ['market', 'trading'] },
] as const;

export function BottomNav() {
  const { segments } = useRoute();
  const packs = useGame((s) => s.packs.length);
  const current = segments[0] ?? 'home';
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40" style={{ paddingBottom: 'max(var(--safe-bottom), 8px)' }} aria-label="Primary">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/95 to-ink-950/0" />
      <div className="relative mx-auto flex max-w-[560px] items-end justify-around px-2 pt-2">
        {TABS.map((t) => {
          const active = (t.match as readonly string[]).includes(current);
          const Icon = t.icon;
          if (t.id === 'rip') {
            return (
              <button
                key={t.id}
                aria-label="Rip packs"
                onClick={() => {
                  sfx.tap();
                  navigate('/rip');
                }}
                className="relative -mt-5 flex flex-col items-center"
              >
                <div
                  className={cn('flex h-[54px] w-[54px] items-center justify-center rounded-[18px] transition active:scale-90', active ? 'ring-2 ring-gold-light/50' : '')}
                  style={{ background: 'linear-gradient(160deg,#f0dfa8,#c8a961 55%,#8d7036)', boxShadow: '0 10px 24px -8px rgba(200,169,97,.65), inset 0 1px 0 rgba(255,255,255,.6)' }}
                >
                  <Icon size={24} className="text-[#1a1405]" strokeWidth={2.4} />
                </div>
                {packs > 0 && (
                  <span className="num absolute -right-1 -top-1 min-w-[20px] rounded-full border-2 border-ink-950 bg-loss px-1 text-center text-[11px] font-bold leading-[16px] text-white">{packs > 99 ? '99+' : packs}</span>
                )}
                <span className={cn('mt-1 text-[10.5px] font-semibold', active ? 'text-gold-light' : 'text-ink-300')}>{t.label}</span>
              </button>
            );
          }
          return (
            <button
              key={t.id}
              onClick={() => {
                sfx.tap();
                navigate(`/${t.id}`);
              }}
              className="relative flex h-[52px] w-[64px] flex-col items-center justify-center gap-1"
              aria-current={active ? 'page' : undefined}
            >
              {active && <motion.span layoutId="nav-dot" className="absolute top-0 h-[3px] w-6 rounded-full bg-gold" />}
              <Icon size={22} className={active ? 'text-white' : 'text-ink-400'} strokeWidth={active ? 2.3 : 1.8} />
              <span className={cn('text-[10.5px] font-semibold', active ? 'text-white' : 'text-ink-400')}>{t.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
