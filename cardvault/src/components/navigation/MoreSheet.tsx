import { Award, BarChart3, ChevronRight, Gem, Handshake, Heart, Layers, ScrollText, Settings, Sparkles, Star, User } from 'lucide-react';
import { Sheet } from '@/components/common/ui';
import { useGame } from '@/hooks/useGame';
import { navigate } from '@/hooks/useRoute';
import { useUi } from '@/store/uiStore';

const LINKS = [
  { to: '/profile', label: 'Collector Profile', icon: User, desc: 'Level, unlocks and milestones' },
  { to: '/grading', label: 'Grading', icon: Gem, desc: 'Submit cards and reveal grades' },
  { to: '/trading', label: 'Trading', icon: Handshake, desc: 'Trade with NPC collectors' },
  { to: '/sets', label: 'Sets', icon: Layers, desc: 'Complete checklists for rewards' },
  { to: '/achievements', label: 'Achievements', icon: Award, desc: 'Track your collecting goals' },
  { to: '/stats', label: 'Statistics', icon: BarChart3, desc: 'Charts and collection analytics' },
  { to: '/showcase', label: 'Showcase', icon: Star, desc: 'Your personal display case' },
  { to: '/wishlist', label: 'Wishlist', icon: Heart, desc: 'Cards you are chasing' },
  { to: '/ledger', label: 'Transaction Ledger', icon: ScrollText, desc: 'Every dollar in and out' },
  { to: '/settings', label: 'Settings', icon: Settings, desc: 'Sound, backups and reset' },
];

export function MoreSheet() {
  const open = useUi((s) => s.moreOpen);
  const setOpen = useUi((s) => s.setMoreOpen);
  const ready = useGame((s) => s.grading.filter((g) => !g.revealed && g.readyAt <= Date.now()).length);
  const offers = useGame((s) => s.tradeOffers.length);
  return (
    <Sheet open={open} onClose={() => setOpen(false)} title="CardVault">
      <div className="divide-y divide-white/[0.05]">
        {LINKS.map((l) => {
          const Icon = l.icon;
          const badge = l.to === '/grading' ? ready : l.to === '/trading' ? offers : 0;
          return (
            <button
              key={l.to}
              onClick={() => {
                setOpen(false);
                navigate(l.to);
              }}
              className="flex w-full items-center gap-3.5 py-3 text-left active:opacity-70"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04]">
                <Icon size={19} className="text-silver" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-semibold text-white">{l.label}</div>
                <div className="text-[12.5px] text-ink-300">{l.desc}</div>
              </div>
              {badge > 0 && <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-gold px-1.5 text-[12px] font-bold text-ink-950">{badge}</span>}
              <ChevronRight size={18} className="text-ink-400" />
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex items-center gap-2 rounded-xl bg-white/[0.03] p-3 text-[11.5px] leading-relaxed text-ink-400">
        <Sparkles size={14} className="shrink-0 text-gold" />
        All money, packs, NPC collectors and grades in CARDVAULT are simulated. Card art is illustrative.
      </div>
    </Sheet>
  );
}
