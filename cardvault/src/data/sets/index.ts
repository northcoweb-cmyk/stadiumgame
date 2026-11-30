import type { CardSet, CardTemplate, ParallelId } from '@/types';

// ───────────────────────────────────────────────────────────────
// Card sets and their checklists.
// Product names reference real card brands for authenticity; checklists,
// card numbers and values are simplified for gameplay and are not an
// official checklist. All artwork in the game is illustrative.
// ───────────────────────────────────────────────────────────────

const PRIZM_NAMES: Partial<Record<ParallelId, string>> = {
  silver: 'Silver Prizm', holo: 'Hyper Prizm', red: 'Red Prizm', purple: 'Purple Prizm', green: 'Green Prizm',
  black: 'Mojo Prizm', gold: 'Gold Prizm', auto: 'Prizm Signatures', patch: 'Rookie Patch Auto', oneofone: 'Black Finite 1/1',
};
const SELECT_NAMES: Partial<Record<ParallelId, string>> = {
  silver: 'Silver Prizm', holo: 'Tri-Color Prizm', red: 'Red Wave', purple: 'Purple Prizm', green: 'Green Prizm',
  black: 'Tie-Dye Prizm', gold: 'Gold Prizm', auto: 'Select Signatures', patch: 'Select Swatches Auto', oneofone: 'Black Prizm 1/1',
};
const OPTIC_NAMES: Partial<Record<ParallelId, string>> = {
  silver: 'Holo', holo: 'Hyper', red: 'Red', purple: 'Purple', green: 'Green',
  black: 'Black Pandora', gold: 'Gold', auto: 'Rated Rookie Signatures', patch: 'Patch Auto', oneofone: 'Black 1/1',
};
const DONRUSS_NAMES: Partial<Record<ParallelId, string>> = {
  silver: 'Press Proof Silver', holo: 'Holo Laser', red: 'Press Proof Red', purple: 'Press Proof Purple', green: 'Green Laser',
  black: 'Black Laser', gold: 'Gold Press Proof', auto: 'Signature Series', patch: 'Jersey Kings Auto', oneofone: 'Black Press Proof 1/1',
};
const TREASURES_NAMES: Partial<Record<ParallelId, string>> = {
  silver: 'Silver', holo: 'Holo Silver', red: 'Red', purple: 'Purple', green: 'Emerald',
  black: 'Midnight', gold: 'Gold', auto: 'Signatures', patch: 'Rookie Patch Auto', oneofone: 'Logoman 1/1',
};
const FLAWLESS_NAMES: Partial<Record<ParallelId, string>> = {
  silver: 'Platinum', holo: 'Diamond', red: 'Ruby', purple: 'Amethyst', green: 'Emerald',
  black: 'Onyx', gold: 'Gold', auto: 'Flawless Signatures', patch: 'Patch Autograph', oneofone: 'Flawless 1/1',
};
const CHROME_NAMES: Partial<Record<ParallelId, string>> = {
  silver: 'Refractor', holo: 'Prism Refractor', red: 'Red Refractor', purple: 'Purple Refractor', green: 'Green Refractor',
  black: 'Black Refractor', gold: 'Gold Refractor', auto: 'Chrome Autograph', patch: 'Rookie Relic Auto', oneofone: 'Superfractor 1/1',
};
const BOWMAN_NAMES: Partial<Record<ParallelId, string>> = {
  silver: 'Refractor', holo: 'Atomic Refractor', red: 'Red Refractor', purple: 'Purple Refractor', green: 'Green Refractor',
  black: 'Speckle Refractor', gold: 'Gold Refractor', auto: 'Chrome Prospect Auto', patch: 'Patch Auto', oneofone: 'Superfractor 1/1',
};
const HERITAGE_NAMES: Partial<Record<ParallelId, string>> = {
  silver: 'Chrome', holo: 'Chrome Refractor', red: 'Flip Stock', purple: 'Purple Chrome', green: 'Green Chrome',
  black: 'Black Bordered', gold: 'Gold Chrome', auto: 'Real One Autograph', patch: 'Clubhouse Auto Relic', oneofone: 'Chrome Superfractor 1/1',
};
const FINEST_NAMES: Partial<Record<ParallelId, string>> = {
  silver: 'Refractor', holo: 'X-Fractor', red: 'Red Refractor', purple: 'Purple Refractor', green: 'Green Refractor',
  black: 'Black Refractor', gold: 'Gold Refractor', auto: 'Finest Autograph', patch: 'Rookie Patch Auto', oneofone: 'Superfractor 1/1',
};
const UD_NAMES: Partial<Record<ParallelId, string>> = {
  silver: 'Silver Foil', holo: 'Canvas', red: 'Exclusives', purple: 'Clear Cut', green: 'Outburst',
  black: 'Black Diamond', gold: 'High Gloss', auto: 'Autograph', patch: 'Game Jersey Auto', oneofone: 'Exclusives 1/1',
};
const CUP_NAMES: Partial<Record<ParallelId, string>> = {
  silver: 'Platinum', holo: 'Gold Rainbow', red: 'Red', purple: 'Purple', green: 'Emerald',
  black: 'Black', gold: 'Gold', auto: 'Signatures', patch: 'Rookie Patch Auto', oneofone: 'Printing Plate 1/1',
};

export const SETS: CardSet[] = [
  // ── NBA ──
  { id: 'prizm-bk-24', name: '2024-25 Panini Prizm Basketball', shortName: 'Prizm', year: '2024-25', manufacturer: 'Panini', brand: 'Prizm', sport: 'NBA', design: 'prizm', parallelNames: PRIZM_NAMES, rewardCash: 2500, rewardXp: 400,
    description: 'The flagship chromium basketball release. Iconic Silver Prizms and the 2024 rookie class.' },
  { id: 'optic-bk-23', name: '2023-24 Donruss Optic Basketball', shortName: 'Optic', year: '2023-24', manufacturer: 'Panini', brand: 'Donruss Optic', sport: 'NBA', design: 'optic', parallelNames: OPTIC_NAMES, rewardCash: 2500, rewardXp: 350,
    description: 'Chromium Rated Rookies, led by the Victor Wembanyama rookie class.' },
  { id: 'select-bk-23', name: '2023-24 Panini Select Basketball', shortName: 'Select', year: '2023-24', manufacturer: 'Panini', brand: 'Select', sport: 'NBA', design: 'select', parallelNames: SELECT_NAMES, rewardCash: 2200, rewardXp: 350,
    description: 'Tiered Concourse design with bold die-cut style framing and colorful prizms.' },
  { id: 'donruss-bk-23', name: '2023-24 Panini Donruss Basketball', shortName: 'Donruss', year: '2023-24', manufacturer: 'Panini', brand: 'Donruss', sport: 'NBA', design: 'donruss', parallelNames: DONRUSS_NAMES, rewardCash: 1200, rewardXp: 250,
    description: 'The classic paper set, home of the Rated Rookie logo.' },
  { id: 'nt-bk-22', name: '2022-23 Panini National Treasures Basketball', shortName: 'National Treasures', year: '2022-23', manufacturer: 'Panini', brand: 'National Treasures', sport: 'NBA', design: 'treasures', premium: true,
    parallelNames: TREASURES_NAMES, printRuns: { base: 99, silver: 75, holo: 60, red: 49, purple: 35, green: 25, black: 15, gold: 10, auto: 25, patch: 10, oneofone: 1 }, rewardCash: 25000, rewardXp: 1500,
    description: 'Ultra-premium thick-stock cards. Every card is serial numbered.' },
  { id: 'flawless-bk-22', name: '2022-23 Panini Flawless Basketball', shortName: 'Flawless', year: '2022-23', manufacturer: 'Panini', brand: 'Flawless', sport: 'NBA', design: 'flawless', premium: true,
    parallelNames: FLAWLESS_NAMES, printRuns: { base: 25, silver: 20, holo: 15, red: 12, purple: 10, green: 8, black: 6, gold: 5, auto: 15, patch: 5, oneofone: 1 }, rewardCash: 60000, rewardXp: 2500,
    description: 'Gem-embedded luxury cards, delivered in a briefcase. Low print runs throughout.' },

  // ── NFL ──
  { id: 'prizm-fb-24', name: '2024 Panini Prizm Football', shortName: 'Prizm', year: '2024', manufacturer: 'Panini', brand: 'Prizm', sport: 'NFL', design: 'prizm', parallelNames: PRIZM_NAMES, rewardCash: 2500, rewardXp: 400,
    description: 'The most collected modern football set, featuring the 2024 quarterback class.' },
  { id: 'optic-fb-24', name: '2024 Donruss Optic Football', shortName: 'Optic', year: '2024', manufacturer: 'Panini', brand: 'Donruss Optic', sport: 'NFL', design: 'optic', parallelNames: OPTIC_NAMES, rewardCash: 2000, rewardXp: 350,
    description: 'Chromium Rated Rookies with Holo and Pandora parallels.' },
  { id: 'select-fb-24', name: '2024 Panini Select Football', shortName: 'Select', year: '2024', manufacturer: 'Panini', brand: 'Select', sport: 'NFL', design: 'select', parallelNames: SELECT_NAMES, rewardCash: 1800, rewardXp: 300,
    description: 'Concourse, Premier and Club levels with Tie-Dye and Zebra style prizms.' },
  { id: 'donruss-fb-24', name: '2024 Panini Donruss Football', shortName: 'Donruss', year: '2024', manufacturer: 'Panini', brand: 'Donruss', sport: 'NFL', design: 'donruss', parallelNames: DONRUSS_NAMES, rewardCash: 900, rewardXp: 200,
    description: 'Affordable paper football with the classic Rated Rookie logo.' },
  { id: 'nt-fb-23', name: '2023 Panini National Treasures Football', shortName: 'National Treasures', year: '2023', manufacturer: 'Panini', brand: 'National Treasures', sport: 'NFL', design: 'treasures', premium: true,
    parallelNames: TREASURES_NAMES, printRuns: { base: 99, silver: 75, holo: 60, red: 49, purple: 35, green: 25, black: 15, gold: 10, auto: 25, patch: 10, oneofone: 1 }, rewardCash: 22000, rewardXp: 1400,
    description: 'The pinnacle of football collecting: heavy stock, patches and on-card ink.' },

  // ── MLB ──
  { id: 'chrome-bb-23', name: '2023 Topps Chrome Baseball', shortName: 'Topps Chrome', year: '2023', manufacturer: 'Topps', brand: 'Topps Chrome', sport: 'MLB', design: 'chrome', parallelNames: CHROME_NAMES, rewardCash: 2200, rewardXp: 350,
    description: 'Topps flagship reborn in chromium, with Refractors and the legendary Superfractor.' },
  { id: 'bowman-bb-24', name: '2024 Bowman Chrome Baseball', shortName: 'Bowman Chrome', year: '2024', manufacturer: 'Bowman', brand: 'Bowman Chrome', sport: 'MLB', design: 'bowman', parallelNames: BOWMAN_NAMES, rewardCash: 2000, rewardXp: 350,
    description: 'Home of prospecting. Chrome rookies and prospect autographs.' },
  { id: 'heritage-bb-24', name: '2024 Topps Heritage Baseball', shortName: 'Heritage', year: '2024', manufacturer: 'Topps', brand: 'Topps Heritage', sport: 'MLB', design: 'heritage', parallelNames: HERITAGE_NAMES, rewardCash: 800, rewardXp: 200,
    description: 'Modern stars on a vintage-inspired card design with cream stock.' },
  { id: 'finest-bb-23', name: '2023 Topps Finest Baseball', shortName: 'Finest', year: '2023', manufacturer: 'Topps', brand: 'Topps Finest', sport: 'MLB', design: 'finest', parallelNames: FINEST_NAMES, rewardCash: 1800, rewardXp: 300,
    description: 'Premium thick chromium with X-Fractors and protective-coat finish.' },

  // ── NHL ──
  { id: 'yg-hk-23', name: '2023-24 Upper Deck Young Guns', shortName: 'Young Guns', year: '2023-24', manufacturer: 'Upper Deck', brand: 'Young Guns', sport: 'NHL', design: 'younguns', parallelNames: UD_NAMES, printRuns: { red: 100 }, rewardCash: 2200, rewardXp: 350,
    description: 'The definitive hockey rookie card, led by Connor Bedard.' },
  { id: 'ud-hk-23', name: '2023-24 Upper Deck Series 1', shortName: 'Series 1', year: '2023-24', manufacturer: 'Upper Deck', brand: 'Upper Deck', sport: 'NHL', design: 'upperdeck', parallelNames: UD_NAMES, printRuns: { red: 100 }, rewardCash: 700, rewardXp: 200,
    description: 'The flagship hockey release with every star in the league.' },
  { id: 'cup-hk-23', name: '2023-24 Upper Deck The Cup', shortName: 'The Cup', year: '2023-24', manufacturer: 'Upper Deck', brand: 'The Cup', sport: 'NHL', design: 'cup', premium: true,
    parallelNames: CUP_NAMES, printRuns: { base: 249, silver: 99, holo: 75, red: 49, purple: 35, green: 25, black: 15, gold: 10, auto: 25, patch: 10, oneofone: 1 }, rewardCash: 25000, rewardXp: 1500,
    description: "Hockey's ultra-premium release. Rookie Patch Autos are the most coveted cards in the sport." },
];

export const SET_BY_ID: Record<string, CardSet> = Object.fromEntries(SETS.map((s) => [s.id, s]));

type Row = [playerId: string, number: string, rookie: boolean, baseValue: number, teamId?: string, note?: string];

const CHECKLISTS: Record<string, Row[]> = {
  'prizm-bk-24': [
    ['wembanyama', '1', false, 15, undefined, 'Second-year Prizm of the generational Spurs center.'],
    ['lebron', '2', false, 8], ['curry', '3', false, 7], ['doncic', '4', false, 9], ['edwards', '5', false, 7],
    ['tatum', '6', false, 4], ['durant', '7', false, 4], ['giannis', '8', false, 5], ['jokic', '9', false, 5], ['sga', '10', false, 6],
    ['risacher', '201', true, 12, undefined, 'No. 1 overall pick rookie card.'], ['sarr', '202', true, 10], ['sheppard', '203', true, 9],
    ['castle', '205', true, 16, undefined, 'Rookie of the Year contender in Spurs silver and black.'], ['bronny', '220', true, 20, undefined, 'The most talked-about rookie card of the class.'],
  ],
  'optic-bk-23': [
    ['wembanyama', '201', true, 70, undefined, 'The Rated Rookie that defined a release.'], ['holmgren', '202', true, 16], ['bmiller', '203', true, 12],
    ['henderson-s', '204', true, 9], ['athompson', '205', true, 8], ['lebron', '1', false, 8], ['curry', '2', false, 7],
    ['doncic', '3', false, 9], ['morant', '4', false, 4], ['edwards', '5', false, 7],
  ],
  'select-bk-23': [
    ['wembanyama', '61', true, 55, undefined, 'Concourse-level rookie with Select’s signature framing.'], ['holmgren', '62', true, 13], ['bmiller', '63', true, 10],
    ['tatum', '21', false, 5], ['jokic', '22', false, 6], ['giannis', '23', false, 6], ['durant', '24', false, 5],
    ['doncic', '25', false, 10], ['curry', '26', false, 8], ['booker', '27', false, 4],
  ],
  'donruss-bk-23': [
    ['wembanyama', '241', true, 38, undefined, 'Rated Rookie on classic paper stock.'], ['jaquez', '246', true, 5], ['kgeorge', '247', true, 4],
    ['lebron', '10', false, 4], ['curry', '11', false, 4], ['edwards', '12', false, 4], ['haliburton', '13', false, 3],
    ['brunson', '14', false, 3], ['zion', '15', false, 3], ['embiid', '16', false, 3],
  ],
  'nt-bk-22': [
    ['jordan', '1', false, 30, 'nba-chi', 'Legends subset. Bulls-era Michael Jordan on thick premium stock.'], ['kobe', '2', false, 24, 'nba-lal', 'Legends subset honoring the Black Mamba.'],
    ['shaq', '3', false, 12, 'nba-lal'], ['lebron', '4', false, 16], ['curry', '5', false, 13],
    ['banchero', '101', true, 20, undefined, 'Rookie Patch Auto chase of the 2022 No. 1 pick.'], ['doncic', '6', false, 14], ['giannis', '7', false, 10],
  ],
  'flawless-bk-22': [
    ['jordan', '1', false, 61.5, 'nba-chi', 'Gem-embedded Flawless Legends card.'], ['kobe', '2', false, 46, 'nba-lal'], ['lebron', '3', false, 33.5],
    ['curry', '4', false, 26.5], ['banchero', '51', true, 37], ['jokic', '5', false, 23],
  ],
  'prizm-fb-24': [
    ['cwilliams', '301', true, 22, undefined, 'No. 1 overall pick Prizm rookie.'], ['daniels', '302', true, 32, undefined, 'Offensive Rookie of the Year Prizm rookie.'],
    ['maye', '303', true, 18], ['mhj', '304', true, 16], ['nabers', '305', true, 16], ['bowers', '306', true, 12],
    ['mahomes', '1', false, 9], ['allen', '2', false, 6], ['lamar', '3', false, 6], ['burrow', '4', false, 6],
    ['jefferson', '5', false, 5], ['lamb', '6', false, 4], ['chase', '7', false, 5],
  ],
  'optic-fb-24': [
    ['daniels', '201', true, 28], ['cwilliams', '202', true, 20], ['nix', '203', true, 11], ['mccarthy', '204', true, 11],
    ['odunze', '205', true, 8], ['mahomes', '1', false, 8], ['allen', '2', false, 6], ['hurts', '3', false, 4],
    ['stroud', '4', false, 6], ['nacua', '5', false, 4],
  ],
  'select-fb-24': [
    ['cwilliams', '101', true, 15], ['daniels', '102', true, 21], ['maye', '103', true, 12.5], ['nabers', '104', true, 10.5],
    ['mahomes', '1', false, 6.5], ['lamar', '2', false, 5], ['burrow', '3', false, 5], ['jefferson', '4', false, 4],
  ],
  'donruss-fb-24': [
    ['daniels', '301', true, 14], ['cwilliams', '302', true, 11], ['mcconkey', '303', true, 5.5], ['bthomas', '304', true, 5.5],
    ['mahomes', '1', false, 4], ['allen', '2', false, 3], ['barkley', '3', false, 2.5], ['henry', '4', false, 2.5],
  ],
  'nt-fb-23': [
    ['brady', '1', false, 28, 'nfl-ne', 'Legends subset. Patriots-era Tom Brady.'], ['mahomes', '2', false, 18],
    ['stroud', '101', true, 15, undefined, 'Rookie Patch Auto chase of the 2023 Offensive Rookie of the Year.'], ['bijan', '102', true, 11],
    ['allen', '3', false, 10], ['burrow', '4', false, 10],
  ],
  'chrome-bb-23': [
    ['ohtani', '17', false, 12, 'mlb-laa', 'Two-way phenom in Angels red.'], ['trout', '27', false, 6], ['judge', '99', false, 8],
    ['soto', '22', false, 5, 'mlb-sd'], ['acuna', '13', false, 5], ['betts', '50', false, 4],
    ['ghenderson', '200', true, 14, undefined, 'Rookie of the Year chrome rookie.'], ['carroll', '201', true, 11],
    ['mantle', '7', false, 24, undefined, 'Tribute card of the Mick, a fixture in Topps sets.'], ['griffey', '24', false, 14],
  ],
  'bowman-bb-24': [
    ['skenes', 'BC-1', true, 25.5, undefined, 'The flamethrower’s chrome rookie.'], ['holliday', 'BC-2', true, 12], ['langford', 'BC-3', true, 7.5],
    ['chourio', 'BC-4', true, 7.5], ['ohtani', 'BC-17', false, 10], ['judge', 'BC-99', false, 7],
    ['delacruz', 'BC-44', false, 6], ['witt', 'BC-7', false, 5],
  ],
  'heritage-bb-24': [
    ['ohtani', '17', false, 7], ['judge', '99', false, 5.5], ['trout', '27', false, 4], ['soto', '22', false, 3.5],
    ['witt', '7', false, 3.5], ['jrodriguez', '44', false, 3.5], ['ghenderson', '2', false, 4], ['holliday', '501', true, 7],
  ],
  'finest-bb-23': [
    ['ohtani', '1', false, 9, 'mlb-laa'], ['judge', '2', false, 7], ['acuna', '3', false, 5.5],
    ['ghenderson', '100', true, 11], ['carroll', '101', true, 9], ['griffey', '50', false, 12.5],
  ],
  'yg-hk-23': [
    ['bedard', '201', true, 55, undefined, 'The most anticipated Young Guns rookie in a generation.'], ['fantilli', '202', true, 11], ['carlsson', '203', true, 9],
    ['cooley', '204', true, 7], ['lhughes', '205', true, 6], ['faber', '206', true, 5], ['mintyukov', '207', true, 3.5], ['rossi', '208', true, 3.5],
  ],
  'ud-hk-23': [
    ['mcdavid', '1', false, 5], ['crosby', '2', false, 3], ['matthews', '3', false, 3], ['mackinnon', '4', false, 2.5],
    ['kucherov', '5', false, 2], ['makar', '6', false, 2.5], ['ovechkin', '7', false, 3], ['draisaitl', '8', false, 2], ['pastrnak', '9', false, 2],
  ],
  'cup-hk-23': [
    ['gretzky', '1', false, 30.5, 'nhl-edm', 'Legends card of The Great One.'], ['mcdavid', '2', false, 18.5], ['crosby', '3', false, 14.5],
    ['bedard', '101', true, 29, undefined, 'The Cup Rookie Patch Auto chase card of the decade.'], ['matthews', '4', false, 10], ['ovechkin', '5', false, 11],
  ],
};

export const CARD_TEMPLATES: CardTemplate[] = Object.entries(CHECKLISTS).flatMap(([setId, rows]) =>
  rows.map(([playerId, number, rookie, baseValue, teamId, note]) => ({
    id: `${setId}:${number}`,
    setId,
    playerId,
    number,
    rookie,
    baseValue,
    teamId,
    subset: rookie ? 'Rookie' : undefined,
    description: note ?? '',
  })),
);
