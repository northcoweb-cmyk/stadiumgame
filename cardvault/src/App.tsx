import { AnimatePresence } from 'framer-motion';
import { useEffect } from 'react';
import { BottomNav } from '@/components/navigation/BottomNav';
import { MoreSheet } from '@/components/navigation/MoreSheet';
import { ConfirmDialog } from '@/components/modals/ConfirmDialog';
import { Toasts } from '@/components/modals/Toasts';
import { useGame } from '@/hooks/useGame';
import { navigate, useRoute } from '@/hooks/useRoute';
import { setHapticsEnabled, setSoundEnabled } from '@/lib/sound';
import { game } from '@/store/actions';
import { useGameStore } from '@/store/gameStore';
import { toast, useUi } from '@/store/uiStore';
import { Onboarding } from '@/features/onboarding/Onboarding';
import { HomeScreen } from '@/features/dashboard/HomeScreen';
import { ShopScreen } from '@/features/shop/ShopScreen';
import { PackDetailScreen } from '@/features/shop/PackDetailScreen';
import { RipScreen } from '@/features/pack-opening/RipScreen';
import { PackOpening } from '@/features/pack-opening/PackOpening';
import { CollectionScreen } from '@/features/collection/CollectionScreen';
import { CardDetailScreen } from '@/features/collection/CardDetailScreen';
import { TemplateDetailScreen } from '@/features/collection/TemplateDetailScreen';
import { ShowcaseScreen } from '@/features/collection/ShowcaseScreen';
import { WishlistScreen } from '@/features/collection/WishlistScreen';
import { MarketScreen } from '@/features/marketplace/MarketScreen';
import { GradingScreen } from '@/features/grading/GradingScreen';
import { TradingScreen } from '@/features/trading/TradingScreen';
import { TradeBuilderScreen } from '@/features/trading/TradeBuilderScreen';
import { SetsScreen } from '@/features/sets/SetsScreen';
import { SetDetailScreen } from '@/features/sets/SetDetailScreen';
import { AchievementsScreen } from '@/features/progression/AchievementsScreen';
import { ProfileScreen } from '@/features/progression/ProfileScreen';
import { StatsScreen } from '@/features/stats/StatsScreen';
import { LedgerScreen } from '@/features/stats/LedgerScreen';
import { SettingsScreen } from '@/features/settings/SettingsScreen';
import { CreditsScreen } from '@/features/settings/CreditsScreen';

function Router() {
  const { segments } = useRoute();
  const [a, b] = segments;
  switch (a) {
    case 'shop':
      return b ? <PackDetailScreen key={b} packId={b} /> : <ShopScreen />;
    case 'rip':
      return <RipScreen />;
    case 'collection':
      return <CollectionScreen />;
    case 'card':
      return <CardDetailScreen key={b} uid={b ?? ''} />;
    case 'template':
      return <TemplateDetailScreen key={b} templateId={decodeURIComponent(b ?? '')} />;
    case 'showcase':
      return <ShowcaseScreen />;
    case 'wishlist':
      return <WishlistScreen />;
    case 'market':
      return <MarketScreen />;
    case 'grading':
      return <GradingScreen />;
    case 'trading':
      return b ? <TradeBuilderScreen key={b} npcId={b} /> : <TradingScreen />;
    case 'sets':
      return b ? <SetDetailScreen key={b} setId={b} /> : <SetsScreen />;
    case 'achievements':
      return <AchievementsScreen />;
    case 'profile':
      return <ProfileScreen />;
    case 'stats':
      return <StatsScreen />;
    case 'ledger':
      return <LedgerScreen />;
    case 'settings':
      return <SettingsScreen />;
    case 'credits':
      return <CreditsScreen />;
    case 'home':
    default:
      return <HomeScreen />;
  }
}

export default function App() {
  const onboarded = useGame((s) => s.profile.onboarded);
  const sound = useGame((s) => s.settings.sound);
  const reducedMotion = useGame((s) => s.settings.reducedMotion);
  const haptics = useGame((s) => s.settings.haptics);
  const opening = useUi((s) => s.openingPackUid);
  const { path } = useRoute();

  useEffect(() => setSoundEnabled(sound), [sound]);
  useEffect(() => setHapticsEnabled(haptics), [haptics]);
  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reducedMotion);
  }, [reducedMotion]);

  useEffect(() => {
    const w = useGameStore.getState().loadWarning;
    if (w) toast('info', 'Save notice', w);
  }, []);

  // Simulation heartbeat: market, grading returns, NPC offers, daily rollover.
  useEffect(() => {
    if (!onboarded) return;
    game.tick();
    const t = setInterval(() => game.tick(), 5000);
    const onVis = () => document.visibilityState === 'visible' && game.tick();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [onboarded]);

  useEffect(() => {
    if (!window.location.hash) navigate('/home', { replace: true });
  }, []);

  if (!onboarded) {
    return (
      <div className="app-bg min-h-[100dvh]">
        <Onboarding />
        <Toasts />
      </div>
    );
  }

  return (
    <div className="app-bg min-h-[100dvh]">
      <AnimatePresence mode="wait" initial={false}>
        <div key={path}>
          <Router />
        </div>
      </AnimatePresence>
      <BottomNav />
      <MoreSheet />
      <AnimatePresence>{opening && <PackOpening key={opening} packUid={opening} />}</AnimatePresence>
      <ConfirmDialog />
      <Toasts />
    </div>
  );
}
