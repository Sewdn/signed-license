import { describe, expect, it } from "bun:test";
import { parseExpiryInput } from "./mint-expiry.js";

describe("parseExpiryInput", () => {
  it("empty means no expiry", () => {
    const r = parseExpiryInput("");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.exp).toBeUndefined();
  });

  it("parses large integer as Unix seconds", () => {
    const r = parseExpiryInput("2000000000");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.exp).toBe(2000000000);
  });

  it("parses small integer as seconds from now", () => {
    const now = Math.floor(Date.now() / 1000);
    const r = parseExpiryInput("60");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.exp).toBe(now + 60);
  });

  it("parses compact duration", () => {
    const now = Math.floor(Date.now() / 1000);
    const r = parseExpiryInput("2d");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.exp).toBe(now + 2 * 86400);
  });

  it("parses spaced duration", () => {
    const now = Math.floor(Date.now() / 1000);
    const r = parseExpiryInput("3 weeks");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.exp).toBe(now + 3 * 604800);
  });
});
