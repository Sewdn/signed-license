import chalk from "chalk";
import { Console, Effect } from "effect";
import * as Option from "effect/Option";
import { Argument, Command } from "effect/unstable/cli";
import { readTokenPayload } from "@signed-license/sdk";
import { formatTokenPayloadV1Table } from "../cli-format.js";
import { clackIntro, clackOutro, isInteractive, promptText } from "../clack-io.js";
import { SignedLicense } from "../services/signed-license-service.js";

async function readStdinUtf8Trimmed(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString("utf8").trim();
}

/**
 * Token from CLI arg, or paste (TTY), or stdin (pipe).
 */
function resolveTokenInput(
  argToken: string | undefined,
  opts: { readonly introTitle: string; readonly outroWhenInteractive?: string },
): Effect.Effect<string, Error, never> {
  const trimmed = argToken?.trim();
  if (trimmed) {
    return Effect.succeed(trimmed);
  }
  if (isInteractive()) {
    return Effect.gen(function* () {
      yield* clackIntro(opts.introTitle);
      const token = yield* promptText("Paste the token", {
        placeholder: "base64url.payload.base64url.signature",
      });
      if (opts.outroWhenInteractive !== undefined) {
        yield* clackOutro(opts.outroWhenInteractive);
      }
      if (!token) {
        return yield* Effect.fail(new Error("Empty token."));
      }
      return token;
    });
  }
  return Effect.tryPromise({
    try: async () => {
      const fromStdin = await readStdinUtf8Trimmed();
      if (!fromStdin) {
        throw new Error(
          "Token required: pass as an argument, pipe on stdin, or run in a TTY to paste.",
        );
      }
      return fromStdin;
    },
    catch: (e) => (e instanceof Error ? e : new Error(String(e))),
  });
}

/**
 * Decode the payload segment only (no public key): read token from arg / paste / stdin, print table.
 *
 * ```bash
 * signed-license decode
 * signed-license decode 'eyJ…...'
 * printf '%s' "$TOKEN" | signed-license decode
 * ```
 */
export const decodeCommand = Command.make(
  "decode",
  { token: Argument.optional(Argument.string("token")) },
  (config) =>
    Effect.gen(function* () {
      const arg = Option.getOrUndefined(config.token)?.trim();
      const token = yield* resolveTokenInput(arg, {
        introTitle: "Decode token payload",
        outroWhenInteractive: "Decoding…",
      });
      const payload = readTokenPayload(token);
      if (!payload) {
        return yield* Effect.fail(
          chalk.red("Could not decode payload: invalid token shape or not a v1 JSON object."),
        );
      }
      yield* Console.log("");
      yield* Console.log(chalk.bold.cyan("Decoded payload (signature not verified)"));
      yield* Console.log("");
      yield* Console.log(formatTokenPayloadV1Table(payload));
      yield* Console.log("");
      yield* Console.log(
        chalk.dim("Use ") +
          chalk.bold("signed-license verify") +
          chalk.dim(" with SIGNED_LICENSE_PUBLIC_KEY_PEM to check the signature."),
      );
      yield* Console.log("");
    }),
).pipe(
  Command.withDescription(
    "Decode the first segment and print the v1 payload as a table (no cryptographic verification).",
  ),
);

/**
 * Verify signature then print payload table. Token from arg / paste / stdin.
 */
export const verifyCommand = Command.make(
  "verify",
  { token: Argument.optional(Argument.string("token")) },
  (config) =>
    Effect.gen(function* () {
      const signedLicense = yield* SignedLicense;
      const arg = Option.getOrUndefined(config.token)?.trim();
      const token = yield* resolveTokenInput(arg, {
        introTitle: "Verify token",
        outroWhenInteractive: "Checking…",
      });
      const r = signedLicense.verifyToken(token);
      if (!r.ok) {
        return yield* Effect.fail(chalk.red(`Invalid token: ${r.error}`));
      }
      yield* Console.log("");
      yield* Console.log(chalk.bold.green("✓ Signature valid"));
      yield* Console.log("");
      yield* Console.log(formatTokenPayloadV1Table(r.payload));
      yield* Console.log("");
    }),
).pipe(
  Command.withDescription(
    "Verify a token against SIGNED_LICENSE_PUBLIC_KEY_PEM and show the payload",
  ),
);
