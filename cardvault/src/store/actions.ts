// UI-facing game API. Every call runs through `act`, so a failed action
// never leaves the game half-updated.
import { GAME_CONFIG } from '@/config/gameConfig';
import { sfx } from '@/lib/sound';
import { dayIndex } from '@/lib/time';
import * as A from '@/services/actions';
import * as Daily from '@/services/daily';
import * as Grading from '@/services/grading';
import * as Market from '@/services/marketplace';
import * as Prog from '@/services/progression';
import * as Trade from '@/services/trading';
import { importSave as parseImport } from '@/services/persistence';
import { clearSave } from '@/services/persistence';
import { createInitialState } from '@/services/state';
import type { GameState, Settings } from '@/types';
import { act, getState, useGameStore, flushSave } from './gameStore';
import { toast } from './uiStore';

function run<T>(fn: Parameters<typeof act<T>>[0]): T | null {
  try {
    return act(fn);
  } catch (e) {
    sfx.error();
    toast('error', (e as Error).message || 'Something went wrong');
    return null;
  }
}

export const game = {
  createProfile(username: string) {
    run((s, rng, now) => {
      s.profile.username = username.trim().slice(0, 24) || 'Collector';
      s.profile.onboarded = true;
      s.createdAt = now;
      Market.fillMarket(s, rng, now);
      Trade.ensureNpcs(s, rng, now);
      Daily.ensureDaily(s, now);
      A.snapshot(s, now, true);
    });
  },

  buyPacks(packId: string, qty: number) {
    const r = run((s, _rng, now) => A.buyPacks(s, packId, qty, now));
    if (r) sfx.coin();
    return r;
  },

  openPack(packUid: string) {
    return run((s, rng, now) => A.openPack(s, packUid, rng, now));
  },

  quickSell(uids: string[]) {
    const r = run((s, _rng, now) => A.quickSell(s, uids, now));
    if (r && r.sold) {
      sfx.coin();
      toast('success', `Sold ${r.sold} card${r.sold > 1 ? 's' : ''}`, `+$${r.total.toFixed(2)}${r.skipped ? ` · ${r.skipped} skipped (locked)` : ''}`);
    } else if (r && r.skipped) toast('error', 'Nothing sold', 'Protected, listed or grading cards are locked.');
    return r;
  },

  toggleFavorite: (uid: string) => run((s) => A.toggleFavorite(s, uid)),
  toggleProtected: (uid: string) => run((s) => A.toggleProtected(s, uid)),
  toggleWishlist: (templateId: string) => run((s) => A.toggleWishlist(s, templateId)),
  toggleShowcase(uid: string) {
    const ok = run((s) => A.toggleShowcase(s, uid));
    if (ok === false) toast('error', 'Showcase is full', 'Remove a card to add another (9 max).');
  },

  listCard(uid: string, price: number) {
    const r = run((s, rng, now) => Market.listCard(s, uid, price, rng, now));
    if (r) toast('success', 'Listed on the marketplace', 'Simulated NPC buyers will see it on the next market tick.');
    return r;
  },
  delist(listingId: string) {
    const r = run((s, _rng, now) => Market.delist(s, listingId, now));
    if (r) toast('info', 'Listing removed');
  },
  updateListing(listingId: string, price: number) {
    const r = run((s) => Market.updateListingPrice(s, listingId, price));
    if (r) toast('success', 'Price updated');
  },
  buyListing(listingId: string) {
    const r = run((s, rng, now) => Market.buyListing(s, listingId, rng, now));
    if (r) {
      sfx.coin();
      toast('success', 'Purchase complete', 'The card is now in your collection.');
    }
    return r;
  },

  submitGrading(uid: string, tierId: string) {
    const r = run((s, rng, now) => Grading.submitForGrading(s, uid, tierId, rng, now));
    if (r) toast('success', 'Submitted for grading', 'Track it on the Grading screen.');
    return r;
  },
  revealGrade(subId: string) {
    return run((s, _rng, now) => Grading.revealGrade(s, subId, now));
  },

  evaluateTrade: (p: Trade.TradeProposal) => Trade.evaluateTrade(getState(), p),
  proposeTrade(p: Trade.TradeProposal) {
    const ev = Trade.evaluateTrade(getState(), p);
    if (!ev.ok || !ev.accept) {
      sfx.error();
      toast('error', 'Offer declined', ev.reason);
      return null;
    }
    const r = run((s, _rng, now) => Trade.executeTrade(s, p, now));
    if (r) {
      sfx.gold();
      toast('success', 'Trade complete', ev.reason);
    }
    return r;
  },
  acceptOffer(offerId: string) {
    const r = run((s, _rng, now) => Trade.acceptOffer(s, offerId, now));
    if (r) {
      sfx.gold();
      toast('success', 'Trade complete');
    }
    return r;
  },
  declineOffer: (offerId: string) => run((s) => Trade.declineOffer(s, offerId)),

  claimDaily() {
    const r = run((s, _rng, now) => Daily.claimDailyReward(s, now));
    if (r) {
      sfx.coin();
      toast('gold', 'Daily reward collected', `+$${r.toFixed(2)}`);
    }
  },
  claimChallenge(id: string) {
    const r = run((s, _rng, now) => Daily.claimChallenge(s, id, now));
    if (r) sfx.coin();
  },
  claimSet(setId: string) {
    const r = run((s, _rng, now) => Prog.claimSetReward(s, setId, now));
    if (r) sfx.gold();
  },

  /** Periodic simulation: market ticks, grading returns, NPC offers, daily rollover. */
  tick() {
    // Only commit when simulation work is actually due, so idle screens don't re-render.
    const cur = getState();
    const t = Date.now();
    const due =
      !cur.market.lastTick ||
      t - cur.market.lastTick >= GAME_CONFIG.market.tickSeconds * 1000 ||
      cur.daily.challengeDay !== dayIndex(t) ||
      cur.npcs.length === 0 ||
      cur.tradeOffers.some((o) => o.expiresAt <= t);
    if (!due && cur.profile.onboarded) return;
    try {
      act((s, rng, now) => {
        Daily.ensureDaily(s, now);
        if (!s.profile.onboarded) return;
        const lastTick = s.market.lastTick;
        Market.runMarket(s, rng, now);
        Grading.notifyReadyGrades(s, now, lastTick || now - 30_000);
        Trade.ensureNpcs(s, rng, now);
        Trade.refreshNpcs(s, rng, now);
        Trade.pruneOffers(s, now);
        if (s.market.lastTick === now && s.tradeOffers.length < 3 && rng.chance(0.08)) Trade.generateOffer(s, rng, now);
        A.snapshot(s, now);
        Prog.checkAchievements(s, now);
      });
    } catch (e) {
      console.warn('tick failed', e);
    }
  },

  updateSettings(patch: Partial<Settings>) {
    run((s) => {
      s.settings = { ...s.settings, ...patch };
    });
  },

  importSave(text: string): boolean {
    try {
      const s = parseImport(text);
      useGameStore.getState().replace(s);
      toast('success', 'Save imported', `Welcome back, ${s.profile.username || 'collector'}.`);
      return true;
    } catch (e) {
      toast('error', 'Import failed', (e as Error).message);
      return false;
    }
  },

  resetGame() {
    clearSave();
    const fresh: GameState = createInitialState();
    useGameStore.getState().replace(fresh);
    flushSave();
    window.location.hash = '#/home';
  },
};
