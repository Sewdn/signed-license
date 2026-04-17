import { describe, expect, it } from "bun:test";
import {
  canonicalPayloadJson,
  generateKeyPairPem,
  sanitizePemValue,
  signTokenPayload,
} from "./admin.js";
import { verifySignedToken } from "./verify.js";

describe("sanitizePemValue", () => {
  it("trims and expands literal backslash-n", () => {
    expect(sanitizePemValue("  a\\nb  ")).toBe("a\nb");
  });
});

describe("generateKeyPairPem", () => {
  it("returns PEM strings that roundtrip sign/verify", () => {
    const pair = generateKeyPairPem();
    expect(pair.publicKeyPem).toContain("BEGIN PUBLIC KEY");
    expect(pair.privateKeyPem).toContain("BEGIN PRIVATE KEY");
    const token = signTokenPayload({ v: 1, label: "k" }, pair.privateKeyPem);
    expect(verifySignedToken(token, pair.publicKeyPem).ok).toBe(true);
  });
});

describe("canonicalPayloadJson", () => {
  it("matches JSON.stringify for v1 payloads used in verify pipeline", () => {
    const pair = generateKeyPairPem();
    const payload: import("./payload.js").TokenPayloadV1 = { v: 1, label: "x" };
    const json = canonicalPayloadJson(payload);
    const token = signTokenPayload(payload, pair.privateKeyPem);
    expect(verifySignedToken(token, pair.publicKeyPem).ok).toBe(true);
    expect(json).toBe(JSON.stringify(payload));
  });
});
