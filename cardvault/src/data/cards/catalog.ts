import type { CardSet, CardTemplate, ParallelId, Player, Team } from '@/types';
import { PLAYER_BY_ID, TEAM_BY_ID } from '../players';
import { CARD_TEMPLATES, SETS, SET_BY_ID } from '../sets';
import { PARALLELS } from './parallels';

export const TEMPLATE_BY_ID: Record<string, CardTemplate> = Object.fromEntries(CARD_TEMPLATES.map((t) => [t.id, t]));

export const TEMPLATES_BY_SET: Record<string, CardTemplate[]> = SETS.reduce((acc, s) => {
  acc[s.id] = CARD_TEMPLATES.filter((t) => t.setId === s.id);
  return acc;
}, {} as Record<string, CardTemplate[]>);

export function getTemplate(id: string): CardTemplate | undefined {
  return TEMPLATE_BY_ID[id];
}

export interface CardInfo {
  template: CardTemplate;
  player: Player;
  team: Team;
  set: CardSet;
}

const FALLBACK_TEAM: Team = { id: 'unknown', city: '', name: 'Free Agent', abbr: 'FA', sport: 'NBA', primary: '#2d3139', secondary: '#c9ced6' };

export function cardInfo(templateId: string): CardInfo | null {
  const template = TEMPLATE_BY_ID[templateId];
  if (!template) return null;
  const player = PLAYER_BY_ID[template.playerId];
  const set = SET_BY_ID[template.setId];
  if (!player || !set) return null;
  const team = TEAM_BY_ID[template.teamId ?? player.teamId] ?? { ...FALLBACK_TEAM, sport: player.sport };
  return { template, player, team, set };
}

export function parallelName(setId: string, parallel: ParallelId, playerId?: string): string {
  if (parallel === 'base') return 'Base';
  const set = SET_BY_ID[setId];
  const name = set?.parallelNames?.[parallel] ?? PARALLELS[parallel].label;
  if (parallel === 'auto' && playerId && PLAYER_BY_ID[playerId]?.cutAuto) return 'Cut Signature';
  return name;
}

export function printRun(setId: string, parallel: ParallelId): number | null {
  const set = SET_BY_ID[setId];
  if (set?.printRuns && parallel in set.printRuns) return set.printRuns[parallel] ?? null;
  return PARALLELS[parallel].printRun;
}

export function describeTemplate(templateId: string): string {
  const info = cardInfo(templateId);
  if (!info) return '';
  const { template, player, team, set } = info;
  const base = `${set.name} #${template.number} — ${player.name}, ${team.city} ${team.name} (${player.position}).`;
  const rc = template.rookie ? ' Rookie card.' : '';
  const legend = player.legend ? ' A legend of the game.' : '';
  return `${base}${rc}${legend}${template.description ? ' ' + template.description : ''}`;
}

export const ALL_TEMPLATES = CARD_TEMPLATES;
export const ALL_SETS = SETS;
