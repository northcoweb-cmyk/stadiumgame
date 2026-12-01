/* Proscenium theatre (orchestra / mezzanine / balcony fans) and outdoor
   amphitheatre (covered pavilion + general-admission lawn). Both use the
   generic arc path so rows curve around the stage. */

import { BowlTier, GB, PI, SeatT, SectionT, TierDef, box, buildBowl, gaZone, rect, segPath, vface } from "../core";

export type TheaterCfg = {
  orchestraRows: number;
  mezzRows: number;
  balconyRows: number;
  /** half-angle of the seating fan (radians) */
  spread?: number;
  sectionsPerLevel?: number;
  boxes?: boolean;
};

export const THEATER_TIERS: TierDef[] = [
  { name: "Premium Orchestra", category: "premium", base: 189 },
  { name: "Orchestra", category: "standard", base: 129 },
  { name: "Mezzanine", category: "club", base: 115 },
  { name: "Balcony", category: "standard", base: 69 },
];

export function buildTheater(G: GB, seats: SeatT[], sections: SectionT[], cfg: TheaterCfg) {
  const line = (pts: number[], tok: string, w: number, lay = 0) => G.add(pts, tok, 3, lay, -1, w);
  const cx = -5,
    spread = cfg.spread ?? 0.95;
  G.add(rect(-30, -30, 40, 30, 0), "ground", 0, 0);
  G.add(rect(-16, -13, 34, 13, 0), "carpet", 0, 0);
  // stage, proscenium, backdrop, orchestra pit
  box(G, -15, -10, 0, 10, 0, 1.05, "stage", "stageTop");
  G.add(rect(0.2, -7, 3, 7, 0), "pitArea", 0, 0);
  const pg = G.count();
  const pk = G.add(vface(-1.2, -13, -1.2, -8, 0, 13), "wall:0.75");
  G.add(vface(-1.2, 8, -1.2, 13, 0, 13), "wall:0.75");
  G.add(vface(-1.2, -8, -1.2, 8, 9.6, 13), "wall:0.85");
  line([-1.15, -8, 1.05, -1.15, -8, 9.6, -1.15, 8, 9.6, -1.15, 8, 1.05], "ringAcc", 0.18, 1);
  G.group(pg, G.count(), pk);
  G.add(vface(-14.5, -9, -14.5, 9, 1.05, 9.6), "screenIn");
  G.add(vface(-14.4, -7, -14.4, 7, 2.2, 8.2), "screen:0.7");
  // side boxes
  if (cfg.boxes !== false)
    for (const sy of [-1, 1])
      for (let k = 0; k < 2; k++) box(G, 2 + k * 3.2, sy * 12.5 - 0.9, 4.8 + k * 3.2, sy * 12.5 + 0.9, 4 + k * 0.4, 5 + k * 0.4, "fascia", "suite");

  const n = cfg.sectionsPerLevel ?? 3;
  const ids = (p: string) => (n === 3 ? [p + "L", p + "C", p + "R"] : Array.from({ length: n }, (_, i) => p + (i + 1)));
  const names = (p: string) => (n === 3 ? [p + " Left", p + " Center", p + " Right"] : Array.from({ length: n }, (_, i) => `${p} ${i + 1}`));
  const path = segPath([{ t: "arc", cx, cy: 0, r: 8, a0: spread, a1: -spread }]);
  const orch: BowlTier = { d0: 0, rows: cfg.orchestraRows, rd: 0.95, rise: 0.17, z0: 0.25, n, ids: ids("O"), names: names("Orchestra"), level: "Orchestra", pitch: 0.58, upper: false, frontZ: 0 };
  const orchD = orch.rows * orch.rd;
  const mezz: BowlTier = { d0: orchD * 0.62, rows: cfg.mezzRows, rd: 0.95, rise: 0.55, z0: 5.2, n, ids: ids("M"), names: names("Mezzanine"), level: "Mezzanine", pitch: 0.6, upper: true, frontZ: 4.2, fascia: "fascia", ribbon: false };
  const mezzD = mezz.d0 + mezz.rows * mezz.rd;
  const balc: BowlTier = { d0: mezzD - 1.2, rows: cfg.balconyRows, rd: 0.95, rise: 0.66, z0: 5.2 + mezz.rows * 0.55 + 3.6, n, ids: ids("B"), names: names("Balcony"), level: "Balcony", pitch: 0.6, upper: true, frontZ: 5.2 + mezz.rows * 0.55 + 2.6, fascia: "fascia", ribbon: false };
  const centerish = (x: number, y: number) => Math.abs(Math.atan2(y, x - cx)) < spread / 3;
  buildBowl(G, seats, sections, path, orch, (x, y, _u, row) => (centerish(x, y) && row < 12 ? 0 : 1), () => false);
  buildBowl(G, seats, sections, path, mezz, () => 2, () => false);
  buildBowl(G, seats, sections, path, balc, () => 3, () => false);
  return { look: [-6, 0, 2.2], R: 28, yaw: Math.PI / 2, pitch: 0.62, T: [6, 0, 2], tiers: THEATER_TIERS, focus: "the stage" };
}

export type AmphiCfg = { pavilionRows: number; sections: number; lawnCapacity: number; ids?: string[] };

export const AMPHI_TIERS: TierDef[] = [
  { name: "Front Orchestra", category: "vip", base: 185 },
  { name: "Pavilion Center", category: "premium", base: 115 },
  { name: "Pavilion Side", category: "standard", base: 82 },
  { name: "Lawn (GA)", category: "ga", base: 49 },
];

export function buildAmphitheater(G: GB, seats: SeatT[], sections: SectionT[], cfg: AmphiCfg) {
  const line = (pts: number[], tok: string, w: number, lay = 0) => G.add(pts, tok, 3, lay, -1, w);
  const cx = -12,
    spread = 1.0;
  G.add(rect(-40, -80, 100, 80, 0), "lawn:0.7", 0, 0);
  // stage house
  box(G, -26, -13, -12, 13, 0, 1.6, "stage", "stageTop");
  const sh = G.count();
  const k = G.add(vface(-25.5, -11, -25.5, 11, 1.6, 14), "screenIn");
  G.add(vface(-25.4, -9, -25.4, 9, 2.6, 11), "screen");
  G.add(vface(-26, -13, -12, -13, 0, 15), "wall:0.7");
  G.add(vface(-12, 13, -26, 13, 0, 15), "wall:0.7");
  G.group(sh, G.count(), k);
  G.add(rect(-12, -12, -9.5, 12, 0), "concrete", 0, 0);

  const path = segPath([{ t: "arc", cx, cy: 0, r: 3.5, a0: spread, a1: -spread }]);
  const n = cfg.sections;
  const pav: BowlTier = { d0: 0, rows: cfg.pavilionRows, rd: 0.9, rise: 0.26, z0: 0.3, n, ids: cfg.ids ?? Array.from({ length: n }, (_, i) => String(i + 1)), names: (cfg.ids ?? Array.from({ length: n }, (_, i) => String(i + 1))).map((s) => `Section ${s}`), level: "Pavilion", pitch: 0.58, upper: false, frontZ: 0 };
  const centerish = (x: number, y: number) => Math.abs(Math.atan2(y, x - cx)) < spread / 2.6;
  buildBowl(G, seats, sections, path, pav, (x, y, _u, row) => (centerish(x, y) ? (row < 6 ? 0 : 1) : 2), () => false);
  const pavD = 3.5 + cfg.pavilionRows * 0.9,
    pavZ = 0.3 + cfg.pavilionRows * 0.26;
  // pavilion roof outline + columns (kept as lines so the seats stay visible)
  const roof: number[] = [];
  for (let i = 0; i <= 16; i++) {
    const a = -spread - 0.06 + (i * (2 * spread + 0.12)) / 16;
    roof.push(cx + Math.cos(a) * (pavD + 1), Math.sin(a) * (pavD + 1), 17);
  }
  roof.push(-12, -14, 17.5, -12, 14, 17.5);
  roof.push(roof[0], roof[1], roof[2]);
  const rg = G.count();
  const rk = line(roof, "truss", 0.4, 1);
  for (let i = 0; i <= 4; i++) {
    const a = -spread + (i * 2 * spread) / 4;
    line([cx + Math.cos(a) * (pavD + 1), Math.sin(a) * (pavD + 1), pavZ, cx + Math.cos(a) * (pavD + 1), Math.sin(a) * (pavD + 1), 17], "truss", 0.3, 1);
  }
  G.group(rg, G.count(), rk);
  // lawn GA: sloped fan behind the pavilion
  const r0 = pavD + 2.5,
    r1 = pavD + 34;
  const poly: number[] = [];
  for (let i = 0; i <= 18; i++) {
    const a = -1.15 + (i * 2.3) / 18;
    poly.push(cx + Math.cos(a) * r0, Math.sin(a) * r0);
  }
  for (let i = 18; i >= 0; i--) {
    const a = -1.15 + (i * 2.3) / 18;
    poly.push(cx + Math.cos(a) * r1, Math.sin(a) * r1);
  }
  gaZone(G, seats, sections, { id: "LAWN", name: "Lawn — General Admission", level: "Lawn", poly, capacity: cfg.lawnCapacity, tier: 3, fx: -1, fy: 0, z: pavZ + 1.2 });
  return { look: [-18, 0, 3], R: 62, yaw: 1.1, pitch: 0.7, T: [8, 0, 0], tiers: AMPHI_TIERS, focus: "the stage" };
}
export { PI };
