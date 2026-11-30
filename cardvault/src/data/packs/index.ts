import type { PackDef, PackSlot, ParallelId } from '@/types';

// ───────────────────────────────────────────────────────────────
// Pack catalog. Prices are virtual in-game prices, not retail pricing.
// The odds shown in the shop are computed directly from these slot tables,
// so what players see is exactly what the generator uses.
// Weights are relative (they do not need to add up to 100).
// ───────────────────────────────────────────────────────────────

type Odds = Partial<Record<ParallelId, number>>;

export const ODDS = {
  retail: { base: 84, silver: 8, holo: 4.5, red: 1.8, purple: 0.9, green: 0.4, black: 0.2, gold: 0.08, auto: 0.1, patch: 0.015, oneofone: 0.004 } as Odds,
  standard: { base: 77, silver: 11, holo: 6.5, red: 2.5, purple: 1.3, green: 0.6, black: 0.3, gold: 0.12, auto: 0.2, patch: 0.03, oneofone: 0.006 } as Odds,
  hobby: { base: 68, silver: 13, holo: 8.5, red: 4.5, purple: 2.6, green: 1.4, black: 0.8, gold: 0.35, auto: 0.6, patch: 0.15, oneofone: 0.03 } as Odds,
  numberedHit: { red: 42, purple: 26, green: 14, black: 8, gold: 3, auto: 5.5, patch: 1.2, oneofone: 0.3 } as Odds,
  premiumHit: { purple: 26, green: 24, black: 18, gold: 8, auto: 18, patch: 5, oneofone: 1 } as Odds,
  autoHit: { auto: 82, patch: 16, oneofone: 2 } as Odds,
  luxury: { base: 46, silver: 18, holo: 14, red: 9, purple: 6, green: 3.5, black: 2, gold: 0.8, auto: 0.6, patch: 0.08, oneofone: 0.02 } as Odds,
  rookieChase: { base: 70, silver: 14, holo: 8, red: 3.8, purple: 2, green: 1, black: 0.6, gold: 0.25, auto: 0.35, patch: 0.08, oneofone: 0.015 } as Odds,
};

const slot = (count: number, label: string, odds: Odds, rookieOnly?: boolean): PackSlot => ({ count, label, odds, rookieOnly });

export const PACKS: PackDef[] = [
  // ── Basketball ──
  {
    id: 'donruss-bk-blaster', name: 'Donruss Basketball Value Pack', brand: 'Donruss', sport: 'NBA', tier: 'Budget', categories: ['Basketball', 'Budget'],
    price: 50, setIds: ['donruss-bk-23'], slots: [slot(5, 'Base & Parallels', ODDS.retail)], unlockLevel: 1,
    colors: ['#0d2a5c', '#d6463f', '#e9edf2'], description: 'Five paper cards from 2023-24 Donruss. Chase the Wembanyama Rated Rookie.',
  },
  {
    id: 'optic-bk-pack', name: 'Donruss Optic Basketball Pack', brand: 'Donruss Optic', sport: 'NBA', tier: 'Standard', categories: ['Basketball'],
    price: 125, setIds: ['optic-bk-23'], slots: [slot(5, 'Chromium Cards', ODDS.standard)], unlockLevel: 1,
    colors: ['#0b0d12', '#3a7bd5', '#c9ced6'], description: 'Five chromium cards. Holos fall often and the Wemby Rated Rookie is the chase.',
  },
  {
    id: 'select-bk-pack', name: 'Select Basketball Pack', brand: 'Select', sport: 'NBA', tier: 'Premium', categories: ['Basketball'],
    price: 350, setIds: ['select-bk-23'], slots: [slot(5, 'Concourse Cards', ODDS.hobby), slot(1, 'Numbered or Better', ODDS.numberedHit)], unlockLevel: 2,
    colors: ['#14141a', '#8f5bd6', '#d6d9de'], description: 'Six cards including one guaranteed serial-numbered parallel or better.',
  },
  {
    id: 'prizm-bk-hobby', name: 'Prizm Basketball Hobby Pack', brand: 'Prizm', sport: 'NBA', tier: 'Hobby', categories: ['Basketball'],
    price: 750, setIds: ['prizm-bk-24'], slots: [slot(7, 'Prizm Base & Parallels', ODDS.hobby), slot(1, 'Numbered Prizm', ODDS.numberedHit), slot(1, 'Hobby Hit', ODDS.premiumHit)], unlockLevel: 3,
    colors: ['#0c0d10', '#c9ced6', '#d6463f'], description: 'Nine 2024-25 Prizm cards with a numbered Prizm and a hobby hit in every pack.',
  },
  {
    id: 'nba-rookie-chase', name: 'NBA Rookie Chase Pack', brand: 'CardVault Select', sport: 'NBA', tier: 'Premium', categories: ['Basketball', 'Special'],
    price: 350, setIds: ['prizm-bk-24', 'optic-bk-23', 'select-bk-23', 'donruss-bk-23'], slots: [slot(7, 'Rookies Only', ODDS.rookieChase, true)], unlockLevel: 2,
    colors: ['#101216', '#c8a961', '#f1dea3'], description: 'Seven rookie cards drawn from every modern basketball set in the vault.',
  },
  {
    id: 'premium-bk-box', name: 'Premium Basketball Hobby Box', brand: 'Prizm', sport: 'NBA', tier: 'Ultra', categories: ['Basketball', 'Premium'],
    price: 3000, setIds: ['prizm-bk-24', 'select-bk-23', 'optic-bk-23'], slots: [slot(18, 'Box Cards', ODDS.hobby), slot(3, 'Numbered Prizms', ODDS.numberedHit), slot(3, 'Autographs', ODDS.autoHit)],
    unlockLevel: 8, colors: ['#08090b', '#c8a961', '#c9ced6'], description: 'A full box break: 24 cards, three numbered parallels and three guaranteed autographs.',
  },

  // ── Football ──
  {
    id: 'donruss-fb-value', name: 'Donruss Football Value Pack', brand: 'Donruss', sport: 'NFL', tier: 'Budget', categories: ['Football', 'Budget'],
    price: 50, setIds: ['donruss-fb-24'], slots: [slot(5, 'Base & Parallels', ODDS.retail)], unlockLevel: 1,
    colors: ['#1a1d24', '#d6463f', '#e9edf2'], description: 'Five cards of 2024 Donruss. Jayden Daniels and Caleb Williams Rated Rookies inside.',
  },
  {
    id: 'prizm-fb-pack', name: 'Prizm Football Pack', brand: 'Prizm', sport: 'NFL', tier: 'Standard', categories: ['Football'],
    price: 125, setIds: ['prizm-fb-24'], slots: [slot(5, 'Prizm Cards', ODDS.standard)], unlockLevel: 1,
    colors: ['#0c0d10', '#c9ced6', '#3a7bd5'], description: 'Five 2024 Prizm Football cards. The 2024 quarterback class is the chase.',
  },
  {
    id: 'optic-fb-pack', name: 'Donruss Optic Football Pack', brand: 'Donruss Optic', sport: 'NFL', tier: 'Premium', categories: ['Football'],
    price: 350, setIds: ['optic-fb-24'], slots: [slot(4, 'Chromium Cards', ODDS.hobby), slot(1, 'Numbered or Better', ODDS.numberedHit)], unlockLevel: 2,
    colors: ['#0b0d12', '#3fae6a', '#c9ced6'], description: 'Five chromium cards including a guaranteed numbered parallel or better.',
  },
  {
    id: 'select-fb-hobby', name: 'Select Football Hobby Pack', brand: 'Select', sport: 'NFL', tier: 'Hobby', categories: ['Football'],
    price: 750, setIds: ['select-fb-24'], slots: [slot(6, 'Select Cards', ODDS.hobby), slot(1, 'Numbered Prizm', ODDS.numberedHit), slot(1, 'Hobby Hit', ODDS.premiumHit)], unlockLevel: 3,
    colors: ['#14141a', '#d4b25e', '#d6d9de'], description: 'Eight Select cards, a numbered Prizm and a hobby hit.',
  },
  {
    id: 'nfl-rookie-chase', name: 'NFL Rookie Chase Pack', brand: 'CardVault Select', sport: 'NFL', tier: 'Premium', categories: ['Football', 'Special'],
    price: 350, setIds: ['prizm-fb-24', 'optic-fb-24', 'select-fb-24', 'donruss-fb-24'], slots: [slot(7, 'Rookies Only', ODDS.rookieChase, true)], unlockLevel: 2,
    colors: ['#101216', '#c8a961', '#e9edf2'], description: 'Seven rookie cards from the 2024 football class.',
  },

  // ── Baseball ──
  {
    id: 'heritage-bb-value', name: 'Topps Heritage Value Pack', brand: 'Topps Heritage', sport: 'MLB', tier: 'Budget', categories: ['Baseball', 'Budget'],
    price: 50, setIds: ['heritage-bb-24'], slots: [slot(5, 'Heritage Cards', ODDS.retail)], unlockLevel: 1,
    colors: ['#efe6d2', '#b23a2e', '#1a2a4a'], description: 'Five vintage-styled cards on cream stock.',
  },
  {
    id: 'chrome-bb-pack', name: 'Topps Chrome Baseball Pack', brand: 'Topps Chrome', sport: 'MLB', tier: 'Standard', categories: ['Baseball'],
    price: 125, setIds: ['chrome-bb-23'], slots: [slot(5, 'Chrome Cards', ODDS.standard)], unlockLevel: 1,
    colors: ['#0c0d10', '#d6463f', '#c9ced6'], description: 'Five chromium cards. Refractors, Mantle tributes and the Superfractor.',
  },
  {
    id: 'bowman-bb-pack', name: 'Bowman Chrome Pack', brand: 'Bowman Chrome', sport: 'MLB', tier: 'Premium', categories: ['Baseball'],
    price: 350, setIds: ['bowman-bb-24'], slots: [slot(4, 'Chrome Cards', ODDS.hobby), slot(1, 'Numbered or Better', ODDS.numberedHit)], unlockLevel: 2,
    colors: ['#0a1630', '#3a7bd5', '#e9edf2'], description: 'Five prospect-focused cards with a guaranteed numbered Refractor or better.',
  },
  {
    id: 'mlb-rookie-chase', name: 'MLB Rookie Chase Pack', brand: 'CardVault Select', sport: 'MLB', tier: 'Premium', categories: ['Baseball', 'Special'],
    price: 350, setIds: ['chrome-bb-23', 'bowman-bb-24', 'heritage-bb-24', 'finest-bb-23'], slots: [slot(8, 'Rookies Only', ODDS.rookieChase, true)], unlockLevel: 2,
    colors: ['#101216', '#c8a961', '#d6463f'], description: 'Eight baseball rookie cards from Chrome, Bowman, Heritage and Finest.',
  },
  {
    id: 'finest-bb-hobby', name: 'Topps Finest Hobby Pack', brand: 'Topps Finest', sport: 'MLB', tier: 'Hobby', categories: ['Baseball'],
    price: 750, setIds: ['finest-bb-23', 'chrome-bb-23'], slots: [slot(5, 'Finest & Chrome', ODDS.hobby), slot(1, 'Numbered Refractor', ODDS.numberedHit), slot(1, 'Hobby Hit', ODDS.premiumHit)], unlockLevel: 4,
    colors: ['#0c0d10', '#9fd3ff', '#c9ced6'], description: 'Seven premium chromium cards with a numbered Refractor and a hit.',
  },

  // ── Hockey ──
  {
    id: 'ud-hk-pack', name: 'Upper Deck Series 1 Pack', brand: 'Upper Deck', sport: 'NHL', tier: 'Budget', categories: ['Hockey', 'Budget'],
    price: 50, setIds: ['ud-hk-23', 'yg-hk-23'], slots: [slot(5, 'Series 1 Cards', ODDS.retail)], unlockLevel: 1,
    colors: ['#0b1d3a', '#c8102e', '#e9edf2'], description: 'Five Series 1 cards. Young Guns rookies fall in these packs too.',
  },
  {
    id: 'yg-chase-pack', name: 'Young Guns Chase Pack', brand: 'Young Guns', sport: 'NHL', tier: 'Premium', categories: ['Hockey'],
    price: 350, setIds: ['yg-hk-23'], slots: [slot(5, 'Young Guns', ODDS.hobby, true), slot(1, 'Numbered or Better', ODDS.numberedHit, true)], unlockLevel: 2,
    colors: ['#101216', '#c8102e', '#e9edf2'], description: 'Six Young Guns rookies with one numbered parallel or better. Chase the Bedard.',
  },
  {
    id: 'cup-hk-elite', name: 'The Cup Elite Pack', brand: 'The Cup', sport: 'NHL', tier: 'Elite', categories: ['Hockey', 'Premium'],
    price: 1500, setIds: ['cup-hk-23'], slots: [slot(3, 'Numbered Cards', ODDS.luxury), slot(1, 'Autograph', ODDS.autoHit)], unlockLevel: 10,
    colors: ['#08090b', '#c8a961', '#e9edf2'], description: 'Four ultra-premium hockey cards and a guaranteed autograph.',
  },

  // ── Premium ──
  {
    id: 'nt-premium', name: 'National Treasures Premium Pack', brand: 'National Treasures', sport: 'MULTI', tier: 'Elite', categories: ['Premium'],
    price: 1500, setIds: ['nt-bk-22', 'nt-fb-23'], slots: [slot(3, 'Numbered Treasures', ODDS.luxury), slot(1, 'Autograph', ODDS.autoHit)], unlockLevel: 10,
    colors: ['#0d0b08', '#c8a961', '#5e4c22'], description: 'Basketball and football Treasures. Every card is numbered and one is signed.',
  },
  {
    id: 'flawless-vault', name: 'Flawless Vault Pack', brand: 'Flawless', sport: 'NBA', tier: 'Ultra', categories: ['Premium', 'Basketball'],
    price: 3000, setIds: ['flawless-bk-22'], slots: [slot(2, 'Flawless Cards', ODDS.luxury), slot(1, 'Autograph', ODDS.autoHit)], unlockLevel: 20,
    colors: ['#060606', '#e6cf8f', '#2a2a2a'], description: 'Three gem-embedded Flawless cards with a guaranteed autograph.',
  },
  {
    id: 'ultimate-mystery', name: 'Ultimate Mystery Pack', brand: 'CardVault', sport: 'MULTI', tier: 'Elite', categories: ['Premium', 'Special'],
    price: 1500, setIds: [
      'prizm-bk-24', 'optic-bk-23', 'select-bk-23', 'donruss-bk-23', 'nt-bk-22', 'flawless-bk-22', 'prizm-fb-24', 'optic-fb-24', 'select-fb-24',
      'donruss-fb-24', 'nt-fb-23', 'chrome-bb-23', 'bowman-bb-24', 'heritage-bb-24', 'finest-bb-23', 'yg-hk-23', 'ud-hk-23', 'cup-hk-23',
    ],
    slots: [slot(5, 'Any Set, Any Sport', ODDS.luxury), slot(3, 'Mystery Hits', ODDS.premiumHit)], unlockLevel: 6,
    colors: ['#0a0a0c', '#8f5bd6', '#c8a961'], description: 'Eight cards from every set in the vault across all four sports, with three mystery hits.',
  },

  // ── Special releases (one is featured each week) ──
  {
    id: 'legends-vault', name: 'Legends Vault Pack', brand: 'CardVault Legends', sport: 'MULTI', tier: 'Hobby', categories: ['Special'], special: true,
    price: 750, setIds: ['nt-bk-22', 'nt-fb-23', 'chrome-bb-23', 'finest-bb-23', 'cup-hk-23'], legendsOnly: true,
    slots: [slot(3, 'Legends', ODDS.standard), slot(1, 'Numbered Legend', ODDS.numberedHit)], unlockLevel: 5,
    colors: ['#0d0b08', '#c8a961', '#e9edf2'], description: 'Four legend cards, one numbered or better: Jordan, Kobe, Shaq, Brady, Mantle, Griffey and Gretzky.',
  },
  {
    id: 'rookie-rush', name: 'Rookie Rush Multi-Sport', brand: 'CardVault Select', sport: 'MULTI', tier: 'Premium', categories: ['Special'], special: true,
    price: 350, setIds: ['prizm-bk-24', 'optic-bk-23', 'prizm-fb-24', 'optic-fb-24', 'chrome-bb-23', 'bowman-bb-24', 'yg-hk-23'],
    slots: [slot(2, 'Rookies', ODDS.rookieChase, true), slot(1, 'Numbered Rookie', ODDS.numberedHit, true)], unlockLevel: 3,
    colors: ['#101216', '#4fbf8a', '#e9edf2'], description: 'Three rookies from four sports with a guaranteed numbered rookie.',
  },
  {
    id: 'chrome-night', name: 'Chrome Night Special', brand: 'CardVault Select', sport: 'MULTI', tier: 'Standard', categories: ['Special'], special: true,
    price: 125, setIds: ['prizm-bk-24', 'optic-bk-23', 'prizm-fb-24', 'chrome-bb-23', 'bowman-bb-24'],
    slots: [slot(5, 'Chromium Cards', ODDS.standard)], unlockLevel: 1,
    colors: ['#0b0d12', '#9fd3ff', '#c9ced6'], description: 'Five chromium cards from basketball, football and baseball.',
  },
];

export const PACK_BY_ID: Record<string, PackDef> = Object.fromEntries(PACKS.map((p) => [p.id, p]));

export const SPECIAL_PACK_IDS = PACKS.filter((p) => p.special).map((p) => p.id);
