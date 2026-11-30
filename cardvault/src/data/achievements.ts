import type { GameState } from '@/types';

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  target: number;
  rewardCash: number;
  category: 'Packs' | 'Collection' | 'Grading' | 'Market' | 'Sets' | 'Milestones';
  progress: (s: GameState, ctx: AchievementCtx) => number;
}

export interface AchievementCtx {
  collectionValue: number;
  completedSets: number;
}

const L = (s: GameState) => s.lifetime;

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-pack', title: 'First Pack Opened', description: 'Rip your very first pack.', target: 1, rewardCash: 100, category: 'Packs', progress: (s) => L(s).packsOpened },
  { id: 'packs-10', title: 'Pack Habit', description: 'Open 10 packs.', target: 10, rewardCash: 250, category: 'Packs', progress: (s) => L(s).packsOpened },
  { id: 'packs-50', title: 'Box Breaker', description: 'Open 50 packs.', target: 50, rewardCash: 1000, category: 'Packs', progress: (s) => L(s).packsOpened },
  { id: 'packs-250', title: 'Case Buster', description: 'Open 250 packs.', target: 250, rewardCash: 5000, category: 'Packs', progress: (s) => L(s).packsOpened },
  { id: 'first-rookie', title: 'First Rookie Card', description: 'Pull a rookie card.', target: 1, rewardCash: 100, category: 'Collection', progress: (s) => L(s).rookiesPulled },
  { id: 'first-numbered', title: 'By the Numbers', description: 'Pull a serial-numbered parallel.', target: 1, rewardCash: 150, category: 'Collection', progress: (s) => L(s).numberedPulled },
  { id: 'first-auto', title: 'On-Card Ink', description: 'Pull an autograph or patch autograph.', target: 1, rewardCash: 500, category: 'Collection', progress: (s) => L(s).autosPulled },
  { id: 'first-1of1', title: 'First One of One', description: 'Pull a true one-of-one.', target: 1, rewardCash: 2500, category: 'Collection', progress: (s) => L(s).oneOfOnes },
  { id: 'discover-50', title: 'Checklist Explorer', description: 'Discover 50 different cards.', target: 50, rewardCash: 750, category: 'Collection', progress: (s) => s.discovered.length },
  { id: 'cards-100', title: '100 Cards Collected', description: 'Collect 100 cards in total.', target: 100, rewardCash: 750, category: 'Collection', progress: (s) => L(s).cardsAcquired },
  { id: 'cards-500', title: 'Overflowing Vault', description: 'Collect 500 cards in total.', target: 500, rewardCash: 2500, category: 'Collection', progress: (s) => L(s).cardsAcquired },
  { id: 'card-10k', title: 'First $10,000 Card', description: 'Own a single card valued at $10,000 or more.', target: 10_000, rewardCash: 1000, category: 'Milestones', progress: (s) => L(s).highestCardValue },
  { id: 'coll-25k', title: 'Serious Collector', description: 'Reach a $25,000 collection value.', target: 25_000, rewardCash: 750, category: 'Milestones', progress: (s, c) => Math.max(L(s).peakCollection, c.collectionValue) },
  { id: 'coll-100k', title: 'First $100,000 Collection', description: 'Reach a $100,000 collection value.', target: 100_000, rewardCash: 5000, category: 'Milestones', progress: (s, c) => Math.max(L(s).peakCollection, c.collectionValue) },
  { id: 'first-grade', title: 'Into the Slab', description: 'Get a card graded.', target: 1, rewardCash: 100, category: 'Grading', progress: (s) => L(s).cardsGraded },
  { id: 'first-gem', title: 'First Gem Mint 10', description: 'Receive a Gem Mint 10 grade.', target: 1, rewardCash: 750, category: 'Grading', progress: (s) => L(s).gem10s },
  { id: 'gem-10', title: 'Gem Factory', description: 'Receive ten Gem Mint 10 grades.', target: 10, rewardCash: 3000, category: 'Grading', progress: (s) => L(s).gem10s },
  { id: 'first-sale', title: 'Open for Business', description: 'Sell your first card.', target: 1, rewardCash: 100, category: 'Market', progress: (s) => L(s).cardsSold },
  { id: 'sales-25', title: 'Dealer Table', description: 'Sell 25 cards.', target: 25, rewardCash: 750, category: 'Market', progress: (s) => L(s).cardsSold },
  { id: 'first-buy', title: 'Market Buyer', description: 'Buy a card on the marketplace.', target: 1, rewardCash: 100, category: 'Market', progress: (s) => L(s).cardsBought },
  { id: 'first-trade', title: 'Trade Desk', description: 'Complete a trade with a collector.', target: 1, rewardCash: 250, category: 'Market', progress: (s) => L(s).tradesCompleted },
  { id: 'profit-10k', title: 'In the Green', description: 'Earn $10,000 in realized profit.', target: 10_000, rewardCash: 1500, category: 'Market', progress: (s) => L(s).realizedProfit },
  { id: 'first-set', title: 'Set Builder', description: 'Complete a full set checklist.', target: 1, rewardCash: 500, category: 'Sets', progress: (_s, c) => c.completedSets },
  { id: 'sets-5', title: 'Master Set Collector', description: 'Complete five sets.', target: 5, rewardCash: 5000, category: 'Sets', progress: (_s, c) => c.completedSets },
  { id: 'level-10', title: 'Advanced Collector', description: 'Reach collector level 10.', target: 10, rewardCash: 1000, category: 'Milestones', progress: (s) => s.level },
  { id: 'level-20', title: 'Elite Collector', description: 'Reach collector level 20.', target: 20, rewardCash: 3000, category: 'Milestones', progress: (s) => s.level },
];
