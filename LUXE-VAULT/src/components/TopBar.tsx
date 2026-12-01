import { Wallet } from 'lucide-react';
import { money } from '../lib/format';
import { useGame } from '../lib/store';

export function TopBar() {
  const s = useGame();
  return (
    <div className="topbar">
      <div className="wordmark">
        LUXE VAULT
        <small>PRIVATE COLLECTION</small>
      </div>
      <div className="balance-chip" aria-label="Balance">
        <Wallet size={16} />
        <span data-testid="balance">{money(s.balance)}</span>
      </div>
    </div>
  );
}
