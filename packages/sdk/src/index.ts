export type { TokenPayloadParser, TokenPayloadV1, TokenSigV1 } from "./payload.js";
export { isAuthStylePayload, isExpired, parseTokenPayloadJson } from "./payload.js";

export type { VerifySignedTokenResult, VerifiedSignedToken } from "./verify.js";
export {
  readTokenPayload,
  readTokenPayloadAs,
  verifySignedToken,
  verifySignedTokenAs,
  verifySignedTokenWithRawPayload,
  verifySignedTokenWithRawPayloadAs,
} from "./verify.js";
export type { PemKeyPair } from "./admin.js";
export {
  canonicalPayloadJson,
  DEFAULT_TOKEN_SIG_V1,
  encodeSignedToken,
  generateKeyPairPem,
} from "./admin.js";

export type { TokenSigPresetEntry } from "./token-sig-presets.js";
export {
  DEFAULT_TOKEN_SIG_PRESET_ID,
  findTokenSigPresetById,
  formatTokenSigPresetShortTitle,
  TOKEN_SIG_RSA_BITS,
  TOKEN_SIG_RSA_HASHES,
  TOKEN_SIG_V1_PRESET_ENTRIES,
} from "./token-sig-presets.js";

export type {
  SignedLicenseNarrowResult,
  SignedLicenseService,
  SignedLicenseServiceConfig,
} from "./service.js";
export { createSignedLicenseService } from "./service.js";

export {
  resolveSignedLicensePrivateKeyPemFromEnv,
  resolveSignedLicensePublicKeyPemFromEnv,
} from "./env.js";

import { resolveSignedLicensePublicKeyPemFromEnv } from "./env.js";
import type { TokenPayloadParser, TokenPayloadV1 } from "./payload.js";
import { verifySignedToken, verifySignedTokenAs } from "./verify.js";
import type { VerifySignedTokenResult } from "./verify.js";

const ERR_PUBLIC_KEY_ENV =
  "Public key is not configured: set SIGNED_LICENSE_PUBLIC_KEY_PEM to your Ed25519 public PEM (PEM may use \\n for newlines in a single-line env value).";

/**
 * Verify a token using the public key from **`SIGNED_LICENSE_PUBLIC_KEY_PEM`**.
 * Returns `{ ok: false, error: ... }` when the env var is unset or empty.
 */
export function verifyWithPublicKeyFromEnv(token: string): VerifySignedTokenResult<TokenPayloadV1> {
  let pem: string;
  try {
    pem = resolveSignedLicensePublicKeyPemFromEnv();
  } catch {
    return { ok: false, error: ERR_PUBLIC_KEY_ENV };
  }
  return verifySignedToken(token, pem);
}

/**
 * Like {@link verifyWithPublicKeyFromEnv}, then parse to a project-specific **`TPayload`**.
 */
export function verifyWithPublicKeyFromEnvAs<TPayload>(
  token: string,
  parsePayload: TokenPayloadParser<TPayload>,
): VerifySignedTokenResult<TPayload> {
  let pem: string;
  try {
    pem = resolveSignedLicensePublicKeyPemFromEnv();
  } catch {
    return { ok: false, error: ERR_PUBLIC_KEY_ENV };
  }
  return verifySignedTokenAs(token, pem, parsePayload);
}
