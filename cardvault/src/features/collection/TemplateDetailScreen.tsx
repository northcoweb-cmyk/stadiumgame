import { RealPhotoButton } from '@/components/common/RealPhotoButton';
import { realImages, useImages } from '@/store/imageStore';
import { cardKey } from '@/services/realImages';
import { Heart, Layers, Search, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { TradingCard } from '@/components/cards/TradingCard';
import { LineChart } from '@/components/common/Charts';
import { EmptyState, PageHeader, Screen, SectionTitle } from '@/components/common/ui';
import { cardInfo, describeTemplate, parallelName, printRun } from '@/data/cards/catalog';
import { PARALLEL_ORDER, PARALLELS, RARITY_META } from '@/data/cards/parallels';
import { PLAYER_PHOTOS } from '@/data/players/photos';
import { useGame, useNow } from '@/hooks/useGame';
import { navigate } from '@/hooks/useRoute';
import { cn } from '@/lib/cn';
import { money } from '@/lib/format';
import { serialKey } from '@/services/packGenerator';
import { cardValue, priceHistory } from '@/services/pricing';
import { game } from '@/store/actions';
import type { ParallelId } from '@/types';

export function TemplateDetailScreen({ templateId }: { templateId: string }) {
  const info = cardInfo(templateId);
  const now = useNow(60_000);
  const owned = useGame((s) => s.cards.filter((c) => c.templateId === templateId));
  const wish = useGame((s) => s.wishlist.includes(templateId));
  const listings = useGame((s) => s.market.listings.filter((l) => !l.sellerIsPlayer && l.card.templateId === templateId));
  const serials = useGame((s) => s.serials);
  const [preview, setPreview] = useState<ParallelId>('base');
  const userPhoto = useImages((s) => s.images[cardKey(templateId, preview)]);

  if (!info) {
    return (
      <Screen>
        <PageHeader title="Card" back />
        <EmptyState icon={Search} title="Card not found" />
      </Screen>
    );
  }
  const { player, set, template } = info;
  const proto = { templateId, parallel: preview, serial: printRun(set.id, preview) != null ? 1 : null, quality: 90, grade: null };

  return (
    <Screen>
      <PageHeader
        title={player.name}
        subtitle={`${set.name} #${template.number}`}
        back
        right={
          <button aria-label="Wishlist" className={cn('flex h-10 w-10 items-center justify-center rounded-full border', wish ? 'border-loss/50 bg-loss/15' : 'border-white/10 bg-white/[0.05]')} onClick={() => game.toggleWishlist(templateId)}>
            <Heart size={18} className={wish ? 'fill-loss text-loss' : 'text-ink-100'} />
          </button>
        }
      />
      <div className="flex justify-center py-2">
        <div className="w-[60%] max-w-[250px]">
          <TradingCard card={proto} interactive animate />
        </div>
      </div>
      <p className="text-center text-[11px] text-ink-400">{PLAYER_PHOTOS[player.id] ? `Photo: ${PLAYER_PHOTOS[player.id].author.slice(0, 32)} (${PLAYER_PHOTOS[player.id].license})` : 'Illustrative artwork'} · {owned.length ? `You own ${owned.length} cop${owned.length > 1 ? 'ies' : 'y'}` : 'Not in your vault yet'}</p>

      <RealPhotoButton
        className="mt-3"
        label={`Add real photo (${parallelName(set.id, preview, player.id)})`}
        hasPhoto={!!userPhoto}
        onPick={(f) => realImages.setCard(templateId, preview, f)}
        onRemove={() => realImages.setCard(templateId, preview, null)}
      />

      <SectionTitle title="Parallels" icon={Layers} />
      <div className="panel divide-y divide-white/[0.05]">
        {PARALLEL_ORDER.map((p) => {
          const run = printRun(set.id, p);
          const issued = serials[serialKey(templateId, p)]?.length ?? 0;
          const have = owned.filter((c) => c.parallel === p).length;
          const v = cardValue({ templateId, parallel: p, serial: null, quality: 90, grade: null }, now);
          return (
            <button key={p} onClick={() => setPreview(p)} className={cn('flex w-full items-center gap-3 px-4 py-2.5 text-left', preview === p && 'bg-white/[0.04]')}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: PARALLELS[p].accent }} />
              <div className="min-w-0 flex-1">
                <div className="text-[13.5px] font-medium text-white">{parallelName(set.id, p, player.id)}</div>
                <div className="text-[11.5px]" style={{ color: RARITY_META[PARALLELS[p].rarity].color }}>
                  {RARITY_META[PARALLELS[p].rarity].label}
                  {run != null ? ` · /${run} · ${issued} in circulation` : ' · unnumbered'}
                </div>
              </div>
              {have > 0 && <span className="badge bg-gain/15 text-gain">Owned ×{have}</span>}
              <span className="num text-[13px] font-semibold text-ink-100">{money(v, { compact: true })}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[11px] text-ink-400">Values shown for a raw, Near Mint copy at today's market.</p>

      <SectionTitle title="Base Price History" />
      <div className="panel p-4">
        <LineChart series={[{ label: 'Base', color: '#c9ced6', points: priceHistory({ templateId, parallel: 'base', serial: null, quality: 90, grade: null }, 28, now), fill: true }]} height={120} />
      </div>

      {owned.length > 0 && (
        <>
          <SectionTitle title="Your Copies" />
          <div className="scroll-x">
            {owned.map((c) => (
              <button key={c.uid} className="w-[96px] shrink-0 text-left" onClick={() => navigate(`/card/${c.uid}`)}>
                <TradingCard card={c} detail={false} />
                <div className="num mt-1 text-[11.5px] text-gold-light">{money(cardValue(c, now))}</div>
              </button>
            ))}
          </div>
        </>
      )}

      <SectionTitle title="On the Market" icon={ShoppingBag} />
      {listings.length ? (
        <div className="panel divide-y divide-white/[0.05]">
          {listings.map((l) => (
            <button key={l.id} onClick={() => navigate(`/market?l=${l.id}`)} className="flex w-full items-center justify-between px-4 py-3 text-left text-[13.5px]">
              <span className="text-ink-100">{parallelName(set.id, l.card.parallel, player.id)}{l.card.grade ? ` · CVG ${l.card.grade.grade}` : ''}</span>
              <span className="num font-semibold text-white">{money(l.price)}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="panel p-4 text-[13px] text-ink-400">No NPC listings for this card right now. Listings refresh as the market ticks.</div>
      )}

      <SectionTitle title="About" />
      <p className="panel p-4 text-[13.5px] leading-relaxed text-ink-200">{describeTemplate(templateId)}</p>
    </Screen>
  );
}
