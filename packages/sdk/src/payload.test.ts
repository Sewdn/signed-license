import { describe, expect, it } from "bun:test";
import { isAuthStylePayload, isExpired, parseTokenPayloadJson } from "./payload.js";

describe("parseTokenPayloadJson", () => {
  it("parses minimal v1 payload", () => {
    expect(parseTokenPayloadJson(JSON.stringify({ v: 1 }))).toEqual({ v: 1 });
  });

  it("ignores unknown keys such as legacy email field in JSON", () => {
    const p = parseTokenPayloadJson(
      JSON.stringify({ v: 1, email: "User@EXAMPLE.com", label: "  Nick  " }),
    );
    expect(p).toEqual({ v: 1, label: "Nick" });
  });

  it("parses sub and normalizes case", () => {
    const p = parseTokenPayloadJson(JSON.stringify({ v: 1, sub: "User@EXAMPLE.com" }));
    expect(p).toEqual({ v: 1, sub: "user@example.com" });
  });

  it("parses scopes array and filters non-strings", () => {
    const p = parseTokenPayloadJson(JSON.stringify({ v: 1, scopes: [" a ", "b", "", 3] }));
    expect(p?.scopes).toEqual(["a", "b"]);
  });

  it("returns undefined for wrong v", () => {
    expect(parseTokenPayloadJson(JSON.stringify({ v: 2 }))).toBeUndefined();
  });

  it("returns undefined for invalid JSON", () => {
    expect(parseTokenPayloadJson("not json")).toBeUndefined();
  });

  it("returns undefined for non-object", () => {
    expect(parseTokenPayloadJson("1")).toBeUndefined();
  });

  it("omits sub when empty or whitespace", () => {
    expect(parseTokenPayloadJson(JSON.stringify({ v: 1, sub: "  " }))).toEqual({ v: 1 });
  });

  it("omits non-finite exp and iat", () => {
    expect(
      parseTokenPayloadJson(
        JSON.stringify({ v: 1, exp: Number.NaN, iat: Number.POSITIVE_INFINITY }),
      ),
    ).toEqual({ v: 1 });
  });
});

describe("isExpired", () => {
  it("returns false when exp absent", () => {
    expect(isExpired({ v: 1 }, 1_000_000)).toBe(false);
  });

  it("returns false when now <= exp", () => {
    expect(isExpired({ v: 1, exp: 100 }, 100)).toBe(false);
    expect(isExpired({ v: 1, exp: 100 }, 99)).toBe(false);
  });

  it("returns true when now > exp", () => {
    expect(isExpired({ v: 1, exp: 100 }, 101)).toBe(true);
  });
});

describe("isAuthStylePayload", () => {
  it("is true when sub non-empty", () => {
    expect(isAuthStylePayload({ v: 1, sub: "a@b.com" })).toBe(true);
  });

  it("is false when sub missing or whitespace", () => {
    expect(isAuthStylePayload({ v: 1 })).toBe(false);
    expect(isAuthStylePayload({ v: 1, sub: "  " })).toBe(false);
  });
});
