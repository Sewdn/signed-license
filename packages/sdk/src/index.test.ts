import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { generateKeyPairPem, signTokenPayload } from "./admin.js";
import { verifyWithPublicKeyFromEnv } from "./index.js";

const publicKeyEnv = "SIGNED_LICENSE_PUBLIC_KEY_PEM";

function clearSignedLicensePublicKeyEnv(): void {
  delete process.env[publicKeyEnv];
}

describe("verifyWithPublicKeyFromEnv", () => {
  beforeEach(() => {
    clearSignedLicensePublicKeyEnv();
  });
  afterEach(() => {
    clearSignedLicensePublicKeyEnv();
  });

  it("fails when env is unset", () => {
    const r = verifyWithPublicKeyFromEnv("x.y");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("SIGNED_LICENSE_PUBLIC_KEY_PEM");
  });

  it("verifies when env matches signer", () => {
    const pair = generateKeyPairPem();
    const token = signTokenPayload({ v: 1, label: "env" }, pair.privateKeyPem);
    process.env[publicKeyEnv] = pair.publicKeyPem;
    const r = verifyWithPublicKeyFromEnv(token);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.payload.label).toBe("env");
  });

  it("accepts single-line PEM with escaped newlines", () => {
    const pair = generateKeyPairPem();
    const token = signTokenPayload({ v: 1 }, pair.privateKeyPem);
    const oneLine = pair.publicKeyPem.replace(/\n/g, "\\n");
    process.env[publicKeyEnv] = oneLine;
    expect(verifyWithPublicKeyFromEnv(token).ok).toBe(true);
  });
});
