import { ArrowRight, CalendarCheck, ChevronRight, Coins, Package, Share, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { BOXES, ECONOMY, WATCH_BY_ID } from '../data/catalog';
import { TopBar } from '../components/TopBar';
import { WatchImage } from '../components/WatchImage';
import { ProgressRing, RarityTag } from '../components/ui';
import { BoxArt } from '../components/BoxArt';
import { allowanceAmount, claimAllowance, claimChallenge, claimStipend, stipendAvailable } from '../lib/actions';
import { money, timeAgo, todayKey } from '../lib/format';
import { haptic } from '../lib/haptics';
import { priceOf } from '../lib/market';
import { CHALLENGES, challengeProgress, collectionValue, rankFor } from '../lib/progression';
import { sfx } from '../lib/sound';
import { notify, useGame } from '../lib/store';
import { useUI } from '../lib/ui-context';

export function Home() {
  const s = useGame();
  const ui = useUI();
  const value = collectionValue(s);
  const rank = rankFor(s.xp);
  const featured = [...s.owned].sort((a, b) => priceOf(s, b.watchId) - priceOf(s, a.watchId))[0];
  const recent = [...s.owned].sort((a, b) => b.acquiredAt - a.acquiredAt).slice(0, 8);
  const affordable = [...BOXES].reverse().find((b) => b.price <= s.balance) ?? BOXES[0];
  const allowanceReady = s.lastAllowance !== todayKey();

  return (
    <>
      <TopBar />
      <p className="eyebrow" style={{ marginTop: 14 }}>
        Good {greeting()}, {s.playerName}
      </p>
      <h1 className="page-title">Your Vault</h1>

      <div className="hero-stats" style={{ marginTop: 14 }}>
        <div style={{ gridColumn: '1 / -1' }}>
          <div className="stat-label">Balance</div>
          <div className="stat-value big num" data-testid="home-balance">
            {money(s.balance)}
          </div>
        </div>
        <div>
          <div className="stat-label">Collection</div>
          <div className="stat-value num">{money(value, { compact: true })}</div>
        </div>
        <div>
          <div className="stat-label">Watches</div>
          <div className="stat-value num">{s.owned.length}</div>
        </div>
        <button
          style={{ gridColumn: '1 / -1', textAlign: 'left', background: '#13110f', padding: '14px 16px' }}
          onClick={() => ui.go('vault', 'profile')}
        >
          <div className="row between">
            <div>
              <div className="stat-label">Collector rank</div>
              <div className="serif" style={{ fontSize: 20, marginTop: 4 }}>
                {rank.rank.name}
              </div>
            </div>
            <div className="small muted num" style={{ textAlign: 'right' }}>
              {s.xp.toLocaleString()} XP
              <div className="tiny dim">
                {rank.next ? `${(rank.next.xp - s.xp).toLocaleString()} to ${rank.next.name}` : 'Maximum rank'}
              </div>
            </div>
          </div>
          <div className="progress" style={{ marginTop: 10 }}>
            <span style={{ width: `${rank.progress * 100}%` }} />
          </div>
        </button>
      </div>

      <InstallHint />

      {(allowanceReady || stipendAvailable(s)) && (
        <div className="card row" style={{ marginTop: 14 }}>
          <Coins size={22} className="gold" />
          <div className="grow">
            <div style={{ fontWeight: 650 }}>{allowanceReady ? 'Daily collector allowance' : 'Collector stipend'}</div>
            <div className="small muted">
              {allowanceReady
                ? `${money(allowanceAmount(s))} is waiting for you today.`
                : `${money(ECONOMY.stipend.amount)} to get you back in the game.`}
            </div>
          </div>
          <button
            className="btn btn-gold btn-sm"
            onClick={() => {
              const r = allowanceReady ? claimAllowance() : claimStipend();
              if (r.ok) {
                sfx.coin();
                haptic('success');
                notify('Collected', `+${money(r.amount)}`, 'good');
              }
            }}
          >
            Collect
          </button>
        </div>
      )}

      {/* Quick open */}
      <button
        className="card row"
        style={{ marginTop: 14, width: '100%', textAlign: 'left', padding: 14 }}
        onClick={() => {
          haptic('tap');
          ui.previewBox(affordable.id);
        }}
      >
        <div style={{ width: 84, display: 'flex', justifyContent: 'center' }}>
          <BoxArt box={affordable} size={76} />
        </div>
        <div className="grow">
          <div className="eyebrow">Quick open</div>
          <div className="serif" style={{ fontSize: 20 }}>
            {affordable.name} Box
          </div>
          <div className="small muted num">{money(affordable.price)}</div>
        </div>
        <span className="icon-btn" style={{ background: 'var(--gold)', color: '#1a140b', border: 0 }}>
          <Package size={20} />
        </span>
      </button>

      {/* Featured */}
      <section className="section">
        <div className="section-head">
          <h2>Featured piece</h2>
          {featured && (
            <button className="link-btn" onClick={() => ui.go('vault')}>
              Showroom <ChevronRight size={16} />
            </button>
          )}
        </div>
        {featured ? (
          <button className="featured" onClick={() => ui.openWatch({ uid: featured.uid, watchId: featured.watchId })}>
            <WatchImage watchId={featured.watchId} eager />
            <div className="featured-caption">
              <RarityTag rarity={WATCH_BY_ID[featured.watchId].rarity} />
              <div className="eyebrow" style={{ color: 'var(--muted)', marginTop: 8 }}>
                {WATCH_BY_ID[featured.watchId].brand}
              </div>
              <div className="serif" style={{ fontSize: 26, lineHeight: 1.15 }}>
                {WATCH_BY_ID[featured.watchId].model}
              </div>
              <div className="row between" style={{ marginTop: 6 }}>
                <span className="small muted">Ref. {WATCH_BY_ID[featured.watchId].reference}</span>
                <span className="num" style={{ fontWeight: 650, fontSize: 18 }}>
                  {money(priceOf(s, featured.watchId))}
                </span>
              </div>
            </div>
          </button>
        ) : (
          <div className="card" style={{ textAlign: 'center', padding: '28px 18px' }}>
            <Sparkles className="gold" size={26} />
            <div className="serif" style={{ fontSize: 22, margin: '8px 0 4px' }}>
              Begin your collection
            </div>
            <p className="small muted" style={{ margin: '0 0 16px' }}>
              You have {money(s.balance)} to spend. Open your first mystery box to discover a real watch.
            </p>
            <button className="btn btn-gold btn-block" onClick={() => ui.go('boxes')}>
              Browse boxes <ArrowRight size={18} />
            </button>
          </div>
        )}
      </section>

      {/* Recent acquisitions */}
      {recent.length > 0 && (
        <section className="section">
          <div className="section-head">
            <h2>Recent acquisitions</h2>
            <button className="link-btn" onClick={() => ui.go('collection')}>
              All <ChevronRight size={16} />
            </button>
          </div>
          <div className="h-scroll">
            {recent.map((o) => {
              const w = WATCH_BY_ID[o.watchId];
              return (
                <button
                  key={o.uid}
                  className="wcard"
                  style={{ width: 148 }}
                  onClick={() => ui.openWatch({ uid: o.uid, watchId: o.watchId })}
                >
                  <div className="rarity-bar" style={{ background: `var(--r-${w.rarity})` }} />
                  <WatchImage watchId={o.watchId} thumb />
                  <div className="wcard-body">
                    <div className="wcard-brand ellipsis">{w.brand}</div>
                    <div className="small ellipsis serif" style={{ fontSize: 15 }}>
                      {w.model}
                    </div>
                    <div className="row between">
                      <span className="small num" style={{ fontWeight: 650 }}>
                        {money(priceOf(s, o.watchId), { compact: true })}
                      </span>
                      <span className="tiny dim">{timeAgo(o.acquiredAt)}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Daily challenges */}
      <section className="section">
        <div className="section-head">
          <h2>Daily challenges</h2>
          <span className="small dim row" style={{ gap: 6 }}>
            <CalendarCheck size={14} /> Resets at midnight
          </span>
        </div>
        <div className="card" style={{ padding: '4px 16px' }}>
          {s.daily.challenges.map((c) => {
            const def = CHALLENGES.find((d) => d.id === c.id);
            if (!def) return null;
            const prog = Math.min(def.target, challengeProgress(s, c.id));
            const done = prog >= def.target;
            return (
              <div className="challenge" key={c.id}>
                <ProgressRing value={prog / def.target} done={done} />
                <div className="grow">
                  <div style={{ fontWeight: 600, fontSize: 15 }}>{def.title}</div>
                  <div className="small muted num">
                    {prog}/{def.target} · {money(def.reward)} · {def.xp} XP
                  </div>
                </div>
                {c.claimed ? (
                  <span className="small dim">Claimed</span>
                ) : (
                  <button
                    className={`btn btn-sm ${done ? 'btn-gold' : 'btn-ghost'}`}
                    disabled={!done}
                    onClick={() => {
                      const r = claimChallenge(c.id, prog);
                      if (r.ok) {
                        sfx.coin();
                        notify('Challenge complete', `+${money(r.reward)}`, 'good');
                      }
                    }}
                  >
                    Claim
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {s.activity.length > 0 && (
        <section className="section">
          <div className="section-head">
            <h2>Activity</h2>
          </div>
          <div className="card" style={{ padding: '2px 16px' }}>
            {s.activity.slice(0, 6).map((a) => (
              <div key={a.id} className="list-row" style={{ minHeight: 52 }}>
                <div className="grow">
                  <div className="small ellipsis">{a.text}</div>
                  <div className="tiny dim">{timeAgo(a.at)}</div>
                </div>
                {a.amount !== undefined && (
                  <span className={`small num ${a.kind === 'box' ? '' : a.amount >= 0 ? 'pos' : 'neg'}`}>
                    {a.kind === 'box' ? money(a.amount, { compact: true }) : money(a.amount, { sign: true, compact: true })}
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

/** Shown in iOS Safari (not when already installed) to explain Add to Home Screen. */
function InstallHint() {
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const standalone =
    (navigator as Navigator & { standalone?: boolean }).standalone === true || window.matchMedia('(display-mode: standalone)').matches;
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem('luxe-vault-install-hint') === 'hidden';
    } catch {
      return false;
    }
  });
  if (!isIOS || standalone || hidden) return null;
  return (
    <div className="card row" style={{ marginTop: 14 }}>
      <Share size={20} className="gold" />
      <div className="grow small muted">
        Install Luxe Vault: tap <b>Share</b>, then <b>Add to Home Screen</b> for full-screen, offline play.
      </div>
      <button
        className="icon-btn"
        aria-label="Dismiss"
        onClick={() => {
          setHidden(true);
          try {
            localStorage.setItem('luxe-vault-install-hint', 'hidden');
          } catch {
            /* ignore */
          }
        }}
      >
        <X size={18} />
      </button>
    </div>
  );
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening';
}
