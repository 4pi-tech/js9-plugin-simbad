/**
 * Simbad TAP query layer.
 *
 * Issues an ADQL `CONTAINS(POINT, CIRCLE)` against `simbad.cds.unistra.fr`
 * and returns parsed `SimbadRow[]`. Owns:
 *
 * - The endpoint URL (overridable via opts).
 * - The 15s `AbortController` timeout.
 * - In-memory query cache keyed by rounded (ra, dec, radius).
 *
 * Errors never throw out of this module's public surface — `querySimbad`
 * always resolves; failures surface as `{ rows: [], error }`.
 */

export interface SimbadRow {
    main_id: string;
    ra: number;
    dec: number;
    otype: string;
    vmag: number; // NaN when Simbad returned NULL
}

export interface SimbadQueryOptions {
    endpoint?: string;
    proxyUrl?: string;
    /** Maximum rows from the server (ADQL `TOP N`). Default 300. */
    serverCap?: number;
    /** Hard timeout in ms. Default 15000. */
    timeoutMs?: number;
    /** When true, bypass the in-memory cache. */
    force?: boolean;
    /** Optional external AbortSignal — cancelling it cancels the fetch. */
    signal?: AbortSignal;
}

export interface SimbadQueryResult {
    rows: SimbadRow[];
    /** Cached → false on a cache hit. */
    fromCache: boolean;
    error?: string;
}

const DEFAULT_ENDPOINT = "https://simbad.cds.unistra.fr/simbad/sim-tap/sync";
const DEFAULT_SERVER_CAP = 300;
const DEFAULT_TIMEOUT_MS = 15_000;

const cache = new Map<string, SimbadRow[]>();

export function clearSimbadCache(): void {
    cache.clear();
}

function cacheKey(ra: number, dec: number, radius: number): string {
    return `${ra.toFixed(3)},${dec.toFixed(3)},${radius.toFixed(3)}`;
}

function buildAdql(ra: number, dec: number, radius: number, top: number): string {
    return [
        `SELECT TOP ${top}`,
        "  basic.main_id, basic.ra, basic.dec, basic.otype_txt,",
        "  allfluxes.V AS vmag",
        "FROM basic",
        "LEFT JOIN allfluxes ON basic.oid = allfluxes.oidref",
        "WHERE 1 = CONTAINS(POINT('ICRS', basic.ra, basic.dec),",
        `                   CIRCLE('ICRS', ${ra}, ${dec}, ${radius}))`,
        "  AND basic.otype_txt IS NOT NULL",
        "ORDER BY allfluxes.V ASC NULLS LAST"
    ].join("\n");
}

export async function querySimbad(
    ra: number,
    dec: number,
    radius: number,
    opts: SimbadQueryOptions = {}
): Promise<SimbadQueryResult> {
    const key = cacheKey(ra, dec, radius);
    if (!opts.force) {
        const hit = cache.get(key);
        if (hit) {
            return { rows: hit, fromCache: true };
        }
    }

    const endpoint = opts.proxyUrl || opts.endpoint || DEFAULT_ENDPOINT;
    const top = opts.serverCap ?? DEFAULT_SERVER_CAP;
    const adql = buildAdql(ra, dec, radius, top);

    const ctrl = new AbortController();
    const timeoutId = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? DEFAULT_TIMEOUT_MS);
    if (opts.signal) {
        const onAbort = (): void => ctrl.abort();
        if (opts.signal.aborted) {
            ctrl.abort();
        } else {
            opts.signal.addEventListener("abort", onAbort, { once: true });
        }
    }

    try {
        const body = new URLSearchParams({
            REQUEST: "doQuery",
            LANG: "ADQL",
            FORMAT: "tsv",
            QUERY: adql
        });
        const response = await fetch(endpoint, {
            method: "POST",
            body,
            signal: ctrl.signal,
            headers: {
                Accept: "text/tab-separated-values, text/plain, */*"
            }
        });
        if (!response.ok) {
            return { rows: [], fromCache: false, error: `HTTP ${response.status}` };
        }
        const tsv = await response.text();
        const rows = parseSimbadTsv(tsv);
        cache.set(key, rows);
        return { rows, fromCache: false };
    } catch (err) {
        const aborted =
            (err instanceof DOMException && err.name === "AbortError") ||
            (err instanceof Error && err.name === "AbortError");
        return {
            rows: [],
            fromCache: false,
            error: aborted ? "aborted" : err instanceof Error ? err.message : String(err)
        };
    } finally {
        clearTimeout(timeoutId);
    }
}

/**
 * Parse a TAP TSV response into typed rows. The first non-empty data line is
 * the header; the line after that is a divider of dashes which Simbad emits
 * to make the table human-readable. Rows after the divider are data.
 *
 * Empty fields and the literal Simbad NULL marker are coerced to NaN for
 * numeric columns so consumers can detect missing magnitudes cleanly.
 */
export function parseSimbadTsv(tsv: string): SimbadRow[] {
    if (!tsv) {
        return [];
    }
    // Some TAP errors come back as a VOTABLE wrapped in <html>; only treat
    // genuine TSV (with a header row that contains "ra" and "dec") as data.
    const rawLines = tsv.split(/\r?\n/);
    const lines: string[] = [];
    for (const line of rawLines) {
        if (line.length === 0) continue;
        if (line.startsWith("#")) continue;
        lines.push(line);
    }
    if (lines.length < 2) {
        return [];
    }
    const header = lines[0].split("\t").map((h) => h.trim().toLowerCase());
    // Drop the dashes divider Simbad puts under the header.
    const dataStart = lines[1] && /^-+(\t-+)*$/.test(lines[1].trim()) ? 2 : 1;
    const idx = {
        main_id: header.indexOf("main_id"),
        ra: header.indexOf("ra"),
        dec: header.indexOf("dec"),
        otype: header.findIndex((h) => h === "otype_txt" || h === "otype"),
        vmag: header.findIndex((h) => h === "vmag" || h === "v")
    };
    if (idx.main_id < 0 || idx.ra < 0 || idx.dec < 0) {
        return [];
    }
    const out: SimbadRow[] = [];
    for (let i = dataStart; i < lines.length; i += 1) {
        const cells = lines[i].split("\t");
        const ra = numericCell(cells[idx.ra]);
        const dec = numericCell(cells[idx.dec]);
        if (Number.isNaN(ra) || Number.isNaN(dec)) {
            continue;
        }
        out.push({
            main_id: (cells[idx.main_id] ?? "").trim(),
            ra,
            dec,
            otype: idx.otype >= 0 ? (cells[idx.otype] ?? "").trim() : "",
            vmag: idx.vmag >= 0 ? numericCell(cells[idx.vmag]) : Number.NaN
        });
    }
    return out;
}

function numericCell(v: string | undefined): number {
    if (v == null) return Number.NaN;
    const t = v.trim();
    if (!t || t === "NULL" || t === "null" || t === "NaN") {
        return Number.NaN;
    }
    const n = Number(t);
    return Number.isFinite(n) ? n : Number.NaN;
}
