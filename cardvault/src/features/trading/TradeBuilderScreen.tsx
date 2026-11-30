import { ArrowDownUp, Check, Plus, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { TradingCard } from '@/components/cards/TradingCard';
import { EmptyState, PageHeader, Row, Screen, SectionTitle, Sheet } from '@/components/common/ui';
import { cardInfo, parallelName } from '@/data/cards/catalog';
import { NPC_BY_ID } from '@/data/npcs';
import { PLAYER_BY_ID } from '@/data/players';
import { useGame, useNow } from '@/hooks/useGame';
import { cn } from '@/lib/cn';
import { money } from '@/lib/format';
import { cardLock } from '@/services/collection';
import { cardValue } from '@/services/pricing';
import { game } from '@/store/actions';
import { getState } from '@/store/gameStore';
import { useUi } from '@/store/uiStore';
import type { OwnedCard } from '@/types';

export function TradeBuilderScreen({ npcId }: { npcId: string }) {
  const def = NPC_BY_ID[npcId];
  const now = useNow(30_000);
  const npc = useGame((s) => s.npcs.find((n) => n.id === npcId));
  const myCards = useGame((s) => s.cards);
  const balance = useGame((s) => s.balance);
  const askConfirm = useUi((s) => s.askConfirm);
  const [give, setGive] = useState<string[]>([]);
  const [get, setGet] = useState<string[]>([]);
  const [cashOut, setCashOut] = useState('');
  const [cashIn, setCashIn] = useState('');
  const [picker, setPicker] = useState(false);

  const proposal = { npcId, playerUids: give, npcUids: get, playerCash: parseFloat(cashOut) || 0, npcCash: parseFloat(cashIn) || 0 };
  const ev = useMemo(() => (give.length || get.length ? game.evaluateTrade(proposal) : null), [give, get, cashOut, cashIn, myCards, npc]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!def || !npc) {
    return (
      <Screen>
        <PageHeader title="Collector" back backTo="/trading" />
        <EmptyState icon={Users} title="Collector not found" />
      </Screen>
    );
  }

  const toggle = (arr: string[], set: (v: string[]) => void, uid: string) => set(arr.includes(uid) ? arr.filter((x) => x !== uid) : [...arr, uid]);
  const npcSorted = [...npc.cards].sort((a, b) => cardValue(b, now) - cardValue(a, now));
  const tradable = myCards.filter((c) => !cardLock(getState(), c.uid)).sort((a, b) => cardValue(b, now) - cardValue(a, now));
  const giveCards = give.map((u) => myCards.find((c) => c.uid === u)).filter(Boolean) as OwnedCard[];
  const getCards = get.map((u) => npc.cards.find((c) => c.uid === u)).filter(Boolean) as OwnedCard[];
  const interest = ev?.ok ? Math.min(1.4, ev.ratio) / 1.4 : 0;

  const submit = () => {
    if (!ev?.ok) return;
    askConfirm({
      title: `Send offer to ${def.name}?`,
      body: `You give: ${giveCards.length} card(s)${proposal.playerCash ? ` + ${money(proposal.playerCash)}` : ''} (${money(ev.marketGive)})\nYou get: ${getCards.length} card(s)${proposal.npcCash ? ` + ${money(proposal.npcCash)}` : ''} (${money(ev.marketGet)})`,
      confirmLabel: 'Send offer',
      onConfirm: () => {
        if (game.proposeTrade(proposal)) {
          setGive([]);
          setGet([]);
          setCashIn('');
          setCashOut('');
        }
      },
    });
  };

  return (
    <Screen>
      <PageHeader title={def.name} subtitle={`${def.handle} · ${def.personality}`} back backTo="/trading" />
      <div className="panel p-4">
        <p className="text-[13.5px] leading-relaxed text-ink-200">{def.bio}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {def.sports.map((s) => <span key={s} className="badge bg-white/[0.07] text-ink-200">{s}</span>)}
          {def.favoritePlayers.map((p) => <span key={p} className="badge bg-gold/10 text-gold-light">♥ {PLAYER_BY_ID[p]?.name}</span>)}
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-[12px]">
          <div><div className="text-ink-400">Budget</div><div className="num font-semibold text-white">{money(npc.cash, { compact: true })}</div></div>
          <div><div className="text-ink-400">Collection</div><div className="font-semibold text-white">{npc.cards.length} cards</div></div>
          <div><div className="text-ink-400">Haggling</div><div className="font-semibold text-white">{def.greed >= 1.2 ? 'Tough' : def.greed >= 1.08 ? 'Firm' : 'Easygoing'}</div></div>
        </div>
      </div>

      {/* Trade table */}
      <div className="panel-raised mt-4 p-4">
        <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-3">
          <TradeSide title="You give" cards={giveCards} onRemove={(u) => toggle(give, setGive, u)} onAdd={() => setPicker(true)} now={now} />
          <ArrowDownUp size={18} className="mt-8 rotate-90 text-ink-400" />
          <TradeSide title="You get" cards={getCards} onRemove={(u) => toggle(get, setGet, u)} now={now} />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <div className="label mb-1">Add your cash</div>
            <input className="input h-10" inputMode="decimal" placeholder="$0" value={cashOut} onChange={(e) => { setCashOut(e.target.value.replace(/[^\d.]/g, '')); if (e.target.value) setCashIn(''); }} />
            <div className="mt-1 text-[11px] text-ink-400">Balance {money(balance, { compact: true })}</div>
          </div>
          <div>
            <div className="label mb-1">Request cash</div>
            <input className="input h-10" inputMode="decimal" placeholder="$0" value={cashIn} onChange={(e) => { setCashIn(e.target.value.replace(/[^\d.]/g, '')); if (e.target.value) setCashOut(''); }} />
            <div className="mt-1 text-[11px] text-ink-400">Their budget {money(npc.cash, { compact: true })}</div>
          </div>
        </div>
        {ev && (
          <div className="mt-4">
            {ev.ok ? (
              <>
                <Row label="Market value you give">{money(ev.marketGive)}</Row>
                <Row label="Market value you get">{money(ev.marketGet)}</Row>
                <div className="mt-2">
                  <div className="mb-1 flex justify-between text-[12px]">
                    <span className="text-ink-300">{def.name.split(' ')[0]}'s interest</span>
                    <span className={cn('font-semibold', ev.accept ? 'text-gain' : ev.ratio > 0.9 ? 'text-gold-light' : 'text-loss')}>{ev.accept ? 'Will accept' : ev.ratio > 0.9 ? 'Close' : 'Not yet'}</span>
                  </div>
                  <div className="relative h-2.5 overflow-hidden rounded-full bg-white/[0.07]">
                    <div className="h-full rounded-full transition-all" style={{ width: `${interest * 100}%`, background: ev.accept ? '#4fbf8a' : ev.ratio > 0.9 ? '#c8a961' : '#e06a6a' }} />
                    <div className="absolute inset-y-0 w-px bg-white/50" style={{ left: `${(1 / 1.4) * 100}%` }} />
                  </div>
                  <div className="mt-2 text-[12.5px] text-ink-200">{ev.reason}</div>
                </div>
              </>
            ) : (
              <div className="rounded-xl bg-loss/10 px-3 py-2 text-[12.5px] text-loss">{ev.reason}</div>
            )}
          </div>
        )}
        <button className="btn btn-primary mt-4 w-full" disabled={!ev?.ok} onClick={submit}>
          <Check size={16} /> Propose trade
        </button>
      </div>

      <SectionTitle title={`${def.name.split(' ')[0]}'s Collection`} />
      <div className="grid grid-cols-3 gap-x-2.5 gap-y-4" data-testid="npc-collection">
        {npcSorted.map((c) => {
          const info = cardInfo(c.templateId)!;
          const sel = get.includes(c.uid);
          return (
            <button key={c.uid} className="relative text-left" onClick={() => toggle(get, setGet, c.uid)}>
              <div className={cn('rounded-[9px] ring-2 transition', sel ? 'ring-gold' : 'ring-transparent')}>
                <TradingCard card={c} detail={false} />
              </div>
              {sel && <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-gold text-ink-950"><Check size={13} strokeWidth={3} /></span>}
              <div className="mt-1 truncate text-[11.5px] font-semibold text-white">{info.player.name}</div>
              <div className="truncate text-[10.5px] text-ink-400">{parallelName(info.set.id, c.parallel, info.player.id)}{c.grade ? ` · CVG ${c.grade.grade}` : ''}</div>
              <div className="num text-[11.5px] text-gold-light">{money(cardValue(c, now), { compact: true })}</div>
            </button>
          );
        })}
      </div>
      <p className="mt-4 text-center text-[11px] text-ink-400">{def.name} is a simulated NPC collector. Trades never involve real people or money.</p>

      <Sheet open={picker} onClose={() => setPicker(false)} title="Add your cards" tall footer={<button className="btn btn-primary w-full" onClick={() => setPicker(false)}>Done ({give.length})</button>}>
        {tradable.length === 0 ? (
          <div className="py-10 text-center text-[13px] text-ink-400">No tradable cards. Protected, listed and grading cards can't be traded.</div>
        ) : (
          <div className="grid grid-cols-3 gap-2.5">
            {tradable.slice(0, 120).map((c) => {
              const sel = give.includes(c.uid);
              return (
                <button key={c.uid} className="relative text-left" onClick={() => toggle(give, setGive, c.uid)}>
                  <div className={cn('rounded-[9px] ring-2', sel ? 'ring-gold' : 'ring-transparent')}><TradingCard card={c} detail={false} /></div>
                  {sel && <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-gold text-ink-950"><Check size={13} strokeWidth={3} /></span>}
                  <div className="mt-1 truncate text-[11px] font-semibold text-white">{cardInfo(c.templateId)?.player.name}</div>
                  <div className="num text-[11px] text-gold-light">{money(cardValue(c, now), { compact: true })}</div>
                </button>
              );
            })}
          </div>
        )}
      </Sheet>
    </Screen>
  );
}

function TradeSide({ title, cards, onRemove, onAdd, now }: { title: string; cards: OwnedCard[]; onRemove: (uid: string) => void; onAdd?: () => void; now: number }) {
  return (
    <div className="min-w-0">
      <div className="label mb-2">{title}</div>
      <div className="flex flex-wrap gap-1.5">
        {cards.map((c) => (
          <button key={c.uid} className="w-[44px]" onClick={() => onRemove(c.uid)} aria-label="Remove card">
            <TradingCard card={c} detail={false} glow={false} />
          </button>
        ))}
        {onAdd && (
          <button onClick={onAdd} className="flex h-[62px] w-[44px] items-center justify-center rounded-lg border border-dashed border-white/20 text-ink-300" aria-label="Add your cards">
            <Plus size={16} />
          </button>
        )}
        {!onAdd && cards.length === 0 && <div className="text-[11.5px] leading-tight text-ink-400">Tap their cards below</div>}
      </div>
      <div className="num mt-1.5 text-[12px] text-ink-200">{money(cards.reduce((a, c) => a + cardValue(c, now), 0))}</div>
    </div>
  );
}
