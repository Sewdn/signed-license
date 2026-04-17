import type { TokenSigV1 } from "./token-crypto.js";

/**
 * One supported {@link TokenSigV1} variant with a stable **`id`** for tools (CLI, docs generators)
 * and human-facing **`label`** / **`hint`** text.
 */
export type TokenSigPresetEntry = {
  readonly id: string;
  readonly label: string;
  readonly hint?: string;
  readonly sig: TokenSigV1;
};

/** RSA modulus sizes offered in {@link TOKEN_SIG_V1_PRESET_ENTRIES}. */
export const TOKEN_SIG_RSA_BITS = [2048, 3072, 4096] as const;

/** Digest names paired with RSA presets in {@link TOKEN_SIG_V1_PRESET_ENTRIES}. */
export const TOKEN_SIG_RSA_HASHES = ["sha256", "sha384", "sha512"] as const;

function rsaPresetEntries(): TokenSigPresetEntry[] {
  const out: TokenSigPresetEntry[] = [];
  for (const bits of TOKEN_SIG_RSA_BITS) {
    for (const hash of TOKEN_SIG_RSA_HASHES) {
      out.push({
        id: `rsa-${bits}-${hash}`,
        label: `RSA ${bits} bits, PKCS#1 v1.5 + ${hash.toUpperCase()}`,
        hint: `sig: { kty: "rsa", bits: ${bits}, hash: "${hash}" }`,
        sig: { kty: "rsa", bits, hash },
      });
    }
  }
  return out;
}

/**
 * Structured list of every {@link TokenSigV1} the SDK implements (aligned with **`token-crypto.ts`**).
 * Ed25519 is first and the default.
 *
 * Use this for CLI keygen, documentation tables, and validation of allowed **`sig`** values.
 */
export const TOKEN_SIG_V1_PRESET_ENTRIES: readonly TokenSigPresetEntry[] = [
  {
    id: "ed25519",
    label: "Ed25519 — default, compact EdDSA",
    hint: "Recommended for new tokens",
    sig: { kty: "ed25519" },
  },
  {
    id: "ed448",
    label: "Ed448 — EdDSA (longer keys/signatures)",
    sig: { kty: "ed448" },
  },
  {
    id: "ec-p256",
    label: "ECDSA P-256 (NIST, SHA-256)",
    sig: { kty: "ec", crv: "P-256" },
  },
  {
    id: "ec-p384",
    label: "ECDSA P-384 (NIST, SHA-384)",
    sig: { kty: "ec", crv: "P-384" },
  },
  {
    id: "ec-p521",
    label: "ECDSA P-521 (NIST, SHA-512)",
    sig: { kty: "ec", crv: "P-521" },
  },
  ...rsaPresetEntries(),
];

const byId = new Map(TOKEN_SIG_V1_PRESET_ENTRIES.map((e) => [e.id, e] as const));

/** Preset id for {@link DEFAULT_TOKEN_SIG_V1} / first entry in {@link TOKEN_SIG_V1_PRESET_ENTRIES}. */
export const DEFAULT_TOKEN_SIG_PRESET_ID = "ed25519";

/** Look up a preset by **`id`** (case-insensitive). */
export function findTokenSigPresetById(id: string): TokenSigPresetEntry | undefined {
  return byId.get(id.trim().toLowerCase());
}

/** Short title for UI (text before the first em dash in {@link TokenSigPresetEntry.label}). */
export function formatTokenSigPresetShortTitle(entry: TokenSigPresetEntry): string {
  return entry.label.split(" — ")[0] ?? entry.id;
}
