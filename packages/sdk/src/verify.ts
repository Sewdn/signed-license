import { createPublicKey } from "node:crypto";
import { base64urlDecodeToBuffer } from "./base64url.js";
import {
  isExpired,
  parseTokenPayloadJson,
  type TokenPayloadParser,
  type TokenPayloadV1,
} from "./payload.js";
import { resolveTokenSigFromPayloadJson, verifyPayloadBuffer } from "./token-crypto.js";

/** Result of verifying a signed token. Use `TPayload` for project-specific types via {@link verifySignedTokenAs}. */
export type VerifySignedTokenResult<TPayload = TokenPayloadV1> =
  | { readonly ok: true; readonly payload: TPayload }
  | { readonly ok: false; readonly error: string };

/** Verification result including the exact signed UTF-8 JSON string (for custom parsers). */
export type VerifiedSignedToken<TPayload = TokenPayloadV1> =
  | { readonly ok: true; readonly payloadJson: string; readonly payload: TPayload }
  | { readonly ok: false; readonly error: string };

function verifySignedTokenVerifiedParts(
  token: string,
  publicKeyPem: string,
): VerifiedSignedToken<TokenPayloadV1> {
  const trimmed = token.trim();
  const parts = trimmed.split(".");
  if (parts.length !== 2) {
    return { ok: false, error: "Invalid token format (expected payload.signature)." };
  }
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) {
    return { ok: false, error: "Invalid token format (expected payload.signature)." };
  }

  let payloadJson: string;
  try {
    payloadJson = base64urlDecodeToBuffer(payloadB64).toString("utf8");
  } catch {
    return { ok: false, error: "Could not decode token payload." };
  }

  let signature: Buffer;
  try {
    signature = base64urlDecodeToBuffer(sigB64);
  } catch {
    return { ok: false, error: "Could not decode token signature." };
  }

  try {
    createPublicKey(publicKeyPem);
  } catch {
    return { ok: false, error: "Invalid public key configuration." };
  }

  const data = Buffer.from(payloadJson, "utf8");
  const sigPreset = resolveTokenSigFromPayloadJson(payloadJson);
  const valid = verifyPayloadBuffer(data, publicKeyPem, signature, sigPreset);
  if (!valid) {
    return { ok: false, error: "Signature verification failed." };
  }

  const payload = parseTokenPayloadJson(payloadJson);
  if (!payload) {
    return { ok: false, error: "Invalid token payload." };
  }

  if (isExpired(payload)) {
    return { ok: false, error: "Token has expired." };
  }

  return { ok: true, payloadJson, payload };
}

/**
 * Verify a signed token and return the **raw payload JSON string** (plus the generic parse) so callers
 * can apply their own payload rules without re-splitting the token.
 */
export function verifySignedTokenWithRawPayload(
  token: string,
  publicKeyPem: string,
): VerifiedSignedToken<TokenPayloadV1> {
  return verifySignedTokenVerifiedParts(token, publicKeyPem);
}

/**
 * Verify a signed token: two base64url segments `payloadJson.signature` (algorithm from payload **`sig`**, default Ed25519).
 * Payload is parsed with {@link parseTokenPayloadJson} (v1 schema + expiry).
 */
export function verifySignedToken(
  token: string,
  publicKeyPem: string,
): VerifySignedTokenResult<TokenPayloadV1> {
  const r = verifySignedTokenVerifiedParts(token, publicKeyPem);
  if (!r.ok) return r;
  return { ok: true, payload: r.payload };
}

const ERR_PAYLOAD_PARSE = "Payload does not match parser rules.";

/**
 * Same as {@link verifySignedToken}, then map the signed JSON string to **`TPayload`** with your parser.
 * Signature, v1 schema, and expiry are enforced before **`parsePayload`** runs.
 */
export function verifySignedTokenAs<TPayload>(
  token: string,
  publicKeyPem: string,
  parsePayload: TokenPayloadParser<TPayload>,
): VerifySignedTokenResult<TPayload> {
  const r = verifySignedTokenVerifiedParts(token, publicKeyPem);
  if (!r.ok) return r;
  const value = parsePayload(r.payloadJson);
  if (value === undefined) {
    return { ok: false, error: ERR_PAYLOAD_PARSE };
  }
  return { ok: true, payload: value };
}

/**
 * Same as {@link verifySignedTokenWithRawPayload}, with a project-specific **`payload`** from **`parsePayload`**.
 */
export function verifySignedTokenWithRawPayloadAs<TPayload>(
  token: string,
  publicKeyPem: string,
  parsePayload: TokenPayloadParser<TPayload>,
): VerifiedSignedToken<TPayload> {
  const r = verifySignedTokenVerifiedParts(token, publicKeyPem);
  if (!r.ok) return r;
  const value = parsePayload(r.payloadJson);
  if (value === undefined) {
    return { ok: false, error: ERR_PAYLOAD_PARSE };
  }
  return { ok: true, payloadJson: r.payloadJson, payload: value };
}

/**
 * Decode the JSON payload segment without verifying the signature (debugging / previews only).
 */
export function readTokenPayload(token: string): TokenPayloadV1 | undefined {
  const trimmed = token.trim();
  const parts = trimmed.split(".");
  if (parts.length !== 2 || !parts[0]) {
    return undefined;
  }
  try {
    return parseTokenPayloadJson(base64urlDecodeToBuffer(parts[0]).toString("utf8"));
  } catch {
    return undefined;
  }
}

/**
 * Like {@link readTokenPayload}, but narrow to **`TPayload`** (still **no signature check**).
 */
export function readTokenPayloadAs<TPayload>(
  token: string,
  parsePayload: TokenPayloadParser<TPayload>,
): TPayload | undefined {
  const trimmed = token.trim();
  const parts = trimmed.split(".");
  if (parts.length !== 2 || !parts[0]) {
    return undefined;
  }
  try {
    const payloadJson = base64urlDecodeToBuffer(parts[0]).toString("utf8");
    return parsePayload(payloadJson);
  } catch {
    return undefined;
  }
}
