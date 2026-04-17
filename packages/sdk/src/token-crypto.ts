/**
 * Configurable key generation and sign/verify dispatch for the signed-token wire format.
 *
 * **Supported presets** (all use **PEM**: public **SPKI**, private **PKCS#8** — Node’s usual pairing):
 *
 * | Preset | Node `generateKeyPairSync` | Sign / verify |
 * |--------|---------------------------|---------------|
 * | **`ed25519`** (default) | `type: "ed25519"` | `sign`/`verify` with **`algorithm: null`** (EdDSA) |
 * | **`ed448`** | `type: "ed448"` | `algorithm: null` |
 * | **`ec` + `P-256` / `P-384` / `P-521`** | `type: "ec"` + `namedCurve` (`prime256v1`, `secp384r1`, `secp521r1`) | ECDSA with **`sha256` / `sha384` / `sha512`** (matched to curve) |
 * | **`rsa`** + bits + hash | `type: "rsa"` | PKCS#1 v1.5 RSA with **`RSA-SHA256`** / **`RSA-SHA384`** / **`RSA-SHA512`** |
 *
 * @see **`token-sig-presets.ts`** — **`TOKEN_SIG_V1_PRESET_ENTRIES`** lists every supported **`sig`** preset (ids, labels, and values).
 */
import {
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  type KeyObject,
  sign,
  verify,
} from "node:crypto";

/** PEM material for asymmetric keys (public SPKI + private PKCS#8), regardless of algorithm. */
export type PemKeyPair = {
  readonly publicKeyPem: string;
  readonly privateKeyPem: string;
};

/**
 * Cryptographic preset carried **inside the signed JSON** so verifiers know how to check the signature.
 * Omit **`sig`** for legacy tokens (treated as **`ed25519`**).
 */
export type TokenSigV1 =
  | { readonly kty: "ed25519" }
  | { readonly kty: "ed448" }
  | { readonly kty: "ec"; readonly crv: "P-256" | "P-384" | "P-521" }
  | {
      readonly kty: "rsa";
      readonly bits: 2048 | 3072 | 4096;
      readonly hash: "sha256" | "sha384" | "sha512";
    };

export const DEFAULT_TOKEN_SIG_V1: TokenSigV1 = { kty: "ed25519" };

function pemPairFromGenerate(
  pair: Readonly<{ publicKey: string | KeyObject; privateKey: string | KeyObject }>,
): PemKeyPair {
  const { publicKey, privateKey } = pair;
  if (typeof publicKey !== "string" || typeof privateKey !== "string") {
    throw new Error("Expected PEM strings from generateKeyPairSync (spki/pkcs8 + pem).");
  }
  return { publicKeyPem: publicKey, privateKeyPem: privateKey };
}

function namedCurveForEc(crv: "P-256" | "P-384" | "P-521"): string {
  switch (crv) {
    case "P-256":
      return "prime256v1";
    case "P-384":
      return "secp384r1";
    case "P-521":
      return "secp521r1";
    default: {
      const _x: never = crv;
      return _x;
    }
  }
}

function ecDigestName(crv: "P-256" | "P-384" | "P-521"): "sha256" | "sha384" | "sha512" {
  switch (crv) {
    case "P-256":
      return "sha256";
    case "P-384":
      return "sha384";
    case "P-521":
      return "sha512";
    default: {
      const _x: never = crv;
      return _x;
    }
  }
}

function rsaPkcs1Alg(
  hash: "sha256" | "sha384" | "sha512",
): "RSA-SHA256" | "RSA-SHA384" | "RSA-SHA512" {
  switch (hash) {
    case "sha256":
      return "RSA-SHA256";
    case "sha384":
      return "RSA-SHA384";
    case "sha512":
      return "RSA-SHA512";
    default: {
      const _x: never = hash;
      return _x;
    }
  }
}

/** Validate and parse **`sig`** from a decoded payload object; **`undefined`** means invalid. */
export function parseTokenSigV1FromRecord(o: Record<string, unknown>): TokenSigV1 | undefined {
  const raw = o.sig;
  if (raw === undefined) return undefined;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const s = raw as Record<string, unknown>;
  const kty = s.kty;
  if (kty === "ed25519") return { kty: "ed25519" };
  if (kty === "ed448") return { kty: "ed448" };
  if (kty === "ec") {
    const crv = s.crv;
    if (crv === "P-256" || crv === "P-384" || crv === "P-521") return { kty: "ec", crv };
    return undefined;
  }
  if (kty === "rsa") {
    const bits = s.bits;
    const hash = s.hash;
    if (
      (bits === 2048 || bits === 3072 || bits === 4096) &&
      (hash === "sha256" || hash === "sha384" || hash === "sha512")
    ) {
      return { kty: "rsa", bits, hash };
    }
    return undefined;
  }
  return undefined;
}

/**
 * Resolve the signing preset from raw payload JSON (must be the exact signed UTF-8 string).
 * Legacy tokens without **`sig`** use {@link DEFAULT_TOKEN_SIG_V1}.
 */
export function resolveTokenSigFromPayloadJson(payloadJson: string): TokenSigV1 {
  try {
    const v = JSON.parse(payloadJson) as unknown;
    if (!v || typeof v !== "object" || Array.isArray(v)) return DEFAULT_TOKEN_SIG_V1;
    const parsed = parseTokenSigV1FromRecord(v as Record<string, unknown>);
    return parsed ?? DEFAULT_TOKEN_SIG_V1;
  } catch {
    return DEFAULT_TOKEN_SIG_V1;
  }
}

export function generateKeyPairPem(sig: TokenSigV1 = DEFAULT_TOKEN_SIG_V1): PemKeyPair {
  const enc = {
    publicKeyEncoding: { type: "spki" as const, format: "pem" as const },
    privateKeyEncoding: { type: "pkcs8" as const, format: "pem" as const },
  };

  switch (sig.kty) {
    case "ed25519":
      return pemPairFromGenerate(generateKeyPairSync("ed25519", enc));
    case "ed448":
      return pemPairFromGenerate(generateKeyPairSync("ed448", enc));
    case "ec":
      return pemPairFromGenerate(
        generateKeyPairSync("ec", {
          namedCurve: namedCurveForEc(sig.crv),
          ...enc,
        }),
      );
    case "rsa":
      return pemPairFromGenerate(
        generateKeyPairSync("rsa", {
          modulusLength: sig.bits,
          publicExponent: 0x10001,
          ...enc,
        }),
      );
    default: {
      const _x: never = sig;
      return _x;
    }
  }
}

export function signPayloadBuffer(
  payloadUtf8: Buffer,
  privateKeyPem: string,
  sig: TokenSigV1,
): Buffer {
  const key = createPrivateKey(privateKeyPem);
  switch (sig.kty) {
    case "ed25519":
    case "ed448":
      return sign(null, payloadUtf8, key);
    case "ec": {
      const digest = ecDigestName(sig.crv);
      return sign(digest, payloadUtf8, key);
    }
    case "rsa":
      return sign(rsaPkcs1Alg(sig.hash), payloadUtf8, key);
    default: {
      const _x: never = sig;
      return _x;
    }
  }
}

export function verifyPayloadBuffer(
  payloadUtf8: Buffer,
  publicKeyPem: string,
  signature: Buffer,
  sig: TokenSigV1,
): boolean {
  const key = createPublicKey(publicKeyPem);
  try {
    switch (sig.kty) {
      case "ed25519":
      case "ed448":
        return verify(null, payloadUtf8, key, signature);
      case "ec": {
        const digest = ecDigestName(sig.crv);
        return verify(digest, payloadUtf8, key, signature);
      }
      case "rsa":
        return verify(rsaPkcs1Alg(sig.hash), payloadUtf8, key, signature);
      default: {
        const _x: never = sig;
        return _x;
      }
    }
  } catch {
    return false;
  }
}
