/* Venue model factory: venue data (src/data/venues.json) describes which layout
   type to build and its section/row configuration; this module turns that into
   renderable geometry + seat list. Results are cached per layout key. */

import { SeatT, SectionT, VenueModel, geoBuilder } from "./core";
import { ArenaCfg, buildArena } from "./layouts/arena";
import { BaseballCfg, buildBaseball } from "./layouts/baseball";
import { FootballCfg, buildFootball } from "./layouts/football";
import { AmphiCfg, TheaterCfg, buildAmphitheater, buildTheater } from "./layouts/theater";

export type LayoutSpec =
  | { type: "football"; cfg: FootballCfg }
  | { type: "baseball"; cfg: BaseballCfg }
  | { type: "arena"; cfg: ArenaCfg }
  | { type: "theater"; cfg: TheaterCfg }
  | { type: "amphitheater"; cfg: AmphiCfg };

const cache = new Map<string, VenueModel>();

export function buildVenueModel(key: string, spec: LayoutSpec): VenueModel {
  const hit = cache.get(key);
  if (hit) return hit;
  const G = geoBuilder();
  const seats: SeatT[] = [];
  const sections: SectionT[] = [];
  let r: { look: number[]; R: number; yaw: number; pitch: number; T: number[]; tiers: VenueModel["tiers"]; focus: string };
  switch (spec.type) {
    case "football":
      r = buildFootball(G, seats, sections, spec.cfg);
      break;
    case "baseball":
      r = buildBaseball(G, seats, sections, spec.cfg);
      break;
    case "arena":
      r = buildArena(G, seats, sections, spec.cfg);
      break;
    case "theater":
      r = buildTheater(G, seats, sections, spec.cfg);
      break;
    case "amphitheater":
      r = buildAmphitheater(G, seats, sections, spec.cfg);
      break;
  }
  // de-duplicate section ids defensively (ids must be unique for ticket IDs)
  const seen = new Map<string, number>();
  for (const s of sections) {
    const n = seen.get(s.id) || 0;
    if (n) s.id = `${s.id}-${n + 1}`;
    seen.set(s.id, n + 1);
  }
  const model: VenueModel = {
    key,
    kind: spec.type === "arena" ? `arena:${spec.cfg.variant}` : spec.type,
    geo: G.done(),
    seats,
    sections,
    tiers: r.tiers,
    R: r.R,
    look: r.look,
    yaw: r.yaw,
    pitch: r.pitch,
    T: r.T,
    focusLabel: r.focus,
    unitsToFeet: 3.28084,
  };
  cache.set(key, model);
  return model;
}

export function clearModelCache() {
  cache.clear();
}
