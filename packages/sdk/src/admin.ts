/**
 * Pure helpers for signing: PEM normalization, key generation, wire encoding, and signing.
 * Algorithms and PEM encodings are configured via {@link TokenSigV1} / {@link generateKeyPairPem}.
 * No **`process.env`** — wire env (or config) in **`env.ts`**, **`service.ts`**, or your app.
 */
import type { TokenPayloadV1 } from "./payload.js";
import { base64urlEncode } from "./base64url.js";
import {
  DEFAULT_TOKEN_SIG_V1,
  type TokenSigV1,
  generateKeyPairPem,
  signPayloadBuffer,
} from "./token-crypto.js";

export type { PemKeyPair, TokenSigV1 } from "./token-crypto.js";
export { DEFAULT_TOKEN_SIG_V1, generateKeyPairPem };

/**
 * If a **PEM-shaped block** exists (first line contains `---`, last line starts with `---` after
 * optional spaces), returns that block (trimmed, newlines normalized for the match). Otherwise
 * returns **`text` unchanged** — no trimming or line-ending changes.
 */
function extractPemBlockIfPresent(text: string): string {
  const normalized = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const re = /(?:^|\n)([^\n]*-{3,}[^\n]*\n(?:.*\n)*?^\s*[-]{3,}[^\n]*)/m;
  const m = normalized.match(re);
  if (!m) return text;
  return m[1].trim();
}

/**
 * Trim, expand literal `\n` in pasted values, then apply {@link extractPemBlockIfPresent}.
 */
export function sanitizePemValue(raw: string): string {
  return extractPemBlockIfPresent(raw.trim().replace(/\\n/g, "\n").trim());
}

/**
 * Canonical JSON string used when signing (must match what verify parses).
 * Accepts any **`TPayload`** that serializes as the signed v1 object (project-specific extensions allowed).
 */
export function canonicalPayloadJson<TPayload extends TokenPayloadV1>(payload: TPayload): string {
  return JSON.stringify(payload);
}

/** Encode payload JSON + signature for wire format `base64url(payload).base64url(sig)`. */
export function encodeSignedToken(payloadJson: string, signature: Buffer): string {
  return `${base64urlEncode(Buffer.from(payloadJson, "utf8"))}.${base64urlEncode(signature)}`;
}

/**
 * Sign a payload with a private key PEM whose algorithm matches **`sig`** (embedded in the JSON).
 * If **`payload.sig`** and **`options.sig`** are both absent, {@link DEFAULT_TOKEN_SIG_V1} is embedded.
 */
export function signTokenPayload<TPayload extends TokenPayloadV1>(
  payload: TPayload,
  privateKeyPem: string,
  options?: { readonly sig?: TokenSigV1 },
): string {
  const sig = payload.sig ?? options?.sig ?? DEFAULT_TOKEN_SIG_V1;
  const payloadWithSig = { ...payload, sig } as TPayload & { readonly sig: TokenSigV1 };
  const payloadJson = canonicalPayloadJson(payloadWithSig);
  const data = Buffer.from(payloadJson, "utf8");
  const signature = signPayloadBuffer(data, privateKeyPem, sig);
  return encodeSignedToken(payloadJson, signature);
}
