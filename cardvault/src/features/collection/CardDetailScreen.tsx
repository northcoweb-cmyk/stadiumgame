import { RealPhotoButton } from '@/components/common/RealPhotoButton';
import { realImages, useImages } from '@/store/imageStore';
import { cardKey } from '@/services/realImages';
import { LeagueLogo, TeamLogo } from '@/components/common/Logo';
import { Coins, Gem, Handshake, Heart, History, Info, LayoutGrid, ShieldCheck, Star, Tag, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import { CardView } from '@/components/cards/GradedSlab';
import { LineChart } from '@/components/common/Charts';
import { Delta, EmptyState, IconButton, Money, PageHeader, Row, Screen, SectionTitle, Sheet } from '@/components/common/ui';
import { GAME_CONFIG } from '@/config/gameConfig';
import { cardInfo, describeTemplate, parallelName, printRun } from '@/data/cards/catalog';
import { PARALLELS, RARITY_META } from '@/data/cards/parallels';
import { PLAYER_PHOTOS } from '@/data/players/photos';
import { useGame, useNow } from '@/hooks/useGame';
import { navigate } from '@/hooks/useRoute';
import { cn } from '@/lib/cn';
import { dateTime, duration, money, shortDate } from '@/lib/format';
import { cardLock } from '@/services/collection';
import { gradingTier } from '@/services/grading';
import { sellChance } from '@/services/marketplace';
import { cardValue, conditionFromQuality, gemPotential, priceHistory, quickSellPrice, trend } from '@/services/pricing';
import { SHOWCASE_LEVEL } from '@/services/progression';
import { game } from '@/store/actions';
import { getState } from '@/store/gameStore';
import { useUi } from '@/store/uiStore';
import type { Condition, OwnedCard } from '@/types';

const CONDITIONS: Condition[] = ['Near Mint', 'Excellent', 'Very Good', 'Good', 'Poor'];

export function CardDetailScreen({ uid }: { uid: string }) {
  const card = useGame((s) => s.cards.find((c) => c.uid === uid));
  const listing = useGame((s) => s.market.listings.find((l) => l.sellerIsPlayer && l.card.uid === uid));
  const submission = useGame((s) => s.grading.find((g) => g.cardUid === uid && !g.revealed));
  const showcase = useGame((s) => s.showcase.includes(uid));
  const level = useGame((s) => s.level);
  const confirmSells = useGame((s) => s.settings.confirmSells);
  const now = useNow(30_000);
  const askConfirm = useUi((s) => s.askConfirm);
  const userPhoto = useImages((s) => (card ? s.images[cardKey(card.templateId, card.parallel)] : undefined));
  const [listOpen, setListOpen] = useState(false);
  const [gradeOpen, setGradeOpen] = useState(false);

  if (!card) {
    return (
      <Screen>
        <PageHeader title="Card" back backTo="/collection" />
        <EmptyState icon={LayoutGrid} title="This card isn't in your vault" body="It may have been sold or traded." action={<button className="btn btn-primary" onClick={() => navigate('/collection')}>Back to collection</button>} />
      </Screen>
    );
  }
  const info = cardInfo(card.templateId);
  if (!info) return null;
  const { player, team, set, template } = info;
  const value = cardValue(card, now);
  const pl = value - card.cost;
  const par = PARALLELS[card.parallel];
  const run = printRun(set.id, card.parallel);
  const cond = conditionFromQuality(card.quality);
  const lock = cardLock(getState(), uid);
  const history = priceHistory(card, 28, now);
  const t24 = trend(card.templateId, 4, now);

  const quickSell = () => {
    const go = () => {
      game.quickSell([uid]);
      navigate('/collection', { replace: true });
    };
    if (confirmSells) askConfirm({ title: 'Quick sell?', body: `Sell ${player.name} instantly for ${money(quickSellPrice(card, now))} (${GAME_CONFIG.quickSellRate * 100}% of market value).`, confirmLabel: 'Sell now', danger: true, onConfirm: go });
    else go();
  };

  return (
    <Screen>
      <PageHeader
        title={player.name}
        subtitle={`${set.year} ${set.brand} #${template.number}`}
        back
        backTo="/collection"
        right={
          <div className="flex gap-2">
            <IconButton icon={Heart} label={card.favorite ? 'Unfavorite' : 'Favorite'} active={card.favorite} onClick={() => game.toggleFavorite(uid)} />
            <IconButton icon={ShieldCheck} label={card.protected ? 'Unprotect' : 'Protect from selling'} active={card.protected} onClick={() => game.toggleProtected(uid)} />
          </div>
        }
      />

      <div className="relative flex justify-center pb-2 pt-2">
        <div className="pointer-events-none absolute inset-0 m-auto h-64 w-64 rounded-full blur-3xl" style={{ background: par.accent, opacity: 0.14 }} />
        <div className={card.grade ? 'w-[74%] max-w-[300px]' : 'w-[68%] max-w-[280px]'}>
          <CardView card={card} size={card.grade ? 'md' : 'lg'} interactive animate />
        </div>
      </div>
      <p className="mb-3 flex items-center justify-center gap-1.5 px-4 text-center text-[11px] leading-snug text-ink-400">
        <Info size={12} className="shrink-0" />
        {userPhoto ? (
          <span>Your photo of this card. Drag to tilt.</span>
        ) : PLAYER_PHOTOS[player.id] ? (
          <span>
            Illustrative card design. Photo: {PLAYER_PHOTOS[player.id].author.slice(0, 40)} ·{' '}
            <a className="underline" href={PLAYER_PHOTOS[player.id].source} target="_blank" rel="noreferrer noopener">{PLAYER_PHOTOS[player.id].license}</a>, Wikimedia Commons
          </span>
        ) : (
          <span>Illustrative artwork — not a photo of a physical card. Drag to tilt.</span>
        )}
      </p>

      <RealPhotoButton
        className="mb-4"
        label="Add real card photo"
        hasPhoto={!!userPhoto}
        onPick={(f) => realImages.setCard(card.templateId, card.parallel, f)}
        onRemove={() => realImages.setCard(card.templateId, card.parallel, null)}
      />

      <div className="flex flex-wrap justify-center gap-1.5">
        <span className="badge" style={{ background: `${RARITY_META[par.rarity].color}22`, color: RARITY_META[par.rarity].color }}>{RARITY_META[par.rarity].label}</span>
        {template.rookie && <span className="badge bg-loss/20 text-[#ffb3b3]">Rookie Card</span>}
        {player.legend && <span className="badge bg-gold/15 text-gold-light">Legend</span>}
        {run != null && card.serial != null && <span className="badge bg-white/[0.08] text-ink-100">{card.parallel === 'oneofone' ? 'One of One' : `Serial ${card.serial}/${run}`}</span>}
        {card.grade && <span className="badge bg-gold/15 text-gold-light">CVG {card.grade.grade}</span>}
        {lock && <span className="badge bg-white/[0.08] text-gold-light">{lock === 'listed' ? 'Listed' : lock === 'grading' ? 'At grading' : 'Protected'}</span>}
      </div>

      {/* Value */}
      <div className="panel-raised mt-4 p-4">
        <div className="flex items-end justify-between">
          <div>
            <div className="label">Estimated market value</div>
            <div className="num text-[30px] font-bold leading-tight text-white">{money(value)}</div>
          </div>
          <div className="text-right">
            <div className="label">24h</div>
            <Delta value={t24} className="text-[15px]" />
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 text-[13px]">
          <div className="rounded-xl bg-white/[0.03] p-2.5">
            <div className="text-ink-300">Cost basis</div>
            <div className="num text-[15px] font-semibold text-white">{money(card.cost)}</div>
          </div>
          <div className="rounded-xl bg-white/[0.03] p-2.5">
            <div className="text-ink-300">Profit / loss</div>
            <Money value={pl} sign colored className="text-[15px] font-semibold" />
          </div>
        </div>
        <div className="mt-3">
          <LineChart series={[{ label: 'Value', color: '#c8a961', points: history, fill: true }]} height={130} />
        </div>
        <div className="text-[11px] text-ink-400">Simulated price history · last 7 days</div>
      </div>

      {/* Actions */}
      {listing ? (
        <div className="panel mt-3 border-gold/30 p-4">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-white"><Tag size={16} className="text-gold" /> Listed for {money(listing.price)}</div>
          <div className="mt-1 text-[12.5px] text-ink-300">Listed {dateTime(listing.listedAt)} · Est. {Math.round(sellChance(listing.price, value) * 100)}% chance to sell each market tick ({GAME_CONFIG.market.tickSeconds}s)</div>
          <div className="mt-3 flex gap-2">
            <button className="btn btn-secondary btn-sm flex-1" onClick={() => setListOpen(true)}>Edit price</button>
            <button className="btn btn-danger btn-sm flex-1" onClick={() => game.delist(listing.id)}>Remove listing</button>
          </div>
        </div>
      ) : submission ? (
        <div className="panel mt-3 border-gold/30 p-4">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-white"><Gem size={16} className="text-gold" /> At CardVault Grading ({gradingTier(submission.tierId).name})</div>
          <div className="mt-1 text-[12.5px] text-ink-300">{submission.readyAt > now ? `Returns in ${duration((submission.readyAt - now) / 1000)}` : 'Ready to reveal!'}</div>
          <button className="btn btn-primary btn-sm mt-3 w-full" onClick={() => navigate('/grading')}>Go to grading</button>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <button className="btn btn-secondary" disabled={card.protected} onClick={quickSell}><Coins size={16} /> Sell {money(quickSellPrice(card, now), { compact: true })}</button>
          <button className="btn btn-secondary" disabled={card.protected} onClick={() => setListOpen(true)}><Tag size={16} /> List</button>
          <button className="btn btn-secondary" disabled={!!card.grade} onClick={() => setGradeOpen(true)}><Gem size={16} /> {card.grade ? 'Graded' : 'Grade'}</button>
          <button className="btn btn-secondary" disabled={card.protected} onClick={() => navigate('/trading')}><Handshake size={16} /> Trade</button>
          <button className={cn('btn col-span-2', showcase ? 'btn-secondary border-gold/40 text-gold-light' : 'btn-secondary')} disabled={level < SHOWCASE_LEVEL} onClick={() => game.toggleShowcase(uid)}>
            <Star size={16} /> {level < SHOWCASE_LEVEL ? `Showcase unlocks at level ${SHOWCASE_LEVEL}` : showcase ? 'In your showcase' : 'Add to showcase'}
          </button>
        </div>
      )}
      {card.protected && <p className="mt-2 text-center text-[12px] text-gain">Protected — this card can't be sold or traded until you unprotect it.</p>}

      {/* Details */}
      <SectionTitle title="Card Details" icon={Info} />
      <div className="panel divide-y divide-white/[0.05] px-4">
        <Row label="Player">{player.name}</Row>
        <Row label="Sport"><span className="inline-flex items-center gap-2"><LeagueLogo sport={player.sport} size={18} />{player.sport}</span></Row>
        <Row label="Team"><span className="inline-flex items-center gap-2"><TeamLogo teamId={team.id} size={20} />{team.city} {team.name}</span></Row>
        <Row label="Position">{player.position}</Row>
        <Row label="Manufacturer">{set.manufacturer}</Row>
        <Row label="Set">{set.name}</Row>
        <Row label="Year">{set.year}</Row>
        <Row label="Card number">#{template.number}</Row>
        <Row label="Parallel">{parallelName(set.id, card.parallel, player.id)}</Row>
        <Row label="Rookie">{template.rookie ? 'Yes — Rookie Card' : 'No'}</Row>
        <Row label="Serial">{run == null ? 'Unnumbered' : card.parallel === 'oneofone' ? '1/1' : `${card.serial}/${run}`}</Row>
        <Row label="Card UID"><span className="font-mono text-[12px]">{card.uid}</span></Row>
      </div>

      {/* Condition */}
      <SectionTitle title="Condition & Grading" icon={Gem} />
      <div className="panel p-4">
        <div className="flex gap-1">
          {CONDITIONS.map((c) => (
            <div key={c} className={cn('flex-1 rounded-lg px-1 py-2 text-center text-[10.5px] font-semibold', c === cond ? 'bg-gold/20 text-gold-light ring-1 ring-gold/50' : 'bg-white/[0.03] text-ink-400')}>
              {c}
            </div>
          ))}
        </div>
        {card.grade ? (
          <div className="mt-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[15px] font-semibold text-white">CVG {card.grade.grade} {card.grade.label}</div>
                <div className="text-[12px] text-ink-300">Graded {shortDate(card.grade.gradedAt)} · {card.grade.certId}</div>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2">
              {(Object.entries(card.grade.subgrades) as [string, number][]).map(([k, v]) => (
                <div key={k} className="rounded-xl bg-white/[0.03] p-2 text-center">
                  <div className="text-[10px] uppercase tracking-wide text-ink-400">{k}</div>
                  <div className="num text-[16px] font-bold text-white">{v}</div>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[11px] text-ink-400">CardVault Grading is a simulated in-game service. Certification IDs are game identifiers, not real-world certifications.</p>
          </div>
        ) : (
          <div className="mt-4 text-[13px] text-ink-200">
            Ungraded · Gem potential: <span className={cn('font-semibold', gemPotential(card.quality) === 'High' ? 'text-gain' : gemPotential(card.quality) === 'Medium' ? 'text-gold-light' : 'text-ink-300')}>{gemPotential(card.quality)}</span>
            <div className="mt-1 text-[12px] text-ink-400">Condition affects raw value. A grade replaces the condition multiplier: Gem Mint 10 is worth about {GAME_CONFIG.grading.gradeMultipliers[10]}× raw.</div>
          </div>
        )}
      </div>

      <SectionTitle title="About This Card" />
      <p className="panel p-4 text-[13.5px] leading-relaxed text-ink-200">{describeTemplate(template.id)}</p>

      <SectionTitle title="Acquisition History" icon={History} />
      <div className="panel divide-y divide-white/[0.05]">
        <div className="flex items-center justify-between px-4 py-3 text-[13px]">
          <span className="text-ink-200">Acquired via {card.source === 'pack' ? 'pack' : card.source === 'market' ? 'marketplace' : card.source}</span>
          <span className="text-ink-400">{dateTime(card.acquiredAt)}</span>
        </div>
        {[...card.history].reverse().map((h, i) => (
          <div key={i} className="flex items-center justify-between px-4 py-3 text-[13px]">
            <span className="text-ink-200">{h.note}</span>
            <span className="text-right text-ink-400">
              {h.amount != null && <span className="num mr-2 text-ink-200">{money(Math.abs(h.amount))}</span>}
              {shortDate(h.ts)}
            </span>
          </div>
        ))}
      </div>
      <button className="btn btn-ghost mt-3 w-full text-[13px]" onClick={() => navigate(`/template/${encodeURIComponent(template.id)}`)}>
        <TrendingUp size={15} /> View all parallels of this card
      </button>

      <ListSheet open={listOpen} onClose={() => setListOpen(false)} card={card} value={value} listingId={listing?.id} currentPrice={listing?.price} />
      <GradeSheet open={gradeOpen} onClose={() => setGradeOpen(false)} card={card} value={value} />
    </Screen>
  );
}

function ListSheet({ open, onClose, card, value, listingId, currentPrice }: { open: boolean; onClose: () => void; card: OwnedCard; value: number; listingId?: string; currentPrice?: number }) {
  const [price, setPrice] = useState(() => (currentPrice ?? Math.max(1, Math.round(value * 1.02 * 100) / 100)).toFixed(2));
  const p = parseFloat(price) || 0;
  const fee = Math.round(p * GAME_CONFIG.marketplaceFee * 100) / 100;
  const chance = sellChance(p, value);
  const speed = chance >= 0.5 ? 'Very likely to sell quickly' : chance >= 0.3 ? 'Likely to sell soon' : chance >= 0.1 ? 'May take a while' : chance > 0 ? 'Unlikely to sell at this price' : 'Too high — NPC buyers will pass';
  const submit = () => {
    if (listingId) game.updateListing(listingId, p);
    else game.listCard(card.uid, p);
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={listingId ? 'Edit listing' : 'List on marketplace'} footer={<button className="btn btn-primary w-full" disabled={p < 1} onClick={submit}>{listingId ? 'Update price' : 'List card'}</button>}>
      <div className="label mb-1.5">Asking price</div>
      <div className="relative">
        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-300">$</span>
        <input className="input num pl-7 text-[20px] font-semibold" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ''))} />
      </div>
      <div className="mt-3 flex gap-2">
        {[0.9, 1, 1.1, 1.25].map((m) => (
          <button key={m} className="chip flex-1 justify-center" onClick={() => setPrice((Math.round(value * m * 100) / 100).toFixed(2))}>
            {m === 1 ? 'Market' : `${m > 1 ? '+' : ''}${Math.round((m - 1) * 100)}%`}
          </button>
        ))}
      </div>
      <div className="mt-4 divide-y divide-white/[0.05]">
        <Row label="Estimated market value">{money(value)}</Row>
        <Row label={`Marketplace fee (${GAME_CONFIG.marketplaceFee * 100}%)`}>−{money(fee)}</Row>
        <Row label="You receive">{money(Math.max(0, p - fee))}</Row>
        <Row label="Projected P/L">
          <Money value={p - fee - card.cost} sign colored />
        </Row>
      </div>
      <div className={cn('mt-3 rounded-xl px-3 py-2.5 text-[13px]', chance >= 0.3 ? 'bg-gain/10 text-gain' : chance > 0 ? 'bg-gold/10 text-gold-light' : 'bg-loss/10 text-loss')}>{speed}</div>
      <p className="mt-3 text-[11.5px] text-ink-400">Buyers are simulated NPC collectors. Your card stays in your vault (locked) until it sells or you remove the listing.</p>
    </Sheet>
  );
}

function GradeSheet({ open, onClose, card, value }: { open: boolean; onClose: () => void; card: OwnedCard; value: number }) {
  const [tier, setTier] = useState('standard');
  const balance = useGame((s) => s.balance);
  const t = gradingTier(tier);
  const submit = () => {
    if (game.submitGrading(card.uid, tier)) {
      onClose();
      navigate('/grading');
    }
  };
  return (
    <Sheet open={open} onClose={onClose} title="Submit for grading" footer={<button className="btn btn-primary w-full" disabled={balance < t.fee} onClick={submit}>Submit · {money(t.fee)}</button>}>
      <p className="text-[13px] text-ink-300">CardVault Grading (simulated) will return a grade from 1 to 10. Better-condition cards earn better grades. Gem potential for this card: <span className="font-semibold text-white">{gemPotential(card.quality)}</span>.</p>
      <div className="mt-4 space-y-2.5">
        {GAME_CONFIG.grading.tiers.map((x) => (
          <button key={x.id} onClick={() => setTier(x.id)} className={cn('flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition', tier === x.id ? 'border-gold/60 bg-gold/10' : 'border-white/10 bg-white/[0.03]')}>
            <div className="flex-1">
              <div className="text-[14.5px] font-semibold text-white">{x.name}</div>
              <div className="text-[12px] text-ink-300">{x.description}</div>
            </div>
            <div className="text-right">
              <div className="num text-[14.5px] font-bold text-gold-light">{money(x.fee, { whole: true })}</div>
              <div className="text-[11.5px] text-ink-400">{duration(x.seconds)}</div>
            </div>
          </button>
        ))}
      </div>
      <div className="mt-4 divide-y divide-white/[0.05]">
        <Row label="Current raw value">{money(value)}</Row>
        <Row label="If Gem Mint 10">{money((value / GAME_CONFIG.conditionMultipliers[conditionFromQuality(card.quality)]) * GAME_CONFIG.grading.gradeMultipliers[10])}</Row>
        <Row label="If 9 Mint">{money((value / GAME_CONFIG.conditionMultipliers[conditionFromQuality(card.quality)]) * GAME_CONFIG.grading.gradeMultipliers[9])}</Row>
      </div>
    </Sheet>
  );
}
