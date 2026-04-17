import { describe, expect, it } from "bun:test";
import { generateKeyPairPem, signTokenPayload } from "./admin.js";
import { parseTokenPayloadJson } from "./payload.js";
import { createSignedLicenseService } from "./service.js";

describe("createSignedLicenseService", () => {
  it("verify + mint roundtrip", () => {
    const pair = generateKeyPairPem();
    const svc = createSignedLicenseService({
      publicKeyPem: pair.publicKeyPem,
      privateKeyPem: pair.privateKeyPem,
    });
    const token = svc.mintToken({ v: 1, label: "x" });
    const r = svc.verifyToken(token);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.payload.label).toBe("x");
  });

  it("verifyToken accepts any valid v1 payload (policy is app’s job)", () => {
    const pair = generateKeyPairPem();
    const token = signTokenPayload({ v: 1, sub: "a@b.com" }, pair.privateKeyPem);
    const svc = createSignedLicenseService({ publicKeyPem: pair.publicKeyPem });
    expect(svc.verifyToken(token).ok).toBe(true);
  });

  it("verifyAndNarrow passes payloadJson to narrow", () => {
    const pair = generateKeyPairPem();
    const token = signTokenPayload({ v: 1, label: "L" }, pair.privateKeyPem);
    const svc = createSignedLicenseService({
      publicKeyPem: pair.publicKeyPem,
    });
    const r = svc.verifyAndNarrow(token, (json) => {
      const p = parseTokenPayloadJson(json);
      return p && json.includes("L") ? p : undefined;
    });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.label).toBe("L");
  });
});
