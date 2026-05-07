/**
 * Simbad object-type → display style.
 *
 * Simbad's `otype_txt` (and the more compact `otype`) is a small string code
 * describing the kind of object (e.g. `"G"` for galaxy, `"GlC"` for globular
 * cluster, `"PN"` for planetary nebula). The full taxonomy has ~250 codes;
 * the table below only handles the common ones we'd plausibly want to see
 * called out by colour. Anything we don't recognise falls back to
 * `defaultColor`.
 *
 * Keep this table small and editable. Adding a new mapping is a one-line
 * change.
 */

export interface SimbadStyle {
    color: string;
    /** Optional radius override for this category. */
    radius?: number;
}

export const defaultColor = "#00FF88";

/**
 * Normalised mapping of Simbad otype codes to display styles. Lookup is
 * case-insensitive and tries the literal otype first; if that misses, it
 * walks a few coarse buckets so e.g. `"GiG"` (galaxy in group) still gets
 * the galaxy colour.
 */
const otypeStyles: Record<string, SimbadStyle> = {
    // galaxies
    G: { color: "#FF6699" },
    GiG: { color: "#FF6699" },
    GiC: { color: "#FF6699" },
    GiP: { color: "#FF6699" },
    PaG: { color: "#FF6699" },
    SyG: { color: "#FF6699" },
    rG: { color: "#FF6699" },
    AGN: { color: "#FF66CC" },
    Sy1: { color: "#FF66CC" },
    Sy2: { color: "#FF66CC" },
    QSO: { color: "#FF66CC" },
    BLLac: { color: "#FF66CC" },
    // clusters
    GlC: { color: "#FFAA33" },
    OpC: { color: "#FFAA33" },
    Cl: { color: "#FFAA33" },
    "Cl*": { color: "#FFAA33" },
    Assoc: { color: "#FFAA33" },
    // stars (and their variants)
    "*": { color: "#88CCFF" },
    "**": { color: "#88CCFF" },
    "*iC": { color: "#88CCFF" },
    "*iN": { color: "#88CCFF" },
    "*iA": { color: "#88CCFF" },
    Star: { color: "#88CCFF" },
    PM: { color: "#88CCFF" },
    HV: { color: "#88CCFF" },
    V: { color: "#88CCFF" },
    Vstar: { color: "#88CCFF" },
    // HII regions
    HII: { color: "#AA66FF" },
    // planetary nebulae
    PN: { color: "#FFCC44" },
    PlN: { color: "#FFCC44" },
    // other nebulae and remnants
    Neb: { color: "#66DDAA" },
    RNe: { color: "#66DDAA" },
    SNR: { color: "#66DDAA" },
    SN: { color: "#66DDAA" },
    HH: { color: "#66DDAA" },
    DNe: { color: "#66DDAA" },
    GNe: { color: "#66DDAA" }
};

/**
 * Coarse bucket fallback by substring — the otype taxonomy uses prefixes
 * like `GiG`, `*iC`, etc. that we may not have listed explicitly.
 */
const fallbackBuckets: ReadonlyArray<{ test: RegExp; style: SimbadStyle }> = [
    { test: /^(G|G[A-Za-z])/, style: { color: "#FF6699" } },
    { test: /^(QSO|BLLac|AGN|Sy[12]?)/, style: { color: "#FF66CC" } },
    { test: /^(GlC|OpC|Cl|Assoc)/, style: { color: "#FFAA33" } },
    { test: /^(PN|PlN)/, style: { color: "#FFCC44" } },
    { test: /^(SNR|SN|HH|RNe|DNe|GNe|Neb|HII)/, style: { color: "#66DDAA" } },
    { test: /^(\*|Star|V[a-z]?|HV|PM)/i, style: { color: "#88CCFF" } }
];

/**
 * Look up a colour for a Simbad object type code. Empty / unknown codes
 * return `defaultColor` so the renderer always has something to draw with.
 */
export function colorFor(otype: string | undefined | null): string {
    return styleFor(otype).color;
}

export function styleFor(otype: string | undefined | null): SimbadStyle {
    if (!otype) {
        return { color: defaultColor };
    }
    const trimmed = otype.trim();
    if (!trimmed) {
        return { color: defaultColor };
    }
    // exact match (case-sensitive first — Simbad codes are case-meaningful,
    // e.g. `"*"` vs `"**"`)
    const exact = otypeStyles[trimmed];
    if (exact) {
        return exact;
    }
    // case-insensitive secondary lookup
    const lowerKey = Object.keys(otypeStyles).find(
        (k) => k.toLowerCase() === trimmed.toLowerCase()
    );
    if (lowerKey) {
        return otypeStyles[lowerKey];
    }
    for (const bucket of fallbackBuckets) {
        if (bucket.test.test(trimmed)) {
            return bucket.style;
        }
    }
    return { color: defaultColor };
}
