import { ScrollText } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Chips, EmptyState, Money, PageHeader, Screen } from '@/components/common/ui';
import { useGame } from '@/hooks/useGame';
import { dateTime, money } from '@/lib/format';
import type { TxType } from '@/types';

const LABEL: Record<TxType, string> = {
  'pack-purchase': 'Pack purchase',
  'quick-sell': 'Quick sale',
  'market-buy': 'Market purchase',
  'market-sale': 'Market sale',
  'market-fee': 'Marketplace fee',
  'grading-fee': 'Grading fee',
  'trade-cash': 'Trade cash',
  'daily-reward': 'Daily reward',
  'challenge-reward': 'Challenge reward',
  'set-reward': 'Set reward',
  'level-reward': 'Level reward',
  'achievement-reward': 'Achievement reward',
  'starting-balance': 'Starting balance',
};

type F = 'all' | 'in' | 'out';

export function LedgerScreen() {
  const ledger = useGame((s) => s.ledger);
  const [f, setF] = useState<F>('all');
  const [limit, setLimit] = useState(80);
  const list = useMemo(() => [...ledger].reverse().filter((t) => (f === 'in' ? t.amount > 0 : f === 'out' ? t.amount < 0 : true)), [ledger, f]);
  const totIn = ledger.filter((t) => t.amount > 0).reduce((a, t) => a + t.amount, 0);
  const totOut = ledger.filter((t) => t.amount < 0).reduce((a, t) => a + t.amount, 0);
  return (
    <Screen>
      <PageHeader title="Transaction Ledger" subtitle={`${ledger.length} transactions`} back />
      <div className="grid grid-cols-2 gap-2.5">
        <div className="panel p-3"><div className="label">Money in</div><div className="num mt-1 text-[17px] font-bold text-gain">{money(totIn, { compact: true })}</div></div>
        <div className="panel p-3"><div className="label">Money out</div><div className="num mt-1 text-[17px] font-bold text-loss">{money(totOut, { compact: true })}</div></div>
      </div>
      <div className="mt-3">
        <Chips value={f} onChange={setF} options={[{ value: 'all', label: 'All' }, { value: 'in', label: 'Money in' }, { value: 'out', label: 'Money out' }]} />
      </div>
      {list.length === 0 ? (
        <div className="mt-3"><EmptyState icon={ScrollText} title="No transactions" /></div>
      ) : (
        <div className="panel mt-3 divide-y divide-white/[0.05]">
          {list.slice(0, limit).map((t) => (
            <div key={t.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13.5px] text-ink-100">{t.description}</div>
                <div className="text-[11.5px] text-ink-400">{LABEL[t.type] ?? t.type} · {dateTime(t.ts)}</div>
              </div>
              <div className="text-right">
                <Money value={t.amount} sign colored className="text-[13.5px] font-semibold" />
                <div className="num text-[11px] text-ink-400">{money(t.balanceAfter)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
      {list.length > limit && (
        <button className="btn btn-secondary mt-3 w-full" onClick={() => setLimit(limit + 100)}>Show more</button>
      )}
    </Screen>
  );
}
