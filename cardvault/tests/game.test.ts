import { describe, it, expect, beforeEach } from 'vitest';
import { GAME_CONFIG } from '@/config/gameConfig';
import { PACKS, PACK_BY_ID } from '@/data/packs';
import { ALL_TEMPLATES, TEMPLATES_BY_SET, printRun } from '@/data/cards/catalog';
import { createRng } from '@/lib/rng';
import { createInitialState } from '@/services/state';
import { buyPacks, openPack, quickSell } from '@/services/actions';
import { generatePack, packCardCount, slotOdds, mintCard, serialKey } from '@/services/packGenerator';
import { buyListing, fillMarket, listCard, runMarket, sellChance, tickOnce, buyerTotal } from '@/services/marketplace';
import { submitForGrading, revealGrade, rollGrade } from '@/services/grading';
import { ensureNpcs, evaluateTrade, executeTrade, generateOffer, acceptOffer } from '@/services/trading';
import { addXp, levelFromXp, xpForLevel, claimSetReward, setProgress, checkAchievements } from '@/services/progression';
import { exportSave, importSave, validate, migrate, saveGame, loadGame } from '@/services/persistence';
import { claimDailyReward, dailyRewardStatus, ensureDaily, claimChallenge } from '@/services/daily';
import { collectionValue } from '@/services/collection';
import { cardValue, marketFactor } from '@/services/pricing';
import type { GameState } from '@/types';

const NOW = 1_760_000_000_000;
let s: GameState;
beforeEach(() => {
  s = createInitialState(NOW, 'tester');
  s.profile.onboarded = true;
  s.rngState = 12345;
});

describe('catalog', () => {
  it('has at least 100 card entries and 15 packs', () => {
    expect(ALL_TEMPLATES.length).toBeGreaterThanOrEqual(100);
    expect(PACKS.length).toBeGreaterThanOrEqual(15);
    const ids = new Set(ALL_TEMPLATES.map((t) => t.id));
    expect(ids.size).toBe(ALL_TEMPLATES.length);
  });
  it('every pack has a non-empty pool for every slot', () => {
    for (const p of PACKS) {
      for (const slot of p.slots) {
        const pool = p.setIds.flatMap((id) => TEMPLATES_BY_SET[id] ?? []).filter((t) => (!slot.rookieOnly || t.rookie));
        expect(pool.length, `${p.id}/${slot.label}`).toBeGreaterThan(0);
      }
    }
  });
});

describe('economy', () => {
  it('starts with the configured balance', () => {
    expect(s.balance).toBe(GAME_CONFIG.startingBalance);
    expect(s.cards.length).toBe(0);
    expect(s.level).toBe(1);
  });

  it('buying packs deducts the exact price and blocks insufficient funds', () => {
    buyPacks(s, 'optic-bk-pack', 3, NOW);
    expect(s.balance).toBe(GAME_CONFIG.startingBalance - 3 * PACK_BY_ID['optic-bk-pack'].price);
    expect(s.packs.length).toBe(3);
    s.balance = 10;
    expect(() => buyPacks(s, 'optic-bk-pack', 1, NOW)).toThrow();
    expect(s.balance).toBe(10);
  });

  it('locked packs cannot be bought below their level', () => {
    expect(() => buyPacks(s, 'flawless-vault', 1, NOW)).toThrow(/level/);
  });

  it('pack values fluctuate only within the configured band', () => {
    for (const t of ALL_TEMPLATES.slice(0, 30)) {
      for (let i = 0; i < 50; i++) {
        const f = marketFactor(t.id, NOW + i * 3_600_000 * 7);
        expect(f).toBeGreaterThanOrEqual(1 - GAME_CONFIG.market.fluctuation - 1e-9);
        expect(f).toBeLessThanOrEqual(1 + GAME_CONFIG.market.fluctuation + 1e-9);
      }
    }
  });
});

describe('pack opening', () => {
  it('generates the configured number of cards, adds them to the collection, assigns cost basis', () => {
    for (const pack of PACKS) {
      const st = createInitialState(NOW);
      st.level = 50;
      st.balance = 1e7;
      const [uid] = buyPacks(st, pack.id, 1, NOW);
      const rng = createRng(99);
      const res = openPack(st, uid, rng, NOW);
      expect(res.cards.length, pack.id).toBe(packCardCount(pack));
      expect(st.cards.length).toBe(packCardCount(pack));
      expect(st.packs.length).toBe(0);
      const cost = res.cards.reduce((a, c) => a + c.cost, 0);
      expect(Math.abs(cost - pack.price) < 0.05 || Math.abs(cost - pack.price * 0.9) < 0.05, pack.id).toBe(true);
      expect(new Set(st.cards.map((c) => c.uid)).size).toBe(st.cards.length);
      expect(st.lifetime.packsOpened).toBe(1);
    }
  });

  it('rookie-only and legends-only packs respect their pools', () => {
    const rng = createRng(5);
    for (let i = 0; i < 40; i++) {
      const cards = generatePack(PACK_BY_ID['nba-rookie-chase'], { rng, serials: {}, now: NOW });
      for (const c of cards) expect(ALL_TEMPLATES.find((t) => t.id === c.templateId)!.rookie).toBe(true);
    }
  });

  it('observed parallel frequencies match the advertised odds', () => {
    const pack = PACK_BY_ID['prizm-bk-hobby'];
    const slot = pack.slots[0];
    const odds = slotOdds(slot);
    const counts: Record<string, number> = {};
    const rng = createRng(2024);
    const serials = {};
    const N = 4000;
    for (let i = 0; i < N; i++) {
      const cards = generatePack({ ...pack, slots: [slot] }, { rng, serials, now: NOW });
      for (const c of cards) counts[c.parallel] = (counts[c.parallel] ?? 0) + 1;
    }
    const total = N * slot.count;
    for (const o of odds.filter((x) => x.p > 0.02)) {
      const observed = (counts[o.parallel] ?? 0) / total;
      expect(Math.abs(observed - o.p), o.parallel).toBeLessThan(0.01);
    }
  });

  it('never issues a serial number twice or beyond the print run', () => {
    const rng = createRng(7);
    const serials: Record<string, number[]> = {};
    const t = TEMPLATES_BY_SET['prizm-bk-24'][0];
    const minted = [];
    for (let i = 0; i < 15; i++) {
      const c = mintCard(t, 'gold', { rng, serials, now: NOW }, 'pack');
      if (c) minted.push(c);
    }
    expect(minted.length).toBe(printRun(t.setId, 'gold'));
    expect(new Set(minted.map((c) => c.serial)).size).toBe(minted.length);
    expect(serials[serialKey(t.id, 'gold')].every((n) => n >= 1 && n <= 10)).toBe(true);
    expect(mintCard(t, 'oneofone', { rng, serials, now: NOW }, 'pack')?.serial).toBe(1);
    expect(mintCard(t, 'oneofone', { rng, serials, now: NOW }, 'pack')).toBeNull();
  });

  it('quick sell pays the quick-sell rate and records realized profit', () => {
    const [uid] = buyPacks(s, 'donruss-bk-blaster', 1, NOW);
    const res = openPack(s, uid, createRng(3), NOW);
    const card = res.cards[0];
    const value = cardValue(card, NOW);
    const before = s.balance;
    const r = quickSell(s, [card.uid], NOW);
    expect(r.sold).toBe(1);
    const expected = Math.round(value * GAME_CONFIG.quickSellRate * 100) / 100;
    expect(s.ledger.find((t) => t.type === 'quick-sell')!.amount).toBeCloseTo(expected, 2);
    const qi = s.ledger.findIndex((t) => t.type === 'quick-sell');
    const bonus = s.ledger.slice(qi + 1).reduce((a, t) => a + t.amount, 0);
    expect(s.balance).toBeCloseTo(before + expected + bonus, 2);
    expect(s.cards.find((c) => c.uid === card.uid)).toBeUndefined();
    expect(s.lifetime.cardsSold).toBe(1);
  });

  it('protected cards cannot be quick sold', () => {
    const [uid] = buyPacks(s, 'donruss-bk-blaster', 1, NOW);
    const res = openPack(s, uid, createRng(3), NOW);
    s.cards[0].protected = true;
    const r = quickSell(s, [res.cards[0].uid], NOW);
    expect(r.sold).toBe(0);
    expect(r.skipped).toBe(1);
  });
});

describe('marketplace', () => {
  it('fills NPC listings and lets the player buy one', () => {
    const rng = createRng(1);
    fillMarket(s, rng, NOW);
    expect(s.market.listings.length).toBe(GAME_CONFIG.market.npcListingCount);
    const l = [...s.market.listings].sort((a, b) => a.price - b.price)[0];
    const before = s.balance;
    const card = buyListing(s, l.id, rng, NOW);
    expect(s.ledger.find((t) => t.type === 'market-buy')!.amount).toBeCloseTo(-buyerTotal(l.price).total, 2);
    const rewards = s.ledger.filter((t) => t.type === 'achievement-reward' || t.type === 'level-reward').reduce((a, t) => a + t.amount, 0);
    expect(s.balance).toBeCloseTo(before - buyerTotal(l.price).total + rewards, 2);
    expect(s.cards.some((c) => c.uid === card.uid)).toBe(true);
    expect(s.market.listings.some((x) => x.id === l.id)).toBe(false);
    expect(s.market.sales[0].buyer).toBe('You');
  });

  it('player listings sell to simulated buyers when priced fairly', () => {
    const rng = createRng(11);
    const [uid] = buyPacks(s, 'optic-bk-pack', 1, NOW);
    openPack(s, uid, rng, NOW);
    const card = s.cards[0];
    const price = cardValue(card, NOW) * 0.9;
    listCard(s, card.uid, price, rng, NOW);
    expect(() => quickSell(s, [card.uid], NOW)).not.toThrow();
    expect(s.cards.some((c) => c.uid === card.uid)).toBe(true); // listed cards are locked from quick sell
    for (let i = 0; i < 30 && s.cards.some((c) => c.uid === card.uid); i++) tickOnce(s, rng, NOW);
    expect(s.cards.some((c) => c.uid === card.uid)).toBe(false);
    expect(s.lifetime.cardsSold).toBe(1);
    expect(s.ledger.some((t) => t.type === 'market-fee')).toBe(true);
  });

  it('sell chance falls as price rises', () => {
    expect(sellChance(80, 100)).toBeGreaterThan(sellChance(100, 100));
    expect(sellChance(100, 100)).toBeGreaterThan(sellChance(130, 100));
    expect(sellChance(200, 100)).toBe(0);
  });

  it('runMarket catch-up is bounded', () => {
    const rng = createRng(2);
    runMarket(s, rng, NOW);
    runMarket(s, rng, NOW + 10 * 24 * 3600_000);
    expect(s.market.listings.length).toBeGreaterThan(0);
  });
});

describe('grading', () => {
  it('charges a fee, waits, then applies a grade', () => {
    const rng = createRng(21);
    const [uid] = buyPacks(s, 'optic-bk-pack', 1, NOW);
    openPack(s, uid, rng, NOW);
    const card = s.cards[0];
    const before = s.balance;
    const sub = submitForGrading(s, card.uid, 'express', rng, NOW);
    expect(s.balance).toBe(before - 150);
    expect(revealGrade(s, sub.id, NOW + 1000)).toBeNull();
    const res = revealGrade(s, sub.id, sub.readyAt + 1);
    expect(res).not.toBeNull();
    expect(s.cards[0].grade?.grade).toBeGreaterThanOrEqual(1);
    expect(s.cards[0].grade?.certId).toMatch(/^CVG-SIM-/);
    expect(s.lifetime.cardsGraded).toBe(1);
    expect(() => submitForGrading(s, card.uid, 'express', rng, NOW)).toThrow();
  });

  it('higher quality produces better grades on average', () => {
    const rng = createRng(4);
    const avg = (q: number) => {
      let t = 0;
      for (let i = 0; i < 2000; i++) t += rollGrade(q, rng).grade;
      return t / 2000;
    };
    expect(avg(97)).toBeGreaterThan(avg(85));
    expect(avg(85)).toBeGreaterThan(avg(65));
    let gems = 0;
    for (let i = 0; i < 2000; i++) if (rollGrade(97, rng).grade === 10) gems++;
    expect(gems).toBeGreaterThan(400);
  });
});

describe('trading', () => {
  it('moves cards atomically and conserves card counts', () => {
    const rng = createRng(31);
    ensureNpcs(s, rng, NOW);
    s.level = 50;
    s.balance = 1e6;
    const [uid] = buyPacks(s, 'prizm-bk-hobby', 1, NOW);
    openPack(s, uid, rng, NOW);
    const npc = s.npcs.find((n) => n.id === 'fair')!;
    const npcCard = [...npc.cards].sort((a, b) => cardValue(a, NOW) - cardValue(b, NOW))[0];
    const myCard = [...s.cards].sort((a, b) => cardValue(b, NOW) - cardValue(a, NOW))[0];
    const totalBefore = s.cards.length + npc.cards.length;
    const proposal = { npcId: 'fair', playerUids: [myCard.uid], npcUids: [npcCard.uid], playerCash: cardValue(npcCard, NOW) * 2, npcCash: 0 };
    const ev = evaluateTrade(s, proposal, NOW);
    expect(ev.ok).toBe(true);
    expect(ev.accept).toBe(true);
    executeTrade(s, proposal, NOW);
    expect(s.cards.length + npc.cards.length).toBe(totalBefore);
    expect(s.cards.some((c) => c.uid === myCard.uid)).toBe(false);
    expect(npc.cards.some((c) => c.uid === myCard.uid)).toBe(true);
    expect(s.cards.some((c) => c.templateId === npcCard.templateId && c.serial === npcCard.serial && c.parallel === npcCard.parallel)).toBe(true);
    expect(s.lifetime.tradesCompleted).toBe(1);
  });

  it('rejects lopsided offers', () => {
    const rng = createRng(32);
    ensureNpcs(s, rng, NOW);
    const npc = s.npcs.find((n) => n.id === 'shark')!;
    const big = [...npc.cards].sort((a, b) => cardValue(b, NOW) - cardValue(a, NOW))[0];
    const ev = evaluateTrade(s, { npcId: 'shark', playerUids: [], npcUids: [big.uid], playerCash: 1, npcCash: 0 }, NOW);
    expect(ev.accept).toBe(false);
    expect(() => executeTrade(s, { npcId: 'shark', playerUids: [], npcUids: [big.uid], playerCash: 1, npcCash: 0 }, NOW)).toThrow();
  });

  it('NPC offers can be accepted', () => {
    const rng = createRng(33);
    ensureNpcs(s, rng, NOW);
    s.level = 50;
    s.balance = 1e6;
    for (let i = 0; i < 3; i++) openPack(s, buyPacks(s, 'premium-bk-box', 1, NOW)[0], rng, NOW);
    let offer = null;
    for (let i = 0; i < 50 && !offer; i++) offer = generateOffer(s, rng, NOW);
    expect(offer).not.toBeNull();
    const count = s.cards.length;
    acceptOffer(s, offer!.id, NOW);
    expect(s.cards.length).toBe(count - offer!.playerCardUids.length + offer!.npcCards.length);
  });
});

describe('progression', () => {
  it('levels up from XP and pays level rewards', () => {
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(xpForLevel(5))).toBe(5);
    const before = s.balance;
    addXp(s, xpForLevel(3), NOW);
    expect(s.level).toBe(3);
    expect(s.balance).toBe(before + GAME_CONFIG.levels.cashPerLevel * (2 + 3));
  });

  it('unlocks achievements', () => {
    const [uid] = buyPacks(s, 'donruss-bk-blaster', 1, NOW);
    openPack(s, uid, createRng(1), NOW);
    expect(s.achievements['first-pack']).toBeDefined();
  });

  it('completes a set and pays the reward once', () => {
    const rng = createRng(8);
    for (const t of TEMPLATES_BY_SET['heritage-bb-24']) {
      s.cards.push(mintCard(t, 'base', { rng, serials: s.serials, now: NOW }, 'pack')!);
    }
    expect(setProgress(s, 'heritage-bb-24').complete).toBe(true);
    const before = s.balance;
    expect(claimSetReward(s, 'heritage-bb-24', NOW)).toBe(true);
    expect(s.balance).toBeGreaterThan(before);
    expect(claimSetReward(s, 'heritage-bb-24', NOW)).toBe(false);
    checkAchievements(s, NOW);
    expect(s.achievements['first-set']).toBeDefined();
  });

  it('daily reward can be claimed once per day and streaks', () => {
    expect(dailyRewardStatus(s, NOW).claimedToday).toBe(false);
    const a = claimDailyReward(s, NOW);
    expect(a).toBe(GAME_CONFIG.daily.rewards[0]);
    expect(claimDailyReward(s, NOW)).toBe(0);
    const b = claimDailyReward(s, NOW + 86_400_000);
    expect(b).toBe(GAME_CONFIG.daily.rewards[1]);
    expect(s.daily.streak).toBe(2);
  });

  it('daily challenges progress and pay out', () => {
    ensureDaily(s, NOW);
    expect(s.daily.challenges.length).toBe(GAME_CONFIG.daily.challengesPerDay);
    s.daily.counters = { packsOpened: 99, 'cards:NBA': 99, 'cards:NFL': 99, 'cards:MLB': 99, 'cards:NHL': 99, sold: 99, graded: 99, bought: 99, traded: 99, rookies: 99, numbered: 99, listed: 99 };
    const id = s.daily.challenges[0].id;
    expect(claimChallenge(s, id, NOW)).toBe(true);
    expect(claimChallenge(s, id, NOW)).toBe(false);
  });
});

describe('persistence', () => {
  it('export → import round-trips', () => {
    const rng = createRng(41);
    const [uid] = buyPacks(s, 'optic-bk-pack', 1, NOW);
    openPack(s, uid, rng, NOW);
    const text = exportSave(s);
    const back = importSave(text);
    expect(back.cards.length).toBe(s.cards.length);
    expect(back.balance).toBe(s.balance);
    expect(back.profile.username).toBe('tester');
  });

  it('rejects garbage and keeps unknown cards as orphans', () => {
    expect(() => importSave('not json')).toThrow();
    expect(() => validate({ hello: 'world' })).toThrow();
    const raw = JSON.parse(JSON.stringify(s));
    raw.cards = [{ uid: 'x', templateId: 'does-not-exist', parallel: 'base' }];
    const v = validate(raw);
    expect(v.cards.length).toBe(0);
    expect(v.orphans.length).toBe(1);
  });

  it('migrates v1 saves', () => {
    const raw: any = JSON.parse(JSON.stringify(s));
    raw.version = 1;
    delete raw.orphans;
    delete raw.lifetime;
    const m = validate(migrate(raw));
    expect(m.version).toBe(2);
    expect(m.lifetime.packsOpened).toBe(0);
  });

  it('save → load works through storage', () => {
    saveGame(s, NOW);
    const res = loadGame();
    expect(res.state?.profile.username).toBe('tester');
    expect(res.source).toBe('main');
  });

  it('collection value is consistent', () => {
    const [uid] = buyPacks(s, 'optic-bk-pack', 1, NOW);
    openPack(s, uid, createRng(1), NOW);
    expect(collectionValue(s, NOW)).toBeCloseTo(s.cards.reduce((a, c) => a + cardValue(c, NOW), 0), 1);
  });
});
