/**
 * Parse mint expiry: empty (none), Unix timestamp, seconds-from-now (small integer),
 * ISO-like dates, or human durations (30m, 2h, 7d, 2 weeks, 3 months, 1y, …).
 */

export type ParseExpiryResult =
  | { readonly ok: true; readonly exp: number | undefined }
  | { readonly ok: false; readonly message: string };

const UNIX_THRESHOLD = 1_000_000_000; // treat integers below as seconds-from-now

/** Seconds per calendar month / year (approximation for CLI UX). */
const SEC_MONTH = 30 * 24 * 60 * 60;
const SEC_YEAR = 365 * 24 * 60 * 60;

function resolveUnitSeconds(unitRaw: string): number | undefined {
  const u = unitRaw.trim().toLowerCase();
  const map: Readonly<Record<string, number>> = {
    m: 60,
    min: 60,
    mins: 60,
    minute: 60,
    minutes: 60,
    h: 3600,
    hr: 3600,
    hrs: 3600,
    hour: 3600,
    hours: 3600,
    d: 86400,
    day: 86400,
    days: 86400,
    w: 604800,
    wk: 604800,
    week: 604800,
    weeks: 604800,
    mo: SEC_MONTH,
    mon: SEC_MONTH,
    mos: SEC_MONTH,
    month: SEC_MONTH,
    months: SEC_MONTH,
    y: SEC_YEAR,
    yr: SEC_YEAR,
    yrs: SEC_YEAR,
    year: SEC_YEAR,
    years: SEC_YEAR,
  };
  return map[u];
}

/**
 * Parse a single duration amount + unit (e.g. `2 weeks`, `30d`, `1.5h`).
 * Returns seconds to add from now, or null if not matched.
 */
function tryParseDurationSegment(segment: string): number | null {
  const t = segment.trim().toLowerCase().replace(/\s+/g, " ");
  if (!t) return null;

  const compact = t.match(/^(\d+(?:\.\d+)?)\s*([a-z]+)$/i);
  if (compact) {
    const n = Number.parseFloat(compact[1]);
    if (!Number.isFinite(n) || n < 0) return null;
    const secPer = resolveUnitSeconds(compact[2]);
    if (secPer === undefined) return null;
    return Math.round(n * secPer);
  }

  const spaced = t.match(/^(\d+(?:\.\d+)?)\s+(.+)$/);
  if (spaced) {
    const n = Number.parseFloat(spaced[1]);
    if (!Number.isFinite(n) || n < 0) return null;
    const secPer = resolveUnitSeconds(spaced[2]);
    if (secPer === undefined) return null;
    return Math.round(n * secPer);
  }

  return null;
}

function tryParseDurationCombined(raw: string): number | null {
  const t = raw.trim();
  if (!t) return null;
  const seg = tryParseDurationSegment(t);
  if (seg !== null) return seg;
  return null;
}

/**
 * Parse optional expiry for `signed-license mint`.
 *
 * - Empty → no **`exp`** field.
 * - Integer string **`>= 1_000_000_000`** → Unix time (seconds).
 * - Integer string **`< 1_000_000_000`** → seconds from now.
 * - Strings parsed by **`Date.parse`** (e.g. ISO dates) → absolute **`exp`** in seconds.
 * - Durations: **`30m`**, **`2h`**, **`7d`**, **`1w`**, **`2 weeks`**, **`3 months`**, **`1 year`**, etc.
 */
export function parseExpiryInput(raw: string): ParseExpiryResult {
  const t = raw.trim();
  if (t === "") return { ok: true, exp: undefined };

  const nowSec = Math.floor(Date.now() / 1000);

  if (/^-?\d+$/.test(t)) {
    const n = Number.parseInt(t, 10);
    if (!Number.isFinite(n)) {
      return { ok: false, message: `Invalid expiry number: ${raw}` };
    }
    if (n >= UNIX_THRESHOLD) {
      return { ok: true, exp: n };
    }
    return { ok: true, exp: nowSec + n };
  }

  const isoMs = Date.parse(t);
  if (!Number.isNaN(isoMs)) {
    const exp = Math.floor(isoMs / 1000);
    if (exp <= nowSec) {
      return {
        ok: false,
        message: `Expiry must be in the future (parsed: ${new Date(isoMs).toISOString()}).`,
      };
    }
    return { ok: true, exp };
  }

  const dur = tryParseDurationCombined(t);
  if (dur !== null) {
    return { ok: true, exp: nowSec + dur };
  }

  return {
    ok: false,
    message:
      `Could not parse expiry: ${JSON.stringify(raw)}. ` +
      `Use Unix seconds (≥${UNIX_THRESHOLD}), seconds from now (smaller integer), ` +
      `an ISO date, or a duration like 30m, 2h, 7d, 2w, 3 months, 1y.`,
  };
}
