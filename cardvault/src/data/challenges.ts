export interface ChallengeDef {
  id: string;
  title: string;
  counter: string;
  target: number;
  rewardCash: number;
}

// Daily challenge pool. Three are chosen each day (deterministically by date).
// Counters are incremented by game actions and reset at local midnight.
export const CHALLENGES: ChallengeDef[] = [
  { id: 'open3', title: 'Open 3 packs', counter: 'packsOpened', target: 3, rewardCash: 300 },
  { id: 'open6', title: 'Open 6 packs', counter: 'packsOpened', target: 6, rewardCash: 650 },
  { id: 'nba5', title: 'Collect 5 basketball cards', counter: 'cards:NBA', target: 5, rewardCash: 250 },
  { id: 'nfl5', title: 'Collect 5 football cards', counter: 'cards:NFL', target: 5, rewardCash: 250 },
  { id: 'mlb5', title: 'Collect 5 baseball cards', counter: 'cards:MLB', target: 5, rewardCash: 250 },
  { id: 'nhl5', title: 'Collect 5 hockey cards', counter: 'cards:NHL', target: 5, rewardCash: 250 },
  { id: 'sell1', title: 'Sell 1 card', counter: 'sold', target: 1, rewardCash: 150 },
  { id: 'sell5', title: 'Sell 5 cards', counter: 'sold', target: 5, rewardCash: 400 },
  { id: 'grade1', title: 'Submit 1 card for grading', counter: 'graded', target: 1, rewardCash: 250 },
  { id: 'buy1', title: 'Buy a card on the marketplace', counter: 'bought', target: 1, rewardCash: 200 },
  { id: 'trade1', title: 'Complete a trade', counter: 'traded', target: 1, rewardCash: 400 },
  { id: 'rookie3', title: 'Pull 3 rookie cards', counter: 'rookies', target: 3, rewardCash: 300 },
  { id: 'numbered1', title: 'Pull a numbered card', counter: 'numbered', target: 1, rewardCash: 350 },
  { id: 'list2', title: 'List 2 cards on the market', counter: 'listed', target: 2, rewardCash: 150 },
];

export const CHALLENGE_BY_ID: Record<string, ChallengeDef> = Object.fromEntries(CHALLENGES.map((c) => [c.id, c]));
