import { describe, expect, it } from "vitest";
import { VENUES, EVENTS, eventModel, getVenue } from "@/services/catalog";
import { buildVenueModel } from "@/engine/build";

describe("venue geometry engine", () => {
  for (const v of VENUES) {
    for (const [layout, spec] of Object.entries(v.layouts)) {
      it(`builds ${v.id}:${layout}`, () => {
        const m = buildVenueModel(`${v.id}:${layout}`, spec);
        expect(m.seats.length).toBeGreaterThan(300);
        expect(m.sections.length).toBeGreaterThan(3);
        expect(m.geo.np).toBeGreaterThan(m.seats.filter((s) => !s.ga).length);
        // section ids unique
        expect(new Set(m.sections.map((s) => s.id)).size).toBe(m.sections.length);
        // every seat belongs to a section range and has a finite position
        for (const s of m.sections) for (let i = s.start; i < s.end; i++) expect(m.seats[i].sec).toBe(m.sections.indexOf(s));
        for (const s of m.seats) expect(Number.isFinite(s.x + s.y + s.z)).toBe(true);
        // vertex buffer is finite
        for (let i = 0; i < m.geo.v.length; i++) if (!Number.isFinite(m.geo.v[i])) throw new Error("NaN vertex");
        // tiers referenced exist
        for (const s of m.seats) expect(m.tiers[s.tier]).toBeTruthy();
        // seat keys unique
        const keys = new Set(m.seats.map((s) => `${m.sections[s.sec].id}-${s.row}-${s.num}`));
        expect(keys.size).toBe(m.seats.length);
        console.log(`${v.id}:${layout} seats=${m.seats.length} sections=${m.sections.length} polys=${m.geo.np}`);
      });
    }
  }
  it("every event resolves to a venue layout", () => {
    for (const e of EVENTS) {
      expect(getVenue(e.venueId), e.id).toBeTruthy();
      expect(() => eventModel(e)).not.toThrow();
    }
  });
});
