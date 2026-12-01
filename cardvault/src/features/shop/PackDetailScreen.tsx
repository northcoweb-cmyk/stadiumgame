import { RealPhotoButton } from '@/components/common/RealPhotoButton';
import { realImages, useImages } from '@/store/imageStore';
import { packKey } from '@/services/realImages';
import { motion } from 'framer-motion';
import { Info, Lock, Package, ShoppingBag, Sparkles, Zap } from 'lucide-react';
import { useState } from 'react';
import { TradingCard } from '@/components/cards/TradingCard';
import { EmptyState, PageHeader, Row, Screen, SectionTitle, Stepper } from '@/components/common/ui';
import { cardInfo, parallelName } from '@/data/cards/catalog';
import { PARALLELS, RARITY_META } from '@/data/cards/parallels';
import { PACK_BY_ID } from '@/data/packs';
import { useGame, useNow } from '@/hooks/useGame';
import { navigate } from '@/hooks/useRoute';
import { money } from '@/lib/format';
import { featuredPack, packPrice } from '@/services/daily';
import { chaseCards, expectedPackValue, packCardCount, packOddsAtLeastOne, slotOdds } from '@/services/packGenerator';
import { game } from '@/store/actions';
import { useUi } from '@/store/uiStore';
import { PackArt } from '@/components/packs/PackArt';
import type { ParallelId } from '@/types';

const SPORT_NAME = { NBA: 'Basketball', NFL: 'Football', MLB: 'Baseball', NHL: 'Hockey', MULTI: 'Multi-sport' };

function fmtOdds(p: number) {
  if (p >= 0.995) return 'Guaranteed';
  if (p >= 0.1) return `${(p * 100).toFixed(1)}%`;
  if (p <= 0) return '—';
  return `1 in ${Math.round(1 / p).toLocaleString()}`;
}

export function PackDetailScreen({ packId }: { packId: string }) {
  const pack = PACK_BY_ID[packId];
  const now = useNow(60_000);
  const level = useGame((s) => s.level);
  const balance = useGame((s) => s.balance);
  const [qty, setQty] = useState(1);
  const startOpening = useUi((s) => s.startOpening);
  const userPackPhoto = useImages((s) => s.images[packKey(packId)]);

  if (!pack) {
    return (
      <Screen>
        <PageHeader title="Pack" back backTo="/shop" />
        <EmptyState icon={Package} title="Pack not found" body="This product is no longer available." action={<button className="btn btn-primary" onClick={() => navigate('/shop')}>Back to shop</button>} />
      </Screen>
    );
  }
  const price = packPrice(pack, now);
  const total = Math.round(price * qty * 100) / 100;
  const locked = level < pack.unlockLevel;
  const afford = balance >= total;
  const ev = expectedPackValue(pack, (p) => PARALLELS[p].multiplier);
  const chase = chaseCards(pack, 6);
  const hitIds: ParallelId[] = ['oneofone', 'patch', 'auto', 'gold'];
  const sample = pack.setIds[0];

  const buy = (open: boolean) => {
    const uids = game.buyPacks(pack.id, open ? 1 : qty);
    if (!uids) return;
    if (open) startOpening(uids[0]);
    else navigate('/rip');
  };

  return (
    <Screen>
      <PageHeader title={pack.name} subtitle={`${pack.brand} · ${SPORT_NAME[pack.sport]}`} back backTo="/shop" />
      <div className="relative flex justify-center py-4">
        <div className="pointer-events-none absolute inset-0 m-auto h-56 w-56 rounded-full blur-3xl" style={{ background: pack.colors[1], opacity: 0.18 }} />
        <motion.div className="w-[52%] max-w-[220px] drop-shadow-[0_24px_30px_rgba(0,0,0,0.7)]" initial={{ rotate: -4, y: 10, opacity: 0 }} animate={{ rotate: 0, y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 140, damping: 14 }}>
          <PackArt pack={pack} />
        </motion.div>
      </div>

      <RealPhotoButton
        className="mb-3"
        label="Add real pack photo"
        hasPhoto={!!userPackPhoto}
        onPick={(f) => realImages.setPack(pack.id, f)}
        onRemove={() => realImages.setPack(pack.id, null)}
      />
      <div className="panel-raised p-4">
        <p className="text-[14px] leading-relaxed text-ink-200">{pack.description}</p>
        <div className="divider my-3" />
        <Row label="Price per pack">
          <span className="num text-gold-light">{money(price)}</span>
          {price !== pack.price && <span className="num ml-1.5 text-[12px] text-ink-400 line-through">{money(pack.price)}</span>}
        </Row>
        <Row label="Cards per pack">{packCardCount(pack)}</Row>
        <Row label="Tier">{pack.tier}</Row>
        <Row label="Sport">{SPORT_NAME[pack.sport]}</Row>
        <Row label={<span className="flex items-center gap-1">Est. average value <Info size={12} /></span>}>
          <span className="num">{money(ev)}</span>
        </Row>
        {featuredPack(now).id === pack.id && <div className="mt-1 rounded-lg bg-gold/10 px-3 py-2 text-[12.5px] text-gold-light">Featured release this week — 10% off.</div>}
      </div>

      <SectionTitle title="Pack Odds" icon={Sparkles} />
      <div className="panel p-4">
        <div className="grid grid-cols-2 gap-2">
          {hitIds.map((h) => (
            <div key={h} className="rounded-xl bg-white/[0.03] p-2.5">
              <div className="text-[11.5px] text-ink-300">{h === 'oneofone' ? 'One of One' : h === 'patch' ? 'Patch Auto' : h === 'auto' ? 'Autograph' : 'Gold /10 parallel'}</div>
              <div className="num text-[14px] font-bold text-white">{fmtOdds(packOddsAtLeastOne(pack, h))}</div>
            </div>
          ))}
        </div>
        <div className="mt-1 text-[11px] text-ink-400">Chance per pack of at least one.</div>
        {pack.slots.map((slot, i) => (
          <div key={i} className="mt-4">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[13px] font-semibold text-white">{slot.label}{slot.rookieOnly ? ' · rookies only' : ''}</span>
              <span className="text-[12px] text-ink-300">{slot.count} card{slot.count > 1 ? 's' : ''}</span>
            </div>
            <div className="overflow-hidden rounded-xl border border-white/[0.05]">
              {slotOdds(slot).map((o) => (
                <div key={o.parallel} className="flex items-center justify-between border-b border-white/[0.04] px-3 py-2 text-[12.5px] last:border-b-0">
                  <span className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full" style={{ background: PARALLELS[o.parallel].accent }} />
                    <span className="text-ink-100">{parallelName(sample, o.parallel)}</span>
                    <span className="text-[10.5px] font-semibold uppercase" style={{ color: RARITY_META[PARALLELS[o.parallel].rarity].color }}>{RARITY_META[PARALLELS[o.parallel].rarity].label}</span>
                  </span>
                  <span className="num font-semibold text-ink-200">{(o.p * 100).toFixed(o.p < 0.01 ? 3 : 1)}%</span>
                </div>
              ))}
            </div>
          </div>
        ))}
        <p className="mt-3 text-[11px] leading-relaxed text-ink-400">Odds are per card in each slot and come directly from the pack generator. Higher-value players appear less often than lower-value players. Serial-numbered parallels never exceed their print run.</p>
      </div>

      <SectionTitle title="Chase Cards" icon={Zap} />
      <div className="scroll-x">
        {chase.map((t) => {
          const info = cardInfo(t.id)!;
          return (
            <button key={t.id} onClick={() => navigate(`/template/${encodeURIComponent(t.id)}`)} className="w-[104px] shrink-0 text-left">
              <TradingCard card={{ templateId: t.id, parallel: 'gold', serial: 1 }} detail={false} />
              <div className="mt-1.5 truncate text-[12px] font-semibold text-white">{info.player.name}</div>
              <div className="truncate text-[11px] text-ink-400">{info.set.brand} #{t.number}</div>
            </button>
          );
        })}
      </div>

      <div className="h-36" />
      {/* Purchase bar */}
      <div className="fixed inset-x-0 z-30 mx-auto max-w-[560px] px-4" style={{ bottom: 'calc(var(--nav-h) + max(var(--safe-bottom), 8px) + 14px)' }}>
        <div className="glass rounded-2xl p-3 shadow-2xl">
          {locked ? (
            <div className="flex items-center gap-3 px-1 py-1.5">
              <Lock size={18} className="text-ink-300" />
              <div className="flex-1 text-[13.5px] text-ink-200">Unlocks at collector level {pack.unlockLevel}. You are level {level}.</div>
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              <Stepper value={qty} min={1} max={20} onChange={setQty} />
              <button className="btn btn-secondary flex-1 px-2" disabled={!afford} onClick={() => buy(false)}>
                <ShoppingBag size={16} /> <span className="num">{money(total, { compact: total >= 10000 })}</span>
              </button>
              <button className="btn btn-primary flex-1 px-2" disabled={balance < price} onClick={() => buy(true)}>
                Rip 1 now
              </button>
            </div>
          )}
          {!locked && !afford && <div className="mt-2 px-1 text-[12px] text-loss">Insufficient balance for {qty} pack{qty > 1 ? 's' : ''}.</div>}
        </div>
      </div>
    </Screen>
  );
}
