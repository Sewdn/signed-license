import { describe, expect, it } from "bun:test";
import { base64urlDecodeToBuffer, base64urlEncode } from "./base64url.js";

describe("base64url", () => {
  it("roundtrips arbitrary bytes via Buffer", () => {
    const raw = Buffer.from([0, 1, 2, 255, 128, 64]);
    const enc = base64urlEncode(raw);
    expect(enc).not.toContain("+");
    expect(enc).not.toContain("/");
    expect(enc).not.toContain("=");
    expect(base64urlDecodeToBuffer(enc).equals(raw)).toBe(true);
  });

  it("roundtrips Uint8Array", () => {
    const u8 = new Uint8Array([10, 20, 30]);
    const enc = base64urlEncode(u8);
    expect(base64urlDecodeToBuffer(enc).equals(Buffer.from(u8))).toBe(true);
  });

  it("decodes standard base64url padding rules", () => {
    const s = "SGVsbG8"; // "Hello" without padding
    expect(base64urlDecodeToBuffer(s).toString("utf8")).toBe("Hello");
  });
});
