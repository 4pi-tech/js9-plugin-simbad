/**
 * Field-of-view computation: from the active JS9 image, derive the (RA, DEC,
 * radius) of a circumscribed cone in degrees, suitable to feed an ADQL
 * `CONTAINS(POINT, CIRCLE)` query.
 *
 * The computation walks the image in pixel space (centre and one corner),
 * uses `JS9.PixToWCS` for both, then converts the corner-to-centre vector
 * into degrees with a `cos(dec)` correction on RA.
 *
 * The radius returned is the half-diagonal of the bounding box. This means
 * we slightly over-query (corners outside the rendered FOV are still inside
 * the cone), which is preferable to under-querying and missing real objects
 * along the edges.
 */

export interface ImageFov {
    ra: number;
    dec: number;
    /** degrees */
    radius: number;
}

export function imageFov(im: JS9Image): ImageFov | null {
    if (!im || !im.validWCS()) {
        return null;
    }
    const w = im.raw.width;
    const h = im.raw.height;
    if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
        return null;
    }
    const displayId = im.display && im.display.id;
    const centre = JS9.PixToWCS(w / 2, h / 2, { display: displayId });
    const corner = JS9.PixToWCS(1, 1, { display: displayId });
    if (!centre || !corner) {
        return null;
    }
    const dDec = corner.dec - centre.dec;
    const cosDec = Math.cos((centre.dec * Math.PI) / 180);
    // Be defensive at the poles — `cos(dec)` collapses to ~0 and the
    // longitudinal correction explodes. Clamp to a small minimum.
    const cosDecSafe = Math.max(Math.abs(cosDec), 1e-6);
    const dRa = (corner.ra - centre.ra) * cosDecSafe;
    // dRa can wrap if centre and corner straddle 0/360°: collapse to the
    // nearest representative magnitude.
    const dRaWrapped = Math.abs(dRa) > 180 ? Math.abs(dRa) - 360 : dRa;
    const radius = Math.hypot(dRaWrapped, dDec);
    if (!Number.isFinite(radius) || radius <= 0) {
        return null;
    }
    return {
        ra: normaliseRa(centre.ra),
        dec: clampDec(centre.dec),
        radius
    };
}

function normaliseRa(ra: number): number {
    let r = ra % 360;
    if (r < 0) {
        r += 360;
    }
    return r;
}

function clampDec(dec: number): number {
    if (dec > 90) {
        return 90;
    }
    if (dec < -90) {
        return -90;
    }
    return dec;
}
