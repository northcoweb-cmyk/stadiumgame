import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Gem, Handshake, Package, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { TradingCard } from '@/components/cards/TradingCard';
import { GAME_CONFIG } from '@/config/gameConfig';
import { money } from '@/lib/format';
import { unlockAudio, sfx } from '@/lib/sound';
import { game } from '@/store/actions';
import { useUi } from '@/store/uiStore';
import { ImportSheet } from '@/features/settings/SettingsScreen';

const HERO = [
  { templateId: 'optic-bk-23:201', parallel: 'gold' as const, serial: 7 },
  { templateId: 'prizm-fb-24:302', parallel: 'silver' as const, serial: null },
  { templateId: 'yg-hk-23:201', parallel: 'oneofone' as const, serial: 1 },
];

const FEATURES = [
  { icon: Package, title: 'Rip real-brand packs', body: 'Prizm, Optic, Topps Chrome, Young Guns, National Treasures and more — with honest, published odds.' },
  { icon: Gem, title: 'Grade your best pulls', body: 'Send cards to CardVault Grading and chase the Gem Mint 10.' },
  { icon: Handshake, title: 'Buy, sell & trade', body: 'A living marketplace and NPC collectors with their own tastes and budgets.' },
  { icon: ShieldCheck, title: 'Your vault is saved', body: 'Progress saves on your device automatically and works offline.' },
];

export function Onboarding() {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const toast = useUi((s) => s.toast);
  const valid = name.trim().length >= 2;

  const start = () => {
    if (!valid) {
      toast('error', 'Pick a collector name', 'Use at least 2 characters.');
      return;
    }
    unlockAudio();
    sfx.gold();
    game.createProfile(name);
  };

  return (
    <div className="relative mx-auto flex min-h-[100dvh] max-w-[560px] flex-col overflow-hidden px-6 pb-safe pt-safe">
      <AnimatePresence mode="wait">
        {step === 0 && (
          <motion.div key="s0" className="flex flex-1 flex-col" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.35 }}>
            <div className="relative mt-10 h-[340px]">
              <div className="rays absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-40" />
              {HERO.map((c, i) => (
                <motion.div
                  key={c.templateId}
                  className="absolute left-1/2 top-1/2 w-[150px]"
                  initial={{ opacity: 0, y: 60, rotate: 0, x: '-50%' }}
                  animate={{ opacity: 1, y: '-50%', rotate: (i - 1) * 12, x: `calc(-50% + ${(i - 1) * 78}px)` }}
                  transition={{ delay: 0.15 + i * 0.12, type: 'spring', stiffness: 120, damping: 16 }}
                  style={{ zIndex: i === 1 ? 2 : 1 }}
                >
                  <TradingCard card={c} animate />
                </motion.div>
              ))}
            </div>
            <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="mt-6 text-center">
              <div className="label text-gold">Premium Card Collecting</div>
              <h1 className="mt-2 text-[44px] font-black leading-none tracking-[0.06em] text-silver-grad">CARDVAULT</h1>
              <p className="mx-auto mt-3 max-w-[300px] text-[15px] leading-relaxed text-ink-200">Rip packs. Chase one-of-ones. Grade, trade and build the collection of a lifetime.</p>
            </motion.div>
            <div className="mt-auto pb-4 pt-8">
              <button className="btn btn-primary btn-lg w-full" onClick={() => { unlockAudio(); sfx.tap(); setStep(1); }}>
                Enter the Vault <ArrowRight size={18} />
              </button>
              <button className="btn btn-ghost mt-1 w-full text-[13px]" onClick={() => setImportOpen(true)}>
                Restore a saved vault
              </button>
              <p className="mt-2 text-center text-[11px] text-ink-400">A simulator. All currency is virtual. Not affiliated with any card manufacturer or league.</p>
            </div>
          </motion.div>
        )}

        {step === 1 && (
          <motion.div key="s1" className="flex flex-1 flex-col" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.3 }}>
            <div className="mt-10">
              <div className="label">How it works</div>
              <h2 className="mt-2 text-[28px] font-bold leading-tight text-white">Every card is yours to keep, flip or grade.</h2>
            </div>
            <div className="mt-8 space-y-3">
              {FEATURES.map((f, i) => (
                <motion.div key={f.title} className="panel flex gap-4 p-4" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 * i }}>
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-gold/30 bg-gold/10">
                    <f.icon size={20} className="text-gold-light" />
                  </div>
                  <div>
                    <div className="text-[15px] font-semibold text-white">{f.title}</div>
                    <div className="mt-0.5 text-[13px] leading-relaxed text-ink-300">{f.body}</div>
                  </div>
                </motion.div>
              ))}
            </div>
            <div className="mt-auto pb-4 pt-8">
              <button className="btn btn-primary btn-lg w-full" onClick={() => { sfx.tap(); setStep(2); }}>
                Continue <ArrowRight size={18} />
              </button>
            </div>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div key="s2" className="flex flex-1 flex-col" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
            <div className="mt-10">
              <div className="label">Create your profile</div>
              <h2 className="mt-2 text-[28px] font-bold leading-tight text-white">What should collectors call you?</h2>
            </div>
            <form
              className="mt-8"
              onSubmit={(e) => {
                e.preventDefault();
                start();
              }}
            >
              <label className="label mb-2 block" htmlFor="username">Collector name</label>
              <input
                id="username"
                className="input h-14 text-[18px]"
                placeholder="e.g. VaultKing23"
                value={name}
                maxLength={24}
                autoComplete="nickname"
                autoCapitalize="none"
                autoCorrect="off"
                enterKeyHint="go"
                onChange={(e) => setName(e.target.value.replace(/[^\w .-]/g, ''))}
              />
              <div className="panel-raised mt-6 p-5">
                <div className="label">Starting vault</div>
                <div className="mt-3 grid grid-cols-2 gap-3 text-[13px]">
                  <div>
                    <div className="text-ink-300">Balance</div>
                    <div className="num text-[22px] font-bold text-gold-grad">{money(GAME_CONFIG.startingBalance, { whole: true })}</div>
                  </div>
                  <div>
                    <div className="text-ink-300">Collector level</div>
                    <div className="text-[22px] font-bold text-white">1</div>
                  </div>
                  <div>
                    <div className="text-ink-300">Cards</div>
                    <div className="text-[17px] font-semibold text-white">0</div>
                  </div>
                  <div>
                    <div className="text-ink-300">Packs opened</div>
                    <div className="text-[17px] font-semibold text-white">0</div>
                  </div>
                </div>
              </div>
              <button type="submit" className="btn btn-primary btn-lg mt-8 w-full" disabled={!valid}>
                Start Collecting
              </button>
              <button type="button" className="btn btn-ghost mt-2 w-full text-[13px]" onClick={() => setStep(1)}>
                Back
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
      <ImportSheet open={importOpen} onClose={() => setImportOpen(false)} />
    </div>
  );
}
