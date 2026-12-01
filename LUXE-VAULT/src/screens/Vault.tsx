import { Award, Camera, Check, Crown, Gem, Lock, Pencil, Plus, RotateCcw, Share, Sparkles, Trophy, Wand2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { IMAGE_RECORDS, WATCHES, WATCH_BY_ID } from '../data/catalog';
import { TopBar } from '../components/TopBar';
import { WatchImage } from '../components/WatchImage';
import { EmptyState, Segmented, Sheet, Toggle } from '../components/ui';
import {
  autoArrange,
  claimViewing,
  renamePlayer,
  resetGame,
  setDisplay,
  updateSettings,
  upgradeShowroom,
  viewingFeesAvailable,
} from '../lib/actions';
import { money, timeAgo } from '../lib/format';
import { haptic } from '../lib/haptics';
import { priceOf } from '../lib/market';
import { ACHIEVEMENTS, RANKS, SHOWROOM, collectionValue, rankFor, showroomFor } from '../lib/progression';
import { sfx } from '../lib/sound';
import { notify, useGame } from '../lib/store';
import { useUI } from '../lib/ui-context';

type VTab = 'showroom' | 'achievements' | 'profile';

export function Vault() {
  const ui = useUI();
  const [tab, setTab] = useState<VTab>('showroom');
  useEffect(() => {
    if (ui.sub && ['showroom', 'achievements', 'profile'].includes(ui.sub)) {
      setTab(ui.sub as VTab);
      ui.clearSub();
    }
  }, [ui.sub]);
  return (
    <>
      <TopBar />
      <h1 className="page-title">The Vault</h1>
      <p className="page-sub">Your private gallery, honours and collector profile.</p>
      <Segmented<VTab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'showroom', label: 'Showroom' },
          { value: 'achievements', label: 'Honours' },
          { value: 'profile', label: 'Profile' },
        ]}
      />
      <div style={{ marginTop: 16 }}>
        {tab === 'showroom' && <Showroom />}
        {tab === 'achievements' && <Achievements />}
        {tab === 'profile' && <Profile />}
      </div>
    </>
  );
}

/* -------------------------------- Showroom ------------------------------- */

function Showroom() {
  const s = useGame();
  const ui = useUI();
  const [slot, setSlot] = useState<number | null>(null);
  const lvl = showroomFor(s.showroomLevel);
  const next = SHOWROOM[s.showroomLevel] ?? null;
  const [, force] = useState(0);
  useEffect(() => {
    const t = setInterval(() => force((x) => x + 1), 15000);
    return () => clearInterval(t);
  }, []);
  const fees = viewingFeesAvailable(s);
  const displayedValue = s.display.reduce((t, u) => {
    const o = u ? s.owned.find((x) => x.uid === u) : undefined;
    return t + (o ? priceOf(s, o.watchId) : 0);
  }, 0);
  const rows: (string | null)[][] = [];
  for (let i = 0; i < s.display.length; i += 3) rows.push(s.display.slice(i, i + 3));
  const listed = new Set(s.listings.map((l) => l.uid));
  const candidates = s.owned.filter((o) => !listed.has(o.uid)).sort((a, b) => priceOf(s, b.watchId) - priceOf(s, a.watchId));

  return (
    <>
      <div className={`showroom lvl-${s.showroomLevel}`} data-testid="showroom">
        <div className="showroom-marble" />
        <div className="row between" style={{ position: 'relative', marginBottom: 14 }}>
          <div>
            <div className="eyebrow">Level {lvl.level}</div>
            <div className="serif" style={{ fontSize: 22 }}>
              {lvl.name}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="num" style={{ fontWeight: 650 }}>
              {money(displayedValue, { compact: true })}
            </div>
            <div className="tiny dim">
              {s.display.filter(Boolean).length}/{s.display.length} cases
            </div>
          </div>
        </div>
        {rows.map((row, ri) => (
          <div className="shelf" key={ri}>
            {row.map((u, ci) => {
              const idx = ri * 3 + ci;
              const o = u ? s.owned.find((x) => x.uid === u) : undefined;
              return (
                <button
                  key={idx}
                  className={`case ${o ? '' : 'empty'}`}
                  onClick={() => {
                    haptic('tap');
                    setSlot(idx);
                  }}
                  aria-label={o ? `Case ${idx + 1}: ${WATCH_BY_ID[o.watchId].model}` : `Empty case ${idx + 1}`}
                >
                  {o ? (
                    <>
                      <WatchImage watchId={o.watchId} thumb plain />
                      <div className="case-stand" />
                      <div className="case-label">{WATCH_BY_ID[o.watchId].model}</div>
                    </>
                  ) : (
                    <>
                      <div className="case-empty-plus">
                        <Plus size={20} />
                      </div>
                      <div className="case-stand" style={{ opacity: 0.5 }} />
                    </>
                  )}
                </button>
              );
            })}
          </div>
        ))}
        <div className="row" style={{ gap: 10, position: 'relative' }}>
          <button
            className="btn btn-ghost btn-sm grow"
            disabled={!candidates.length}
            onClick={() => {
              const r = autoArrange();
              if (r.ok) {
                haptic('success');
                notify('Showroom arranged', `${r.count} finest pieces on display`, 'good');
              }
            }}
          >
            <Wand2 size={16} /> Showcase
          </button>
          <button
            className="btn btn-gold btn-sm grow"
            disabled={fees < 1}
            onClick={() => {
              const r = claimViewing();
              if (r.ok) {
                sfx.coin();
                notify('Viewing fees collected', `+${money(r.amount)}`, 'good');
              } else notify('Nothing to collect', r.error, 'info');
            }}
          >
            Collect {money(fees)}
          </button>
        </div>
      </div>
      <p className="tiny dim" style={{ marginTop: 8 }}>
        Private viewings earn {(lvl.viewingRate * 100).toFixed(3)}% of displayed value per hour + {money(lvl.perWatchFee)} per case (accrues
        up to 12h).
      </p>

      <div className="section-head" style={{ marginTop: 22 }}>
        <h2>Upgrades</h2>
      </div>
      <div className="card" style={{ padding: '2px 16px' }}>
        {SHOWROOM.map((l) => {
          const owned = l.level <= s.showroomLevel;
          const isNext = next && l.level === next.level;
          return (
            <div key={l.level} className="ach" style={{ opacity: owned || isNext ? 1 : 0.55 }}>
              <div
                className={`ach-icon`}
                style={owned ? { background: 'linear-gradient(180deg,#f0dfb5,#c39f61)', color: '#1a140b', border: 0 } : undefined}
              >
                {owned ? <Check size={20} /> : <Gem size={20} />}
              </div>
              <div className="grow">
                <div style={{ fontWeight: 650 }}>{l.name}</div>
                <div className="tiny muted">
                  {l.slots} display cases · {l.description}
                </div>
              </div>
              {isNext ? (
                <button
                  className="btn btn-gold btn-sm"
                  disabled={s.balance < l.cost}
                  onClick={() => {
                    const r = upgradeShowroom();
                    if (r.ok) {
                      sfx.unlock();
                      haptic('legendary');
                      notify('Showroom upgraded', l.name, 'gold');
                    } else notify('Cannot upgrade', r.error, 'bad');
                  }}
                >
                  {money(l.cost, { compact: true })}
                </button>
              ) : (
                <span className="tiny dim">{owned ? 'Owned' : money(l.cost, { compact: true })}</span>
              )}
            </div>
          );
        })}
      </div>

      <Sheet open={slot !== null} onClose={() => setSlot(null)} title={slot !== null ? `Display case ${slot + 1}` : ''}>
        {slot !== null && (
          <>
            {s.display[slot] && (
              <div className="action-bar" style={{ marginBottom: 14 }}>
                <button
                  className="btn btn-ghost"
                  onClick={() => {
                    const o = s.owned.find((x) => x.uid === s.display[slot]);
                    setSlot(null);
                    if (o) ui.openWatch({ uid: o.uid, watchId: o.watchId });
                  }}
                >
                  Inspect
                </button>
                <button
                  className="btn btn-danger"
                  onClick={() => {
                    setDisplay(slot, null);
                    setSlot(null);
                  }}
                >
                  Remove
                </button>
              </div>
            )}
            {candidates.length === 0 ? (
              <EmptyState icon={<Gem size={26} />} title="No watches to display">
                <p className="small">Open a box to begin filling your cases.</p>
              </EmptyState>
            ) : (
              <div className="card" style={{ padding: '0 14px' }}>
                {candidates.map((o) => {
                  const w = WATCH_BY_ID[o.watchId];
                  const where = s.display.indexOf(o.uid);
                  return (
                    <button
                      key={o.uid}
                      className="list-row"
                      onClick={() => {
                        setDisplay(slot, o.uid);
                        haptic('success');
                        setSlot(null);
                      }}
                    >
                      <WatchImage watchId={o.watchId} thumb className="thumb" />
                      <div className="grow">
                        <div className="serif ellipsis">{w.model}</div>
                        <div className="tiny muted">
                          {w.brand}
                          {where >= 0 ? ` · in case ${where + 1}` : ''}
                        </div>
                      </div>
                      <span className="small num">{money(priceOf(s, o.watchId), { compact: true })}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </Sheet>
    </>
  );
}

/* ------------------------------ Achievements ----------------------------- */

function Achievements() {
  const s = useGame();
  const done = ACHIEVEMENTS.filter((a) => s.achievements[a.id]).length;
  return (
    <>
      <div className="card row">
        <Trophy size={26} className="gold" />
        <div className="grow">
          <div className="serif" style={{ fontSize: 22 }}>
            {done} of {ACHIEVEMENTS.length}
          </div>
          <div className="progress" style={{ marginTop: 8 }}>
            <span style={{ width: `${(done / ACHIEVEMENTS.length) * 100}%` }} />
          </div>
        </div>
      </div>
      <div className="card" style={{ padding: '2px 16px', marginTop: 14 }}>
        {ACHIEVEMENTS.map((a) => {
          const at = s.achievements[a.id];
          return (
            <div key={a.id} className={`ach ${at ? 'done' : ''}`} data-testid={`ach-${a.id}`}>
              <div className="ach-icon">{at ? <Award size={20} /> : <Lock size={18} />}</div>
              <div className="grow">
                <div style={{ fontWeight: 650 }}>{a.title}</div>
                <div className="tiny muted">{a.description}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="tiny num gold">{money(a.reward, { compact: true })}</div>
                <div className="tiny dim">{at ? timeAgo(at) : `${a.xp} XP`}</div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

/* --------------------------------- Profile ------------------------------- */

function Profile() {
  const s = useGame();
  const rank = rankFor(s.xp);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(s.playerName);
  const [credits, setCredits] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const brands = new Set(s.owned.map((o) => WATCH_BY_ID[o.watchId].brand)).size;
  const best = s.stats.bestPullId ? WATCH_BY_ID[s.stats.bestPullId] : null;
  const withPhotos = IMAGE_RECORDS.filter((r) => r.file && r.verification !== 'missing').length;

  return (
    <>
      <div className="card" style={{ textAlign: 'center', padding: '22px 16px' }}>
        <div className="avatar lg" style={{ margin: '0 auto', width: 72, height: 72, fontSize: 28 }}>
          <Crown size={30} />
        </div>
        {editing ? (
          <div className="row" style={{ marginTop: 14, gap: 8 }}>
            <label className="field grow">
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} aria-label="Collector name" autoFocus />
            </label>
            <button
              className="btn btn-gold btn-sm"
              onClick={() => {
                renamePlayer(name);
                setEditing(false);
              }}
            >
              Save
            </button>
          </div>
        ) : (
          <button
            className="serif row"
            style={{ fontSize: 26, margin: '12px auto 0', gap: 8, justifyContent: 'center' }}
            onClick={() => setEditing(true)}
          >
            {s.playerName} <Pencil size={15} className="dim" />
          </button>
        )}
        <div className="eyebrow" style={{ marginTop: 6 }}>
          {rank.rank.name}
        </div>
        <div className="progress" style={{ marginTop: 14 }}>
          <span style={{ width: `${rank.progress * 100}%` }} />
        </div>
        <div className="tiny dim num" style={{ marginTop: 6 }}>
          {s.xp.toLocaleString()} XP {rank.next ? `· ${rank.next.xp.toLocaleString()} for ${rank.next.name}` : '· Maximum rank'}
        </div>
      </div>

      <div className="section-head" style={{ marginTop: 22 }}>
        <h2>Collector ranks</h2>
      </div>
      <div className="card" style={{ padding: '4px 16px' }}>
        {RANKS.map((r, i) => (
          <div key={r.name} className="row between" style={{ minHeight: 40, opacity: i <= rank.index ? 1 : 0.45 }}>
            <span className={i === rank.index ? 'gold' : ''} style={{ fontWeight: i === rank.index ? 700 : 400 }}>
              {i + 1}. {r.name}
            </span>
            <span className="tiny num dim">{r.xp.toLocaleString()} XP</span>
          </div>
        ))}
      </div>

      <div className="section-head" style={{ marginTop: 22 }}>
        <h2>Statistics</h2>
      </div>
      <div className="spec-grid">
        <Stat k="Collection value" v={money(collectionValue(s))} />
        <Stat k="Watches owned" v={String(s.owned.length)} />
        <Stat k="Brands" v={String(brands)} />
        <Stat k="Boxes opened" v={String(s.stats.boxesOpened)} />
        <Stat k="Spent on boxes" v={money(s.stats.spentOnBoxes, { compact: true })} />
        <Stat k="Sales" v={`${s.stats.salesCount} (${s.stats.profitableSales} profit)`} />
        <Stat k="Trades" v={String(s.stats.tradesCompleted)} />
        <Stat k="Market buys" v={String(s.stats.marketBuys)} />
        <div className="wide">
          <div className="k">Best pull</div>
          <div className="v">{best ? `${best.brand} ${best.model} · ${money(s.stats.bestPullValue)}` : '—'}</div>
        </div>
      </div>

      <div className="section-head" style={{ marginTop: 22 }}>
        <h2>Settings</h2>
      </div>
      <div className="card" style={{ padding: '0 16px' }}>
        <div className="setting">
          <div>
            <div>Sound effects</div>
            <div className="tiny dim">Subtle synthesized chimes</div>
          </div>
          <Toggle on={s.settings.sound} label="Sound effects" onChange={(v) => updateSettings({ sound: v })} />
        </div>
        <div className="setting">
          <div>
            <div>Haptics</div>
            <div className="tiny dim">Where supported by the device</div>
          </div>
          <Toggle on={s.settings.haptics} label="Haptics" onChange={(v) => updateSettings({ haptics: v })} />
        </div>
        <div className="setting">
          <div>
            <div>Fast box opening</div>
            <div className="tiny dim">Shorter reveal animation</div>
          </div>
          <Toggle on={s.settings.fastOpen} label="Fast box opening" onChange={(v) => updateSettings({ fastOpen: v })} />
        </div>
      </div>

      <div className="card row" style={{ marginTop: 14 }}>
        <Share size={20} className="gold" />
        <div className="grow small muted">
          Install on iPhone: open in Safari, tap <b>Share</b>, then <b>Add to Home Screen</b>. Progress is saved on this device.
        </div>
      </div>

      <button className="card row" style={{ marginTop: 14, width: '100%', textAlign: 'left' }} onClick={() => setCredits(true)}>
        <Camera size={20} className="gold" />
        <div className="grow">
          <div>Photo credits & licences</div>
          <div className="tiny dim">
            {withPhotos} of {WATCHES.length} references have a verified photograph
          </div>
        </div>
      </button>

      <button className="btn btn-danger btn-block" style={{ marginTop: 22 }} onClick={() => setConfirmReset(true)}>
        <RotateCcw size={17} /> Reset game
      </button>
      <p className="tiny dim" style={{ textAlign: 'center', marginTop: 14 }}>
        LUXE VAULT is a game. All currency is fictional; prices are estimates and simulations, never live data. Brand names belong to their
        owners; this game is not affiliated with any watchmaker.
      </p>

      <Sheet open={confirmReset} onClose={() => setConfirmReset(false)} title="Reset game?">
        <p className="muted">This permanently erases your collection, balance and progress on this device.</p>
        <div className="action-bar" style={{ marginTop: 16 }}>
          <button className="btn btn-ghost" onClick={() => setConfirmReset(false)}>
            Cancel
          </button>
          <button
            className="btn btn-danger"
            onClick={() => {
              resetGame();
              setConfirmReset(false);
              notify('New game started', undefined, 'info');
            }}
          >
            Erase & restart
          </button>
        </div>
      </Sheet>

      <Sheet open={credits} onClose={() => setCredits(false)} title="Photo credits" full>
        <p className="small muted">
          Photographs are bundled from Wikimedia Commons under the licences listed, resized and cropped for the game. Where no freely
          licensed photo of a model could be verified, none is shown.
        </p>
        <div className="card" style={{ padding: '0 14px' }}>
          {WATCHES.map((w) => {
            const r = IMAGE_RECORDS.find((x) => x.watchId === w.id);
            return (
              <div key={w.id} className="list-row" style={{ alignItems: 'flex-start' }}>
                <WatchImage watchId={w.id} thumb className="thumb" />
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="small" style={{ fontWeight: 600 }}>
                    {w.brand} {w.model}
                  </div>
                  {r && r.file ? (
                    <div className="credit">
                      {r.author} · {r.license}
                      <br />
                      {r.verification === 'verified-reference' ? 'Reference verified' : 'Model verified'}
                      {r.photoShows ? ` · shows ${r.photoShows}` : ''}
                      <br />
                      <a href={r.sourceUrl ?? '#'} target="_blank" rel="noreferrer">
                        Source
                      </a>
                    </div>
                  ) : (
                    <div className="credit">
                      <Sparkles size={10} /> No verified photograph bundled{r?.notes ? ` · ${r.notes}` : ''}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Sheet>
    </>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <div className="k">{k}</div>
      <div className="v num">{v}</div>
    </div>
  );
}
