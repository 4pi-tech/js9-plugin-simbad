import { describe, expect, it } from "vitest";
import { buildShapes } from "../src/overlay";
import type { SimbadRow } from "../src/simbad-tap";

const rows: SimbadRow[] = [
    { main_id: "M  31", ra: 10.6847, dec: 41.2691, otype: "G", vmag: 3.44 },
    { main_id: "NGC  205", ra: 10.0925, dec: 41.6853, otype: "G", vmag: 8.92 },
    { main_id: "[K84] 12", ra: 10.7012, dec: 41.268, otype: "*iC", vmag: Number.NaN }
];

const wcsToPixIdentity = (ra: number, dec: number): { x: number; y: number } => ({
    x: ra * 10,
    y: dec * 10
});

describe("buildShapes", () => {
    it("emits a circle and a text shape per row by default", () => {
        const { shapes, rendered, skipped } = buildShapes(rows, wcsToPixIdentity);
        expect(rendered).toBe(rows.length);
        expect(skipped).toBe(0);
        expect(shapes.length).toBe(rows.length * 2);

        // First row → first two shapes
        expect(shapes[0].shape).toBe("circle");
        expect(shapes[0].x).toBeCloseTo(rows[0].ra * 10);
        expect(shapes[1].shape).toBe("text");
        expect(shapes[1].text).toBe("M  31");
        // Text label x is offset to the right of the circle by radius + 4
        expect(shapes[1].x).toBeGreaterThan(shapes[0].x);
    });

    it("colours circles and labels by Simbad otype", () => {
        const { shapes } = buildShapes(rows, wcsToPixIdentity);
        // M 31 (galaxy) → galaxy colour
        expect(shapes[0].color).toBe("#FF6699");
        expect(shapes[1].color).toBe("#FF6699");
        // [K84] 12 (*iC star variant) → star colour
        expect(shapes[4].color).toBe("#88CCFF");
        expect(shapes[5].color).toBe("#88CCFF");
    });

    it("attaches the original Simbad row to shape.data", () => {
        const { shapes } = buildShapes(rows, wcsToPixIdentity);
        const data = shapes[0].data as Record<string, unknown>;
        expect(data).toBeDefined();
        expect(data.main_id).toBe("M  31");
        expect(data.otype).toBe("G");
        expect(data.simbad).toBe(true);
    });

    it("skips rows whose WCS converter returns null", () => {
        const partial = (ra: number, _dec: number): { x: number; y: number } | null => {
            // Drop M 31 only.
            return ra === rows[0].ra ? null : { x: ra * 10, y: _dec * 10 };
        };
        const { rendered, skipped, shapes } = buildShapes(rows, partial);
        expect(rendered).toBe(2);
        expect(skipped).toBe(1);
        expect(shapes.length).toBe(4);
        // Make sure no surviving shape carries the M 31 label.
        expect(shapes.find((s) => s.text === "M  31")).toBeUndefined();
    });

    it("respects maxStars cap", () => {
        const many: SimbadRow[] = Array.from({ length: 250 }, (_, i) => ({
            main_id: `obj${i}`,
            ra: i,
            dec: i / 10,
            otype: "G",
            vmag: 10
        }));
        const { rendered, shapes } = buildShapes(many, wcsToPixIdentity, { maxStars: 50 });
        expect(rendered).toBe(50);
        expect(shapes.length).toBe(100);
    });

    it("falls through to default colour for unknown otype", () => {
        const odd: SimbadRow[] = [
            { main_id: "weird", ra: 1, dec: 1, otype: "ZZZ_unknown", vmag: Number.NaN }
        ];
        const { shapes } = buildShapes(odd, wcsToPixIdentity);
        // default colour from style.ts
        expect(shapes[0].color).toBe("#00FF88");
    });
});
