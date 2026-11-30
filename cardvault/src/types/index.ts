// ───────────────────────────────────────────────────────────────
// CARDVAULT core types
// ───────────────────────────────────────────────────────────────

export type Sport = 'NBA' | 'NFL' | 'MLB' | 'NHL';

export type ParallelId =
  | 'base'
  | 'silver'
  | 'holo'
  | 'red'
  | 'purple'
  | 'green'
  | 'black'
  | 'gold'
  | 'auto'
  | 'patch'
  | 'oneofone';

export type RarityTier = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';

export type Condition = 'Near Mint' | 'Excellent' | 'Very Good' | 'Good' | 'Poor';

export type Manufacturer = 'Panini' | 'Topps' | 'Upper Deck' | 'Bowman';

export type SetDesign =
  | 'prizm'
  | 'select'
  | 'optic'
  | 'donruss'
  | 'treasures'
  | 'flawless'
  | 'chrome'
  | 'bowman'
  | 'heritage'
  | 'finest'
  | 'younguns'
  | 'upperdeck'
  | 'cup';

export interface Team {
  id: string;
  city: string;
  name: string;
  abbr: string;
  sport: Sport;
  primary: string;
  secondary: string;
}

export interface Player {
  id: string;
  name: string;
  sport: Sport;
  teamId: string;
  position: string;
  number: string;
  legend?: boolean;
  /** Legends who are deceased get "Cut Signature" naming on autos. */
  cutAuto?: boolean;
}

export interface ParallelDef {
  id: ParallelId;
  label: string;
  rarity: RarityTier;
  multiplier: number;
  /** null = unnumbered */
  printRun: number | null;
  accent: string;
}

export interface CardSet {
  id: string;
  name: string;
  shortName: string;
  year: string;
  manufacturer: Manufacturer;
  brand: string;
  sport: Sport;
  design: SetDesign;
  premium?: boolean;
  parallelNames?: Partial<Record<ParallelId, string>>;
  printRuns?: Partial<Record<ParallelId, number | null>>;
  rewardCash: number;
  rewardXp: number;
  description: string;
}

export interface CardTemplate {
  id: string;
  setId: string;
  playerId: string;
  number: string;
  rookie: boolean;
  /** Ungraded, Near Mint, base-parallel value in virtual dollars. */
  baseValue: number;
  subset?: string;
  /** Team shown on this specific card (defaults to the player's team). */
  teamId?: string;
  description: string;
  /** Optional legitimately-licensed image URL. Generated art is used if absent or it fails to load. */
  image?: string;
}

export interface GradeInfo {
  company: string;
  grade: number;
  label: string;
  certId: string;
  gradedAt: number;
  subgrades: { centering: number; corners: number; edges: number; surface: number };
}

export interface HistoryEvent {
  ts: number;
  type: 'pulled' | 'bought' | 'sold' | 'traded-in' | 'traded-out' | 'graded' | 'listed' | 'delisted' | 'reward';
  note: string;
  amount?: number;
}

export type AcquisitionSource = 'pack' | 'market' | 'trade' | 'reward';

export interface OwnedCard {
  uid: string;
  templateId: string;
  parallel: ParallelId;
  serial: number | null;
  /** 0-100 hidden quality score that drives condition and grading odds. */
  quality: number;
  grade: GradeInfo | null;
  acquiredAt: number;
  cost: number;
  source: AcquisitionSource;
  sourceRef?: string;
  favorite: boolean;
  protected: boolean;
  history: HistoryEvent[];
}

export interface PackSlot {
  count: number;
  label: string;
  odds: Partial<Record<ParallelId, number>>;
  rookieOnly?: boolean;
}

export type PackCategory = 'Basketball' | 'Football' | 'Baseball' | 'Hockey' | 'Premium' | 'Budget' | 'Special';

export interface PackDef {
  id: string;
  name: string;
  brand: string;
  sport: Sport | 'MULTI';
  tier: 'Budget' | 'Standard' | 'Premium' | 'Hobby' | 'Elite' | 'Ultra';
  categories: PackCategory[];
  price: number;
  setIds: string[];
  slots: PackSlot[];
  legendsOnly?: boolean;
  unlockLevel: number;
  colors: [string, string, string];
  description: string;
  special?: boolean;
}

export interface UnopenedPack {
  uid: string;
  packId: string;
  purchasedAt: number;
  pricePaid: number;
}

export type TxType =
  | 'pack-purchase'
  | 'quick-sell'
  | 'market-buy'
  | 'market-sale'
  | 'market-fee'
  | 'grading-fee'
  | 'trade-cash'
  | 'daily-reward'
  | 'challenge-reward'
  | 'set-reward'
  | 'level-reward'
  | 'achievement-reward'
  | 'starting-balance';

export interface Transaction {
  id: string;
  ts: number;
  type: TxType;
  amount: number;
  balanceAfter: number;
  description: string;
  ref?: string;
}

export interface MarketListing {
  id: string;
  card: OwnedCard;
  seller: string;
  sellerIsPlayer: boolean;
  price: number;
  listedAt: number;
  exclusive?: boolean;
}

export interface MarketSale {
  id: string;
  ts: number;
  templateId: string;
  parallel: ParallelId;
  grade: number | null;
  price: number;
  buyer: string;
  seller: string;
}

export interface GradingSubmission {
  id: string;
  cardUid: string;
  tierId: string;
  submittedAt: number;
  readyAt: number;
  fee: number;
  /** Determined at submission time (seeded), revealed on return. */
  result: GradeInfo;
  revealed: boolean;
}

export interface NpcCollector {
  id: string;
  name: string;
  handle: string;
  bio: string;
  personality: 'Shark' | 'Fair Dealer' | 'Superfan' | 'Investor' | 'Nostalgic' | 'Prospector';
  sports: Sport[];
  favoritePlayers: string[];
  greed: number;
  cash: number;
  collectionSize: number;
  avatarColor: string;
}

export interface NpcState {
  id: string;
  cash: number;
  cards: OwnedCard[];
  mood: number;
  lastRefresh: number;
}

export interface TradeOffer {
  id: string;
  npcId: string;
  createdAt: number;
  expiresAt: number;
  /** Cards the NPC gives */
  npcCards: OwnedCard[];
  /** Player card uids the NPC wants */
  playerCardUids: string[];
  npcCash: number;
  playerCash: number;
  kind: 'favorable' | 'fair' | 'unfavorable';
}

export interface TradeRecord {
  id: string;
  ts: number;
  npcId: string;
  gave: { templateId: string; parallel: ParallelId; value: number }[];
  received: { templateId: string; parallel: ParallelId; value: number }[];
  cashGiven: number;
  cashReceived: number;
}

export interface ActivityItem {
  id: string;
  ts: number;
  icon: 'pack' | 'rookie' | 'grade' | 'sell' | 'buy' | 'trade' | 'level' | 'achievement' | 'set' | 'reward' | 'hit';
  text: string;
  value?: number;
}

export interface DailyChallengeState {
  id: string;
  progress: number;
  claimed: boolean;
}

export interface Settings {
  sound: boolean;
  haptics: boolean;
  reducedMotion: boolean;
  confirmSells: boolean;
  autoRevealBase: boolean;
}

export interface Snapshot {
  ts: number;
  collection: number;
  balance: number;
  invested: number;
}

export interface Lifetime {
  packsOpened: number;
  packsBought: number;
  cardsPulled: number;
  totalInvested: number;
  totalSpentPacks: number;
  totalSpentMarket: number;
  totalSpentGrading: number;
  totalSold: number;
  realizedProfit: number;
  lifetimeEarnings: number;
  cardsSold: number;
  cardsGraded: number;
  gem10s: number;
  tradesCompleted: number;
  oneOfOnes: number;
  rookiesPulled: number;
  numberedPulled: number;
  autosPulled: number;
  cardsAcquired: number;
  cardsBought: number;
  highestCardValue: number;
  peakCollection: number;
  bestPull: { templateId: string; parallel: ParallelId; value: number; ts: number } | null;
  packValueTotal: number;
}

export interface GameState {
  version: number;
  createdAt: number;
  updatedAt: number;
  profile: { username: string; onboarded: boolean };
  balance: number;
  xp: number;
  level: number;
  cards: OwnedCard[];
  packs: UnopenedPack[];
  ledger: Transaction[];
  activity: ActivityItem[];
  market: {
    listings: MarketListing[];
    sales: MarketSale[];
    lastTick: number;
    lastRefresh: number;
  };
  grading: GradingSubmission[];
  npcs: NpcState[];
  tradeOffers: TradeOffer[];
  trades: TradeRecord[];
  achievements: Record<string, number>;
  setRewardsClaimed: string[];
  discovered: string[];
  serials: Record<string, number[]>;
  wishlist: string[];
  showcase: string[];
  daily: {
    lastClaimDay: number | null;
    streak: number;
    challengeDay: number;
    challenges: DailyChallengeState[];
    counters: Record<string, number>;
  };
  lifetime: Lifetime;
  snapshots: Snapshot[];
  settings: Settings;
  rngState: number;
  /** Cards whose template no longer exists in the catalog (kept, never deleted). */
  orphans: OwnedCard[];
}
