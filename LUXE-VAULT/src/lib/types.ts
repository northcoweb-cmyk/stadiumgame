export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'grail';

export interface Watch {
  id: string;
  brand: string;
  model: string;
  nickname?: string;
  reference: string;
  caseMaterial: string;
  dial: string;
  movement: string;
  caseSize: string;
  /** Manufacturer list price in USD where known (approximate). null = not known / discontinued. */
  retailPrice: number | null;
  /** Estimated real-world secondary-market reference value in USD (not live). */
  marketValue: number;
  priceDate: string;
  priceConfidence: 'high' | 'medium' | 'low';
  rarity: Rarity;
  production?: string;
  description: string;
}

export interface ImageRecord {
  watchId: string;
  file: string | null;
  source: string;
  sourceUrl: string | null;
  author: string | null;
  license: string | null;
  licenseUrl: string | null;
  verification: 'verified-reference' | 'verified-model' | 'missing';
  photoShows?: string;
  focus?: string;
  notes?: string;
}

export interface DropTier {
  rarity: Rarity;
  chance: number; // percent; all tiers of a box sum to 100
  watches: string[];
}

export interface BoxDef {
  id: string;
  name: string;
  price: number;
  tagline: string;
  finish: { base: string; accent: string; trim: string; label: string };
  drops: DropTier[];
}

export interface OwnedWatch {
  uid: string;
  watchId: string;
  acquiredAt: number;
  cost: number;
  source: 'box' | 'market' | 'trade' | 'gift';
  favorite: boolean;
  serial: string;
}

export interface PlayerListing {
  uid: string;
  price: number;
  listedAt: number;
}

export interface NpcListing {
  id: string;
  watchId: string;
  npcId: string;
  price: number;
  listedAt: number;
  /** Remaining negotiation rounds before the seller walks away. */
  patience: number;
  /** Seller's standing counter-offer, if any. */
  counter?: number;
}

export type Personality = 'shrewd' | 'generous' | 'impulsive' | 'purist' | 'hype' | 'patient';

export interface Npc {
  id: string;
  name: string;
  title: string;
  city: string;
  personality: Personality;
  budget: number;
  favoriteBrands: string[];
  /** Multiplier on game value they are willing to pay or accept. */
  willingness: number;
  bio: string;
}

export interface ActivityItem {
  id: string;
  at: number;
  text: string;
  amount?: number;
  kind: 'box' | 'sale' | 'buy' | 'trade' | 'reward' | 'market' | 'upgrade';
}

export interface DailyChallengeState {
  id: string;
  progress: number;
  claimed: boolean;
}

export interface Settings {
  sound: boolean;
  haptics: boolean;
  fastOpen: boolean;
}

export interface Stats {
  boxesOpened: number;
  boxesByType: Record<string, number>;
  spentOnBoxes: number;
  salesCount: number;
  profitableSales: number;
  tradesCompleted: number;
  marketBuys: number;
  bestPullValue: number;
  bestPullId: string | null;
  totalSalesValue: number;
}

export interface GameState {
  version: number;
  createdAt: number;
  playerName: string;
  balance: number;
  xp: number;
  owned: OwnedWatch[];
  listings: PlayerListing[];
  npcListings: NpcListing[];
  npcCollections: Record<string, string[]>;
  /** Simulated in-game price history per watch (most recent last). */
  prices: Record<string, number[]>;
  marketTick: number;
  lastTickAt: number;
  showroomLevel: number;
  display: (string | null)[];
  lastViewingClaim: number;
  lastAllowance: string;
  lastStipend: number;
  achievements: Record<string, number>;
  daily: { date: string; challenges: DailyChallengeState[]; dayCounters: Record<string, number> };
  stats: Stats;
  activity: ActivityItem[];
  settings: Settings;
}
