import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseSimbadTsv } from "../src/simbad-tap";

const fixture = readFileSync(
    resolve(__dirname, "fixtures/simbad-m31.tsv"),
    "utf8"
);

describe("parseSimbadTsv", () => {
    it("parses a real-shape Simbad TSV response", () => {
        const rows = parseSimbadTsv(fixture);
        expect(rows.length).toBeGreaterThan(5);
        const m31 = rows.find((r) => r.main_id.includes("M  31"));
        expect(m31).toBeDefined();
        expect(m31!.ra).toBeCloseTo(10.6847, 3);
        expect(m31!.dec).toBeCloseTo(41.2691, 3);
        expect(m31!.otype).toBe("G");
        expect(m31!.vmag).toBeCloseTo(3.44, 2);
    });

    it("preserves Simbad's double-space main_id formatting", () => {
        const rows = parseSimbadTsv(fixture);
        // Simbad emits things like "M  31" / "NGC  205" with internal
        // double spaces — the renderer relies on the verbatim string.
        const doubleSpaced = rows.filter((r) => /\s{2,}/.test(r.main_id));
        expect(doubleSpaced.length).toBeGreaterThan(0);
    });

    it("coerces NULL vmag to NaN", () => {
        const rows = parseSimbadTsv(fixture);
        const nulls = rows.filter((r) => Number.isNaN(r.vmag));
        expect(nulls.length).toBeGreaterThan(0);
        // and the otype passthrough still works for those
        const xray = rows.find((r) => r.main_id.startsWith("[BFM98]"));
        expect(xray).toBeDefined();
        expect(xray!.otype).toBe("X");
        expect(Number.isNaN(xray!.vmag)).toBe(true);
    });

    it("returns [] on empty input", () => {
        expect(parseSimbadTsv("")).toEqual([]);
        expect(parseSimbadTsv("\n\n\n")).toEqual([]);
    });

    it("returns [] when header lacks ra/dec columns", () => {
        const broken = "name\tnotes\n----\t-----\nfoo\tbar\n";
        expect(parseSimbadTsv(broken)).toEqual([]);
    });

    it("skips data rows with non-numeric coordinates", () => {
        const lines = fixture.split(/\r?\n/);
        // Replace the M 33 RA with a bad value.
        const broken = lines
            .map((line) => (line.startsWith("M  33") ? line.replace(/^M\s+33\t[\d.]+/, "M  33\tNaN") : line))
            .join("\n");
        const rows = parseSimbadTsv(broken);
        expect(rows.find((r) => r.main_id === "M  33")).toBeUndefined();
    });
});
