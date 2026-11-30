import { ArrowLeftRight, ChevronRight, Clock, Handshake, Inbox, Users } from 'lucide-react';
import { TradingCard } from '@/components/cards/TradingCard';
import { EmptyState, PageHeader, Screen, SectionTitle } from '@/components/common/ui';
import { cardInfo } from '@/data/cards/catalog';
import { NPC_BY_ID, NPC_COLLECTORS } from '@/data/npcs';
import { useGame, useNow } from '@/hooks/useGame';
import { navigate } from '@/hooks/useRoute';
import { cn } from '@/lib/cn';
import { duration, money, timeAgo } from '@/lib/format';
import { cardValue } from '@/services/pricing';
import { game } from '@/store/actions';
import { useUi } from '@/store/uiStore';
import type { OwnedCard, TradeOffer } from '@/types';

export function TradingScreen() {
  const now = useNow(5000);
  const npcs = useGame((s) => s.npcs);
  const offers = useGame((s) => s.tradeOffers);
  const trades = useGame((s) => s.trades);
  return (
    <Screen>
      <PageHeader title="Trading Hub" subtitle="Simulated NPC collectors" back backTo="/market" />

      <SectionTitle title="Incoming Offers" icon={Inbox} />
      {offers.length === 0 ? (
        <div className="panel p-4 text-[13px] text-ink-400">No offers right now. Collectors send offers for cards they like while you play.</div>
      ) : (
        <div className="space-y-3">{offers.map((o) => <OfferCard key={o.id} offer={o} now={now} />)}</div>
      )}

      <SectionTitle title="Collectors" icon={Users} />
      <div className="space-y-2.5">
        {NPC_COLLECTORS.map((n) => {
          const st = npcs.find((x) => x.id === n.id);
          return (
            <button key={n.id} onClick={() => navigate(`/trading/${n.id}`)} className="panel flex w-full items-center gap-3 p-3.5 text-left active:scale-[0.99]">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-[17px] font-bold text-white" style={{ background: `linear-gradient(160deg, ${n.avatarColor}, #111)` }}>
                {n.name.split(' ').map((x) => x[0]).join('')}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-[14.5px] font-semibold text-white">{n.name}</span>
                  <span className="badge bg-white/[0.07] text-ink-300">{n.personality}</span>
                </div>
                <div className="truncate text-[12px] text-ink-300">{n.sports.join(' · ')} · {st?.cards.length ?? 0} cards · {money(st?.cash ?? n.cash, { compact: true })} budget</div>
                <div className="mt-0.5 truncate text-[11.5px] text-ink-400">{n.bio}</div>
              </div>
              <ChevronRight size={18} className="text-ink-400" />
            </button>
          );
        })}
      </div>

      <SectionTitle title="Trade History" icon={ArrowLeftRight} />
      {trades.length === 0 ? (
        <EmptyState icon={Handshake} title="No trades yet" body="Visit a collector to build your first trade." />
      ) : (
        <div className="panel divide-y divide-white/[0.05]">
          {trades.slice(0, 30).map((t) => {
            const n = NPC_BY_ID[t.npcId];
            const gave = t.gave.reduce((a, x) => a + x.value, 0) + t.cashGiven;
            const got = t.received.reduce((a, x) => a + x.value, 0) + t.cashReceived;
            return (
              <div key={t.id} className="px-4 py-3">
                <div className="flex justify-between text-[13.5px]">
                  <span className="font-semibold text-white">{n?.name ?? 'Collector'}</span>
                  <span className="text-[12px] text-ink-400">{timeAgo(t.ts, now)}</span>
                </div>
                <div className="mt-0.5 text-[12px] text-ink-300">
                  Gave {t.gave.length} card{t.gave.length !== 1 ? 's' : ''}{t.cashGiven ? ` + ${money(t.cashGiven)}` : ''} · Got {t.received.length} card{t.received.length !== 1 ? 's' : ''}{t.cashReceived ? ` + ${money(t.cashReceived)}` : ''}
                </div>
                <div className={cn('num text-[12px] font-semibold', got - gave >= 0 ? 'text-gain' : 'text-loss')}>Value at trade: {money(got - gave, { sign: true })}</div>
              </div>
            );
          })}
        </div>
      )}
    </Screen>
  );
}

function OfferCard({ offer, now }: { offer: TradeOffer; now: number }) {
  const n = NPC_BY_ID[offer.npcId];
  const cards = useGame((s) => s.cards);
  const myCards = offer.playerCardUids.map((u) => cards.find((c) => c.uid === u)).filter((c): c is OwnedCard => !!c);
  const askConfirm = useUi((s) => s.askConfirm);
  const give = myCards.reduce((a, c) => a + cardValue(c, now), 0) + offer.playerCash;
  const get = offer.npcCards.reduce((a, c) => a + cardValue(c, now), 0) + offer.npcCash;
  const diff = get - give;
  const pct = give > 0 ? diff / give : 0;
  return (
    <div className="panel-raised p-4">
      <div className="flex items-center justify-between">
        <div className="text-[14px] font-semibold text-white">{n?.name} <span className="font-normal text-ink-400">wants to trade</span></div>
        <div className="flex items-center gap-1 text-[11.5px] text-ink-400"><Clock size={12} /> {duration((offer.expiresAt - now) / 1000)}</div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div>
          <div className="label mb-1.5">You give</div>
          <div className="flex gap-1.5">
            {myCards.map((c) => (
              <div key={c.uid} className="w-[52px]"><TradingCard card={c} detail={false} glow={false} /></div>
            ))}
          </div>
          <div className="mt-1 truncate text-[12px] text-ink-200">{myCards.map((c) => cardInfo(c.templateId)?.player.name).join(', ')}</div>
          <div className="num text-[12.5px] font-semibold text-white">{money(give)}</div>
        </div>
        <div>
          <div className="label mb-1.5">You get</div>
          <div className="flex gap-1.5">
            {offer.npcCards.map((c) => (
              <div key={c.uid} className="w-[52px]"><TradingCard card={c} detail={false} glow={false} /></div>
            ))}
            {offer.npcCash > 0 && <div className="flex h-[73px] w-[52px] items-center justify-center rounded-lg border border-gold/30 bg-gold/10 text-center text-[11px] font-bold text-gold-light">+{money(offer.npcCash, { compact: true })}</div>}
          </div>
          <div className="mt-1 truncate text-[12px] text-ink-200">{offer.npcCards.map((c) => cardInfo(c.templateId)?.player.name).join(', ') || 'Cash'}</div>
          <div className="num text-[12.5px] font-semibold text-white">{money(get)}</div>
        </div>
      </div>
      <div className={cn('mt-3 rounded-xl px-3 py-2 text-[12.5px]', diff >= 0 ? 'bg-gain/10 text-gain' : 'bg-loss/10 text-loss')}>
        Market value for you: {money(diff, { sign: true })} ({pct >= 0 ? '+' : ''}{(pct * 100).toFixed(0)}%)
      </div>
      <div className="mt-3 flex gap-2">
        <button className="btn btn-secondary btn-sm flex-1" onClick={() => game.declineOffer(offer.id)}>Decline</button>
        <button
          className="btn btn-primary btn-sm flex-1"
          onClick={() => askConfirm({ title: 'Accept this trade?', body: `You give ${money(give)} in market value and receive ${money(get)}.`, confirmLabel: 'Accept', onConfirm: () => game.acceptOffer(offer.id) })}
        >
          Accept
        </button>
      </div>
    </div>
  );
}
