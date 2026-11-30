import type { NpcCollector } from '@/types';

// Simulated NPC collectors. None of these are real people and no trade with
// them involves real users or real money.
export const NPC_COLLECTORS: NpcCollector[] = [
  {
    id: 'shark', name: 'Marcus Reyes', handle: '@theshark', personality: 'Shark', sports: ['NBA', 'NFL'],
    favoritePlayers: ['wembanyama', 'doncic', 'mahomes'], greed: 1.25, cash: 45_000, collectionSize: 14, avatarColor: '#d6463f',
    bio: 'Flips cards for a living. Never overpays and always asks for a little extra.',
  },
  {
    id: 'fair', name: 'Dana Whitfield', handle: '@dana.collects', personality: 'Fair Dealer', sports: ['NBA', 'NFL', 'MLB', 'NHL'],
    favoritePlayers: ['curry', 'judge', 'mcdavid'], greed: 1.02, cash: 25_000, collectionSize: 12, avatarColor: '#4fbf8a',
    bio: 'Runs a weekend card show. Fair trades, quick handshakes, no games.',
  },
  {
    id: 'nostalgic', name: 'Tony Castellano', handle: '@bigtony_vintage', personality: 'Nostalgic', sports: ['MLB', 'NHL', 'NBA'],
    favoritePlayers: ['mantle', 'griffey', 'gretzky', 'jordan', 'kobe'], greed: 1.1, cash: 60_000, collectionSize: 10, avatarColor: '#c8a961',
    bio: 'Collected since the junk-wax era. Pays up for legends, shrugs at prospects.',
  },
  {
    id: 'investor', name: 'Priya Raman', handle: '@rc_portfolio', personality: 'Investor', sports: ['NBA', 'NFL', 'MLB', 'NHL'],
    favoritePlayers: ['risacher', 'daniels', 'skenes', 'bedard'], greed: 1.12, cash: 90_000, collectionSize: 16, avatarColor: '#7fb4ff',
    bio: 'Treats rookies like a stock portfolio. Loves low-serial numbered parallels.',
  },
  {
    id: 'superfan-mlb', name: 'Kenji Watanabe', handle: '@sho_time_17', personality: 'Superfan', sports: ['MLB'],
    favoritePlayers: ['ohtani', 'judge', 'ghenderson'], greed: 1.05, cash: 30_000, collectionSize: 11, avatarColor: '#005a9c',
    bio: 'Owns every Ohtani parallel he can find. Will overpay for Shohei.',
  },
  {
    id: 'superfan-nhl', name: 'Luc Tremblay', handle: '@hockeyluc', personality: 'Superfan', sports: ['NHL'],
    favoritePlayers: ['mcdavid', 'bedard', 'crosby', 'gretzky'], greed: 1.0, cash: 22_000, collectionSize: 10, avatarColor: '#ff4c00',
    bio: 'Young Guns completist from Montreal. Generous with fellow hockey collectors.',
  },
  {
    id: 'prospector', name: 'Jasmine Cole', handle: '@qb_prospector', personality: 'Prospector', sports: ['NFL'],
    favoritePlayers: ['daniels', 'cwilliams', 'maye', 'nabers', 'mhj'], greed: 1.08, cash: 35_000, collectionSize: 12, avatarColor: '#8f5bd6',
    bio: 'Buys rookie quarterbacks before the breakout. Trades away veterans happily.',
  },
];

export const NPC_BY_ID: Record<string, NpcCollector> = Object.fromEntries(NPC_COLLECTORS.map((n) => [n.id, n]));

/** Names used for simulated marketplace sellers and buyers. */
export const MARKET_NPC_NAMES = [
  'VaultHunter', 'SlabKing', 'RookieRipper', 'PCdreams', 'HobbyHank', 'PrizmPilot', 'GemMintGina', 'ChromeChaser', 'BoxBreakBen',
  'SerialSam', 'CardShopCarl', 'PatchAutoPat', 'RefractorRay', 'OneOfOneOli', 'RatedRookieRita', 'YGcollector', 'ToppsTodd',
  'CourtsideCards', 'GridironGems', 'DiamondDealer', 'RinkRelics', 'LegendLocker', 'PennantPicks', 'MintCondition',
];
