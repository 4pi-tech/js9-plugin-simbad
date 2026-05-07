import { describe, expect, it } from "vitest";
import { colorFor, defaultColor, styleFor } from "../src/style";

describe("style.colorFor", () => {
    it("maps galaxies to the galaxy colour", () => {
        expect(colorFor("G")).toBe("#FF6699");
    });
    it("maps clusters to the cluster colour", () => {
        expect(colorFor("GlC")).toBe("#FFAA33");
        expect(colorFor("OpC")).toBe("#FFAA33");
    });
    it("distinguishes star types from a single asterisk", () => {
        expect(colorFor("*")).toBe("#88CCFF");
        expect(colorFor("**")).toBe("#88CCFF");
    });
    it("falls back to default for unknown otypes", () => {
        expect(colorFor("ZZZ_unknown")).toBe(defaultColor);
        expect(colorFor("")).toBe(defaultColor);
        expect(colorFor(null)).toBe(defaultColor);
        expect(colorFor(undefined)).toBe(defaultColor);
    });
    it("uses bucket fallback for less-common galaxy variants", () => {
        // GiG is an explicit entry; GxX would hit the regex bucket
        expect(colorFor("GxX")).toBe("#FF6699");
    });
    it("is case-insensitive on the secondary lookup", () => {
        // Simbad otype codes are usually case-meaningful, but the bucket
        // fallback treats Star/* /HV/PM with /i — sanity-check that path.
        expect(colorFor("STAR")).toBe("#88CCFF");
    });
});

describe("style.styleFor", () => {
    it("returns a SimbadStyle object with at least a color", () => {
        const s = styleFor("G");
        expect(s.color).toBe("#FF6699");
    });
});
