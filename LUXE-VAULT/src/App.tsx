import { motion } from 'framer-motion';
import { Archive, Gem, House, LineChart, Package } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BoxOpening } from './screens/BoxOpening';
import { BoxPreview } from './screens/BoxPreview';
import { Boxes } from './screens/Boxes';
import { Collection } from './screens/Collection';
import { Home } from './screens/Home';
import { Market } from './screens/Market';
import { Vault } from './screens/Vault';
import { WatchDetail } from './screens/WatchDetail';
import { Toasts } from './components/Toasts';
import { haptic, setHapticsEnabled } from './lib/haptics';
import { setSoundEnabled, sfx } from './lib/sound';
import { runMarketClock, useGame } from './lib/store';
import { UIContext, type Tab, type UI, type WatchTarget } from './lib/ui-context';
import { CHALLENGES, challengeProgress } from './lib/progression';

const TABS: { id: Tab; label: string; icon: typeof House }[] = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'boxes', label: 'Boxes', icon: Package },
  { id: 'collection', label: 'Collection', icon: Archive },
  { id: 'market', label: 'Market', icon: LineChart },
  { id: 'vault', label: 'Vault', icon: Gem },
];

export default function App() {
  const s = useGame();
  const [tab, setTab] = useState<Tab>('home');
  const [sub, setSub] = useState<string | null>(null);
  const [visited, setVisited] = useState<Set<Tab>>(new Set(['home']));
  const [activations, setActivations] = useState(0);
  const [watch, setWatch] = useState<WatchTarget | null>(null);
  const [opening, setOpening] = useState<{ boxId: string; count: number; key: number } | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [tradeSeed, setTradeSeed] = useState<string | null>(null);

  useEffect(() => {
    setHapticsEnabled(s.settings.haptics);
    setSoundEnabled(s.settings.sound);
  }, [s.settings.haptics, s.settings.sound]);

  // Simulated market clock: catch up on launch, then check every few seconds.
  useEffect(() => {
    runMarketClock();
    const t = setInterval(() => runMarketClock(), 5000);
    return () => clearInterval(t);
  }, []);

  const go = useCallback((t: Tab, subTab?: string) => {
    setTab((cur) => {
      if (cur !== t) {
        haptic('select');
        sfx.tap();
        setActivations((a) => a + 1);
      }
      return t;
    });
    setVisited((v) => (v.has(t) ? v : new Set(v).add(t)));
    setSub(subTab ?? null);
  }, []);

  const ui: UI = useMemo(
    () => ({
      tab,
      go,
      sub,
      clearSub: () => setSub(null),
      openWatch: (t) => setWatch(t),
      openBox: (boxId, count) => {
        setPreview(null);
        setOpening({ boxId, count, key: Date.now() });
      },
      previewBox: (id) => setPreview(id),
      startTrade: (uid) => {
        setWatch(null);
        setTradeSeed(uid ?? null);
        go('market', 'trade');
      },
      tradeSeed,
    }),
    [tab, go, sub, tradeSeed],
  );

  const claimable = s.daily.challenges.some((c) => {
    const def = CHALLENGES.find((d) => d.id === c.id);
    return def && !c.claimed && challengeProgress(s, c.id) >= def.target;
  });

  const screens: Record<Tab, JSX.Element> = {
    home: <Home />,
    boxes: <Boxes />,
    collection: <Collection />,
    market: <Market />,
    vault: <Vault />,
  };

  return (
    <UIContext.Provider value={ui}>
      <div className="app-bg" />
      {TABS.map(({ id }) =>
        visited.has(id) ? (
          <motion.main
            key={id}
            className="screen"
            data-screen={id}
            data-activation={id === tab ? activations : undefined}
            style={{ display: id === tab ? 'block' : 'none' }}
            initial={{ opacity: 0, y: 10 }}
            animate={id === tab ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
            transition={id === tab ? { duration: 0.32, ease: [0.22, 1, 0.36, 1] } : { duration: 0 }}
          >
            {screens[id]}
          </motion.main>
        ) : null,
      )}

      <nav className="tabbar" aria-label="Primary">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            className={`tab ${tab === id ? 'active' : ''}`}
            onClick={() => go(id)}
            aria-current={tab === id ? 'page' : undefined}
          >
            {tab === id && <motion.span layoutId="tab-glow" className="tab-glow" />}
            <Icon size={23} strokeWidth={tab === id ? 2 : 1.6} />
            {label}
            {id === 'home' && claimable && <span className="tab-dot" />}
          </button>
        ))}
      </nav>

      <WatchDetail target={watch} onClose={() => setWatch(null)} />
      <BoxPreview boxId={preview} onClose={() => setPreview(null)} />
      {opening && (
        <BoxOpening
          key={opening.key}
          boxId={opening.boxId}
          count={opening.count}
          onClose={() => setOpening(null)}
          onInspect={(t) => setWatch(t)}
        />
      )}
      <Toasts />
    </UIContext.Provider>
  );
}
