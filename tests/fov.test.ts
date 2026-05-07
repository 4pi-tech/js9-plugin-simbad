import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { imageFov } from "../src/fov";

interface MockableJS9 {
    PixToWCS: (
        x: number,
        y: number,
        opts?: { display?: string }
    ) => { ra: number; dec: number; sys: string; str: string } | undefined;
    WCSToPix: (
        ra: number,
        dec: number,
        opts?: { display?: string }
    ) => { x: number; y: number; str: string } | null;
    [key: string]: unknown;
}

declare global {
    // eslint-disable-next-line no-var
    var JS9: MockableJS9 | undefined;
}

beforeEach(() => {
    (globalThis as { JS9?: MockableJS9 }).JS9 = {
        PixToWCS: () => ({ ra: 0, dec: 0, sys: "ICRS", str: "0 0 ICRS" }),
        WCSToPix: () => ({ x: 0, y: 0, str: "0 0" })
    };
});

afterEach(() => {
    (globalThis as { JS9?: MockableJS9 }).JS9 = undefined;
});

function makeImage(opts: {
    width?: number;
    height?: number;
    valid?: boolean;
    centre?: { ra: number; dec: number };
    corner?: { ra: number; dec: number };
}): JS9Image {
    const valid = opts.valid !== false;
    const centre = opts.centre ?? { ra: 10.6847, dec: 41.2691 };
    const corner = opts.corner ?? { ra: 10.5847, dec: 41.1691 };
    (globalThis as { JS9?: MockableJS9 }).JS9!.PixToWCS = (x: number, _y: number) => {
        // The plugin calls PixToWCS(w/2, h/2) for centre and PixToWCS(1, 1) for corner.
        if (x === 1) {
            return { ra: corner.ra, dec: corner.dec, sys: "ICRS", str: "" };
        }
        return { ra: centre.ra, dec: centre.dec, sys: "ICRS", str: "" };
    };
    return {
        validWCS: () => valid,
        raw: { width: opts.width ?? 1024, height: opts.height ?? 1024, wcs: {} },
        display: { id: "js9-display" },
        addShapes: () => null,
        removeShapes: () => undefined
    } as unknown as JS9Image;
}

describe("imageFov", () => {
    it("returns null when the image has no WCS", () => {
        const im = makeImage({ valid: false });
        expect(imageFov(im)).toBeNull();
    });

    it("returns the image centre and a positive radius when WCS is valid", () => {
        const im = makeImage({});
        const fov = imageFov(im);
        expect(fov).not.toBeNull();
        expect(fov!.ra).toBeCloseTo(10.6847, 3);
        expect(fov!.dec).toBeCloseTo(41.2691, 3);
        expect(fov!.radius).toBeGreaterThan(0);
        expect(fov!.radius).toBeLessThan(1); // small frame
    });

    it("normalises RA into [0, 360)", () => {
        const im = makeImage({
            centre: { ra: -5, dec: 0 },
            corner: { ra: -5.1, dec: 0.1 }
        });
        const fov = imageFov(im);
        expect(fov).not.toBeNull();
        expect(fov!.ra).toBeGreaterThanOrEqual(0);
        expect(fov!.ra).toBeLessThan(360);
    });

    it("clamps DEC to [-90, 90]", () => {
        const im = makeImage({
            centre: { ra: 0, dec: 95 },
            corner: { ra: 0.1, dec: 94 }
        });
        const fov = imageFov(im);
        expect(fov).not.toBeNull();
        expect(fov!.dec).toBeLessThanOrEqual(90);
    });

    it("returns null when zero-sized image", () => {
        const im = makeImage({ width: 0, height: 0 });
        expect(imageFov(im)).toBeNull();
    });
});
