import { createPrivateKey, sign } from "node:crypto";
import { describe, expect, it } from "bun:test";
import { encodeSignedToken, generateKeyPairPem, signTokenPayload } from "./admin.js";
import { base64urlEncode } from "./base64url.js";
import { parseTokenPayloadJson } from "./payload.js";
import {
  readTokenPayload,
  readTokenPayloadAs,
  verifySignedToken,
  verifySignedTokenAs,
  verifySignedTokenWithRawPayloadAs,
} from "./verify.js";

describe("verifySignedToken", () => {
  it("roundtrips license-style payload", () => {
    const pair = generateKeyPairPem();
    const token = signTokenPayload({ v: 1, label: "alpha" }, pair.privateKeyPem);
    const r = verifySignedToken(token, pair.publicKeyPem);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.payload.label).toBe("alpha");
  });

  it("roundtrips auth-style payload", () => {
    const pair = generateKeyPairPem();
    const token = signTokenPayload(
      {
        v: 1,
        sub: "user@example.com",
        scopes: ["admin", "reader"],
        iat: Math.floor(Date.now() / 1000),
      },
      pair.privateKeyPem,
    );
    const r = verifySignedToken(token, pair.publicKeyPem);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.payload.sub).toBe("user@example.com");
      expect(r.payload.scopes).toEqual(["admin", "reader"]);
    }
  });

  it("verifySignedTokenAs narrows payload type", () => {
    type AppPayload = { readonly kind: "app"; readonly sub: string };
    const pair = generateKeyPairPem();
    const token = signTokenPayload({ v: 1, sub: "a@b.com", scopes: ["x"] }, pair.privateKeyPem);
    const r = verifySignedTokenAs(token, pair.publicKeyPem, (json) => {
      const base = parseTokenPayloadJson(json);
      if (!base?.sub) return undefined;
      return { kind: "app" as const, sub: base.sub };
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      const p: AppPayload = r.payload;
      expect(p.kind).toBe("app");
      expect(p.sub).toBe("a@b.com");
    }
  });

  it("verifySignedTokenAs fails when parser returns undefined", () => {
    const pair = generateKeyPairPem();
    const token = signTokenPayload({ v: 1, label: "x" }, pair.privateKeyPem);
    const r = verifySignedTokenAs(token, pair.publicKeyPem, () => undefined);
    expect(r.ok).toBe(false);
  });

  it("verifySignedTokenWithRawPayloadAs includes payloadJson and typed payload", () => {
    const pair = generateKeyPairPem();
    const token = signTokenPayload({ v: 1, ver: "9" }, pair.privateKeyPem);
    const r = verifySignedTokenWithRawPayloadAs(token, pair.publicKeyPem, (json) => {
      const base = parseTokenPayloadJson(json);
      return base?.ver === "9" ? { parsed: true as const } : undefined;
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.payloadJson).toContain('"v":1');
      expect(r.payload.parsed).toBe(true);
    }
  });

  it("readTokenPayloadAs parses without verify", () => {
    const pair = generateKeyPairPem();
    const token = signTokenPayload({ v: 1, label: "peek" }, pair.privateKeyPem);
    const label = readTokenPayloadAs(token, (json) => parseTokenPayloadJson(json)?.label);
    expect(label).toBe("peek");
  });

  it("rejects wrong segment count", () => {
    const r = verifySignedToken("nosegments", "pem");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("Invalid token format");
  });

  it("rejects empty payload or signature segment", () => {
    expect(verifySignedToken(".sigonly", "pem").ok).toBe(false);
    expect(verifySignedToken("payloadonly.", "pem").ok).toBe(false);
  });

  it("rejects invalid public key PEM", () => {
    const r = verifySignedToken("e30.abcd", "not a pem");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("public key");
  });

  it("rejects malformed signature segment", () => {
    const pair = generateKeyPairPem();
    const payloadJson = JSON.stringify({ v: 1 });
    const payloadB64 = base64urlEncode(Buffer.from(payloadJson, "utf8"));
    const r = verifySignedToken(`${payloadB64}.!!!`, pair.publicKeyPem);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(
        r.error.includes("Could not decode token signature") ||
          r.error.includes("Signature verification failed"),
      ).toBe(true);
    }
  });

  it("rejects wrong signature", () => {
    const a = generateKeyPairPem();
    const b = generateKeyPairPem();
    const token = signTokenPayload({ v: 1 }, a.privateKeyPem);
    const r = verifySignedToken(token, b.publicKeyPem);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("Signature verification failed");
  });

  it("rejects invalid JSON payload after valid signature", () => {
    const pair = generateKeyPairPem();
    const badJson = "{";
    const data = Buffer.from(badJson, "utf8");
    const privateKey = createPrivateKey(pair.privateKeyPem);
    const signature = sign(null, data, privateKey);
    const token = encodeSignedToken(badJson, signature);
    const r = verifySignedToken(token, pair.publicKeyPem);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("Invalid token payload");
  });

  it("rejects valid signature but wrong payload schema (v !== 1)", () => {
    const pair = generateKeyPairPem();
    const payloadJson = JSON.stringify({ v: 99 });
    const data = Buffer.from(payloadJson, "utf8");
    const privateKey = createPrivateKey(pair.privateKeyPem);
    const signature = sign(null, data, privateKey);
    const token = encodeSignedToken(payloadJson, signature);
    const r = verifySignedToken(token, pair.publicKeyPem);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("Invalid token payload");
  });

  it("rejects expired token", () => {
    const pair = generateKeyPairPem();
    const token = signTokenPayload({ v: 1, exp: 1 }, pair.privateKeyPem);
    const r = verifySignedToken(token, pair.publicKeyPem);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("expired");
  });

  it("trims surrounding whitespace on token string", () => {
    const pair = generateKeyPairPem();
    const token = signTokenPayload({ v: 1 }, pair.privateKeyPem);
    expect(verifySignedToken(`  ${token}  `, pair.publicKeyPem).ok).toBe(true);
  });
});

describe("readTokenPayload", () => {
  it("returns undefined for malformed token", () => {
    expect(readTokenPayload("no-dot")).toBeUndefined();
    expect(readTokenPayload("")).toBeUndefined();
  });

  it("decodes payload without verifying signature", () => {
    const pair = generateKeyPairPem();
    const token = signTokenPayload({ v: 1, label: "peek" }, pair.privateKeyPem);
    expect(readTokenPayload(token)?.label).toBe("peek");
  });
});
