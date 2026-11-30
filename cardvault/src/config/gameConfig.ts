// ───────────────────────────────────────────────────────────────
// CARDVAULT economy & game configuration.
// Every tunable number in the game lives here.
// All money is virtual in-game currency.
// ───────────────────────────────────────────────────────────────

export const GAME_CONFIG = {
  /** Starting balance for a brand-new collector. */
  startingBalance: 10_000,

  /** Allow the balance to go below zero? (false = all purchases are blocked when funds are short) */
  allowNegativeBalance: false,

  /** Instant "quick sell" pays this share of current market value (no listing wait). */
  quickSellRate: 0.7,

  /** Fee taken from player marketplace sales (share of sale price). */
  marketplaceFee: 0.08,

  /** Flat fee charged when the player buys from the marketplace (buyer premium). */
  buyerPremium: 0.03,

  market: {
    /** Seconds between simulated market ticks while the app is open. */
    tickSeconds: 30,
    /** Max ticks simulated when catching up after the app was closed. */
    maxCatchUpTicks: 40,
    /** Number of NPC listings kept on the board. */
    npcListingCount: 28,
    /** Extra "Vault Exclusive" listings shown to collectors at or above exclusiveLevel. */
    exclusiveListingCount: 6,
    exclusiveLevel: 10,
    /** NPC asking price range relative to market value. */
    npcPriceMin: 0.92,
    npcPriceMax: 1.28,
    /** Share of NPC listings replaced each tick. */
    churnPerTick: 0.06,
    /** Value fluctuation amplitude (±) — modest on purpose. */
    fluctuation: 0.1,
    /** Length of one market period in hours (values move once per period). */
    periodHours: 6,
  },

  grading: {
    company: 'CVG',
    companyName: 'CardVault Grading',
    tiers: [
      { id: 'economy', name: 'Economy', fee: 25, seconds: 300, description: 'Slow and cheap. Best for low-value cards.' },
      { id: 'standard', name: 'Standard', fee: 60, seconds: 120, description: 'The usual turnaround for most collectors.' },
      { id: 'express', name: 'Express', fee: 150, seconds: 30, description: 'Front of the line. For cards you need back now.' },
    ],
    /** Value multiplier by grade (applied instead of the raw condition multiplier). */
    gradeMultipliers: { 10: 3.2, 9: 1.65, 8: 1.12, 7: 0.85, 6: 0.68, 5: 0.55, 4: 0.42, 3: 0.32, 2: 0.24, 1: 0.16 } as Record<number, number>,
    gradeLabels: {
      10: 'GEM MT', 9: 'MINT', 8: 'NM-MT', 7: 'NM', 6: 'EX-MT', 5: 'EX', 4: 'VG-EX', 3: 'VG', 2: 'GOOD', 1: 'POOR',
    } as Record<number, string>,
  },

  /** Raw (ungraded) value multiplier by condition. */
  conditionMultipliers: {
    'Near Mint': 1,
    Excellent: 0.72,
    'Very Good': 0.5,
    Good: 0.32,
    Poor: 0.16,
  },

  xp: {
    openPack: 15,
    perPackPriceDollar: 0.02,
    newDiscovery: 8,
    rookieCard: 4,
    numberedCard: 10,
    hit: 30,
    oneOfOne: 250,
    gradeCard: 20,
    gem10: 60,
    sellCard: 5,
    buyCard: 5,
    trade: 25,
    setComplete: 300,
    achievement: 50,
    challenge: 40,
  },

  levels: {
    /** XP required to go from level n to n+1 = base * n ^ exponent */
    base: 120,
    exponent: 1.35,
    max: 50,
    /** Cash bonus on level up = perLevel * newLevel */
    cashPerLevel: 150,
    titles: [
      { level: 1, title: 'Beginner Collector' },
      { level: 5, title: 'Hobby Collector' },
      { level: 10, title: 'Advanced Collector' },
      { level: 20, title: 'Elite Collector' },
      { level: 30, title: 'Master Collector' },
      { level: 40, title: 'Hall of Fame Collector' },
    ],
  },

  daily: {
    /** Daily login reward by streak day (index 0 = day 1). Day 7+ uses the last value. */
    rewards: [300, 350, 400, 500, 600, 750, 1000],
    challengesPerDay: 3,
  },

  /** How many collection value snapshots to keep for charts. */
  maxSnapshots: 240,
  maxLedger: 5000,
  maxActivity: 120,
  maxMarketSales: 200,

  /** Featured special pack discount (rotates weekly). */
  featuredDiscount: 0.1,
} as const;

export type GameConfig = typeof GAME_CONFIG;
