/**
 * Signed JSON payload (v1). Serialized with `JSON.stringify` (must match signing and verification).
 *
 * **Recommended for every minted token:** `iat`, and usually `exp` plus a **`ver`** version label.
 * **Subject:** **`sub`** (e.g. normalized email). **Capabilities:** **`scopes`** (strings, e.g. roles or flags).
 *
 * **`sig`** — optional {@link TokenSigV1} embedded in the JSON so verifiers know the algorithm; omitted
 * in legacy tokens (treated as Ed25519).
 */
import { parseTokenSigV1FromRecord, type TokenSigV1 } from "./token-crypto.js";

export type { TokenSigV1 };

export type TokenPayloadV1 = {
  readonly v: 1;
  /** Version label (semver, product version, or internal schema tag). */
  readonly ver?: string;
  readonly label?: string;
  /** Subject identifier (e.g. normalized email). */
  readonly sub?: string;
  /** Capability strings (roles, permissions, feature flags). */
  readonly scopes?: readonly string[];
  /** Expiry as Unix timestamp in seconds. */
  readonly exp?: number;
  /** Issued-at as Unix timestamp in seconds. */
  readonly iat?: number;
  /** Cryptographic preset (default Ed25519 when omitted on the wire). */
  readonly sig?: TokenSigV1;
};

/**
 * After cryptographic verification, maps the **exact signed UTF-8 JSON string** to your app payload.
 * Return **`undefined`** to treat the token as invalid (same as failed verification).
 *
 * Typically compose **`parseTokenPayloadJson`** with Zod, Effect Schema, or a hand-written guard.
 */
export type TokenPayloadParser<TPayload> = (payloadJson: string) => TPayload | undefined;

function parseStringArray(value: unknown): readonly string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out = value
    .filter((entry): entry is string => typeof entry === "string")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
  return out.length > 0 ? out : undefined;
}

export function parseTokenPayloadJson(json: string): TokenPayloadV1 | undefined {
  try {
    const v = JSON.parse(json) as unknown;
    if (!v || typeof v !== "object") return undefined;
    const o = v as Record<string, unknown>;
    if (o.v !== 1) return undefined;

    const sig = parseTokenSigV1FromRecord(o);
    if (o.sig !== undefined && sig === undefined) return undefined;

    const ver = typeof o.ver === "string" && o.ver.trim().length > 0 ? o.ver.trim() : undefined;
    const label =
      typeof o.label === "string" && o.label.trim().length > 0 ? o.label.trim() : undefined;
    const rawSub = typeof o.sub === "string" ? o.sub.trim() : "";
    const sub = rawSub.length > 0 ? rawSub.toLowerCase() : undefined;
    const scopes = parseStringArray(o.scopes);
    const exp = typeof o.exp === "number" && Number.isFinite(o.exp) ? o.exp : undefined;
    const iat = typeof o.iat === "number" && Number.isFinite(o.iat) ? o.iat : undefined;

    return {
      v: 1,
      ...(ver !== undefined ? { ver } : {}),
      ...(label !== undefined ? { label } : {}),
      ...(sub !== undefined ? { sub } : {}),
      ...(scopes !== undefined ? { scopes } : {}),
      ...(exp !== undefined ? { exp } : {}),
      ...(iat !== undefined ? { iat } : {}),
      ...(sig !== undefined ? { sig } : {}),
    };
  } catch {
    return undefined;
  }
}

export function isExpired(
  payload: TokenPayloadV1,
  nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
  if (payload.exp === undefined) return false;
  return nowSeconds > payload.exp;
}

export function isAuthStylePayload(payload: TokenPayloadV1): boolean {
  return typeof payload.sub === "string" && payload.sub.trim().length > 0;
}
