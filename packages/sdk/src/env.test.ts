import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { generateKeyPairPem, signTokenPayload } from "./admin.js";
import {
  resolveSignedLicensePrivateKeyPemFromEnv,
  resolveSignedLicensePublicKeyPemFromEnv,
} from "./env.js";
import { verifySignedToken } from "./verify.js";

const privateKeyEnv = "SIGNED_LICENSE_PRIVATE_KEY";
const publicKeyEnv = "SIGNED_LICENSE_PUBLIC_KEY_PEM";

function clearPrivateKeyEnv(): void {
  delete process.env[privateKeyEnv];
}

function clearSignedLicensePublicKeyEnv(): void {
  delete process.env[publicKeyEnv];
}

describe("resolveSignedLicensePublicKeyPemFromEnv", () => {
  beforeEach(() => {
    clearSignedLicensePublicKeyEnv();
  });
  afterEach(() => {
    clearSignedLicensePublicKeyEnv();
  });

  it("throws when unset", () => {
    expect(() => resolveSignedLicensePublicKeyPemFromEnv()).toThrow(
      /SIGNED_LICENSE_PUBLIC_KEY_PEM/,
    );
  });

  it("throws when set but empty after normalization", () => {
    process.env[publicKeyEnv] = "   ";
    expect(() => resolveSignedLicensePublicKeyPemFromEnv()).toThrow(
      /SIGNED_LICENSE_PUBLIC_KEY_PEM/,
    );
  });

  it("returns trimmed PEM when set", () => {
    process.env[publicKeyEnv] = "  pem-value  ";
    expect(resolveSignedLicensePublicKeyPemFromEnv()).toBe("pem-value");
  });

  it("expands escaped newlines in PEM", () => {
    process.env[publicKeyEnv] = "line1\\nline2";
    expect(resolveSignedLicensePublicKeyPemFromEnv()).toBe("line1\nline2");
  });

  it("extracts PEM block when extra text appears outside delimiters", () => {
    const pair = generateKeyPairPem();
    process.env[publicKeyEnv] = `  paste this:\n${pair.publicKeyPem}\n  (end)  `;
    expect(resolveSignedLicensePublicKeyPemFromEnv()).toBe(
      pair.publicKeyPem.replace(/\r\n/g, "\n").trim(),
    );
  });

  it("extracts PEM from single-line env with escaped newlines", () => {
    const pair = generateKeyPairPem();
    const oneLine = pair.publicKeyPem.trim().replace(/\n/g, "\\n");
    process.env[publicKeyEnv] = `noise\n${oneLine}\ntrail`;
    expect(resolveSignedLicensePublicKeyPemFromEnv()).toBe(
      pair.publicKeyPem.replace(/\r\n/g, "\n").trim(),
    );
  });
});

describe("resolveSignedLicensePrivateKeyPemFromEnv", () => {
  beforeEach(() => {
    clearPrivateKeyEnv();
  });
  afterEach(() => {
    clearPrivateKeyEnv();
  });

  it("throws when unset", () => {
    expect(() => resolveSignedLicensePrivateKeyPemFromEnv()).toThrow(/SIGNED_LICENSE_PRIVATE_KEY/);
  });

  it("throws when set but empty after normalization", () => {
    process.env[privateKeyEnv] = "   ";
    expect(() => resolveSignedLicensePrivateKeyPemFromEnv()).toThrow(/SIGNED_LICENSE_PRIVATE_KEY/);
  });

  it("returns SIGNED_LICENSE_PRIVATE_KEY when set", () => {
    process.env[privateKeyEnv] = "pem-value";
    expect(resolveSignedLicensePrivateKeyPemFromEnv()).toBe("pem-value");
  });

  it("expands escaped newlines like public PEM env", () => {
    process.env[privateKeyEnv] = "line1\\nline2";
    expect(resolveSignedLicensePrivateKeyPemFromEnv()).toBe("line1\nline2");
  });

  it("extracts PKCS#8 block when extra text wraps the PEM", () => {
    const pair = generateKeyPairPem();
    process.env[privateKeyEnv] = `export KEY=\n${pair.privateKeyPem}\n# comment`;
    expect(resolveSignedLicensePrivateKeyPemFromEnv()).toBe(
      pair.privateKeyPem.replace(/\r\n/g, "\n").trim(),
    );
  });
});

describe("env + admin sign roundtrip", () => {
  beforeEach(() => {
    clearPrivateKeyEnv();
  });
  afterEach(() => {
    clearPrivateKeyEnv();
  });

  it("signs when SIGNED_LICENSE_PRIVATE_KEY is set", () => {
    const pair = generateKeyPairPem();
    process.env[privateKeyEnv] = pair.privateKeyPem;
    const pem = resolveSignedLicensePrivateKeyPemFromEnv();
    const token = signTokenPayload({ v: 1, label: "x" }, pem);
    expect(verifySignedToken(token, pair.publicKeyPem).ok).toBe(true);
  });
});
