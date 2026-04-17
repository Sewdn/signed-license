import { generateKeyPairPem, signTokenPayload, type PemKeyPair } from "./admin.js";
import {
  resolveSignedLicensePrivateKeyPemFromEnv,
  resolveSignedLicensePublicKeyPemFromEnv,
} from "./env.js";
import type { TokenPayloadV1 } from "./payload.js";
import type { VerifiedSignedToken } from "./verify.js";
import {
  verifySignedToken,
  verifySignedTokenWithRawPayload,
  type VerifySignedTokenResult,
} from "./verify.js";

/** Return shape of {@link SignedLicenseService.verifyAndNarrow}. */
export type SignedLicenseNarrowResult<TPayload> =
  | { readonly ok: true; readonly value: TPayload }
  | { readonly ok: false; readonly error: string };

const ERR_NO_PUBLIC_PEM =
  "Public key is not configured: set SIGNED_LICENSE_PUBLIC_KEY_PEM (or pass publicKeyPem when calling verify).";

const ERR_NO_PRIVATE_PEM =
  "Private key is not configured: set SIGNED_LICENSE_PRIVATE_KEY (or pass privateKeyPem when creating the service).";

export type SignedLicenseServiceConfig = {
  /** Override env-based public key for verify operations. */
  publicKeyPem?: string;
  /** Override env-based private key for mint operations. */
  privateKeyPem?: string;
};

/**
 * Verify/mint API with a single **payload type** for the service (`TPayload` must stay JSON-compatible
 * with what you mint and verify). Defaults to {@link TokenPayloadV1}.
 */
export type SignedLicenseService<TPayload extends TokenPayloadV1 = TokenPayloadV1> = {
  /** Verify using explicit PEM, or `config.publicKeyPem`, or `SIGNED_LICENSE_PUBLIC_KEY_PEM`. */
  verifyToken(token: string, publicKeyPem?: string): VerifySignedTokenResult<TPayload>;
  /** Same as {@link verifyToken} but includes the signed UTF-8 JSON string for domain-specific parsing. */
  verifyTokenWithRawPayload(token: string, publicKeyPem?: string): VerifiedSignedToken<TPayload>;
  /**
   * Verify, then map `payloadJson` through your parser (e.g. Zod or app-specific `parseXxxJson`).
   * Returns `{ ok: false }` if verification fails or `narrow` returns `undefined`.
   */
  verifyAndNarrow(
    token: string,
    narrow: (payloadJson: string) => TPayload | undefined,
    publicKeyPem?: string,
  ): SignedLicenseNarrowResult<TPayload>;
  /** Sign a payload (uses `privateKeyPem` from config or private-key env vars). */
  mintToken(payload: TPayload): string;
  generateKeyPair(): PemKeyPair;
};

function resolvePublicPem(
  config: SignedLicenseServiceConfig,
  override?: string,
): string | undefined {
  const explicit = override?.trim() || config.publicKeyPem?.trim();
  if (explicit) return explicit;
  try {
    return resolveSignedLicensePublicKeyPemFromEnv();
  } catch {
    return undefined;
  }
}

function resolvePrivatePem(config: SignedLicenseServiceConfig): string {
  const explicit = config.privateKeyPem?.trim();
  if (explicit) return explicit;
  try {
    return resolveSignedLicensePrivateKeyPemFromEnv();
  } catch {
    return "";
  }
}

/**
 * Single entry point for **verify**, **mint**, and **keygen** with env-based keys.
 * Policy (e.g. requiring `sub`, tenant fields) belongs in **`verifyAndNarrow`** or **`verifySignedTokenAs`**, not here.
 */
export function createSignedLicenseService<TPayload extends TokenPayloadV1 = TokenPayloadV1>(
  config: SignedLicenseServiceConfig = {},
): SignedLicenseService<TPayload> {
  const verifyToken = (token: string, publicKeyPem?: string): VerifySignedTokenResult<TPayload> => {
    const pem = resolvePublicPem(config, publicKeyPem);
    if (!pem) return { ok: false, error: ERR_NO_PUBLIC_PEM };
    return verifySignedToken(token, pem) as VerifySignedTokenResult<TPayload>;
  };

  const verifyTokenWithRawPayload = (
    token: string,
    publicKeyPem?: string,
  ): VerifiedSignedToken<TPayload> => {
    const pem = resolvePublicPem(config, publicKeyPem);
    if (!pem) return { ok: false, error: ERR_NO_PUBLIC_PEM };
    return verifySignedTokenWithRawPayload(token, pem) as VerifiedSignedToken<TPayload>;
  };

  const verifyAndNarrow = (
    token: string,
    narrow: (payloadJson: string) => TPayload | undefined,
    publicKeyPem?: string,
  ): SignedLicenseNarrowResult<TPayload> => {
    const r = verifyTokenWithRawPayload(token, publicKeyPem);
    if (!r.ok) return r;
    const value = narrow(r.payloadJson);
    if (value === undefined) {
      return { ok: false, error: "Payload does not match application rules." };
    }
    return { ok: true, value };
  };

  const mintToken = (payload: TPayload): string => {
    const pem = resolvePrivatePem(config);
    if (!pem) {
      throw new Error(ERR_NO_PRIVATE_PEM);
    }
    return signTokenPayload(payload, pem);
  };

  return {
    verifyToken,
    verifyTokenWithRawPayload,
    verifyAndNarrow,
    mintToken,
    generateKeyPair: generateKeyPairPem,
  };
}
