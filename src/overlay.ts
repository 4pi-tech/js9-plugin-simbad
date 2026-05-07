/**
 * Build a JS9 shape array from a list of `SimbadRow`s. Each row produces
 * two shapes: a small circle marker and an offset text label, both coloured
 * by `style.colorFor(row.otype)` and stamped with the row data so a
 * consumer with click bindings can read the original Simbad payload back.
 */

import { colorFor, styleFor } from "./style";
import type { SimbadRow } from "./simbad-tap";

export interface OverlayOptions {
    /** Maximum rows to render. Defaults to 200. */
    maxStars?: number;
    /** Pixel radius of the circle marker. Defaults to 6. */
    markerRadius?: number;
    /** Stroke width on the circle. Defaults to 1. */
    strokeWidth?: number;
    /** Label font size in px. Defaults to 11. */
    fontSize?: number;
    /** Label font family. Defaults to a sans-serif stack. */
    fontFamily?: string;
}

const DEFAULT_OPTS: Required<OverlayOptions> = {
    maxStars: 200,
    markerRadius: 6,
    strokeWidth: 1,
    fontSize: 11,
    fontFamily: "sans-serif"
};

export interface BuildShapesResult {
    shapes: JS9ShapeSpec[];
    rendered: number;
    skipped: number;
}

/**
 * Convert SimbadRow[] → JS9 shape specs. Pure function: takes an explicit
 * `wcsToPix` closure so the consumer can mock it in tests without going
 * through the global `JS9.WCSToPix`.
 */
export function buildShapes(
    rows: SimbadRow[],
    wcsToPix: (ra: number, dec: number) => { x: number; y: number } | null,
    options: OverlayOptions = {}
): BuildShapesResult {
    const opts = { ...DEFAULT_OPTS, ...options };
    const shapes: JS9ShapeSpec[] = [];
    let rendered = 0;
    let skipped = 0;
    const cap = Math.min(rows.length, opts.maxStars);

    for (let i = 0; i < cap; i += 1) {
        const row = rows[i];
        const pix = wcsToPix(row.ra, row.dec);
        if (!pix || !Number.isFinite(pix.x) || !Number.isFinite(pix.y)) {
            skipped += 1;
            continue;
        }
        const style = styleFor(row.otype);
        const color = style.color || colorFor(row.otype);
        const radius = style.radius ?? opts.markerRadius;
        const data: Record<string, unknown> = {
            simbad: true,
            main_id: row.main_id,
            otype: row.otype,
            ra: row.ra,
            dec: row.dec,
            vmag: row.vmag
        };
        shapes.push({
            shape: "circle",
            x: pix.x,
            y: pix.y,
            radius,
            color,
            strokeWidth: opts.strokeWidth,
            data
        });
        shapes.push({
            shape: "text",
            x: pix.x + radius + 4,
            y: pix.y,
            color,
            text: row.main_id,
            fontSize: opts.fontSize,
            fontFamily: opts.fontFamily,
            data
        });
        rendered += 1;
    }

    return { shapes, rendered, skipped: skipped + Math.max(0, rows.length - cap) };
}

/**
 * Convenience wrapper that uses the global `JS9.WCSToPix` against a given
 * display id. Returns the same `BuildShapesResult` shape.
 */
export function buildShapesForImage(
    rows: SimbadRow[],
    im: JS9Image,
    options: OverlayOptions = {}
): BuildShapesResult {
    const displayId = im.display && im.display.id;
    return buildShapes(
        rows,
        (ra: number, dec: number) => {
            const pix = JS9.WCSToPix(ra, dec, { display: displayId });
            return pix ? { x: pix.x, y: pix.y } : null;
        },
        options
    );
}
