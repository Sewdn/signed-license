import chalk from "chalk";
import { Console, Effect } from "effect";
import * as Option from "effect/Option";
import { Command, Flag } from "effect/unstable/cli";
import type { TokenPayloadV1 } from "@signed-license/sdk";
import { signTokenPayload } from "@signed-license/sdk/admin";
import { resolveSignedLicensePrivateKeyPemFromEnv } from "@signed-license/sdk/env";
import { clackIntro, clackOutro, isInteractive, promptMintFields } from "../clack-io.js";
import { formatMintTokenTable } from "../cli-format.js";
import { parseExpiryInput } from "../mint-expiry.js";

const SECONDS_PER_WEEK = 7 * 24 * 60 * 60;

function parseRoles(value: string | undefined): readonly string[] {
  if (!value?.trim()) return [];
  return Array.from(
    new Set(
      value
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s.length > 0),
    ),
  );
}

export const mintCommand = Command.make(
  "mint",
  {
    label: Flag.optional(Flag.string("label")),
    exp: Flag.optional(
      Flag.string("exp").pipe(
        Flag.withDescription(
          "Expiry: duration (e.g. 30m, 2h, 7d, 2w, 3 months, 1y), ISO date, Unix seconds (≥1e9), or seconds from now (smaller integer)",
        ),
      ),
    ),
    email: Flag.optional(
      Flag.string("email").pipe(Flag.withDescription("Optional subject identifier (e.g. email)")),
    ),
    roles: Flag.optional(
      Flag.string("roles").pipe(Flag.withDescription("Comma-separated role strings")),
    ),
    weeks: Flag.optional(
      Flag.integer("weeks").pipe(
        Flag.withDescription("Expiry in weeks from now (ignored if --exp is set)"),
      ),
    ),
    privateKey: Flag.optional(
      Flag.string("private-key").pipe(
        Flag.withDescription("Inline PKCS#8 PEM instead of SIGNED_LICENSE_PRIVATE_KEY"),
      ),
    ),
  },
  (config) =>
    Effect.gen(function* () {
      let label = Option.getOrUndefined(config.label);
      let expSeconds: number | undefined;
      const hasInteractiveMintFields =
        !Option.isSome(config.label) &&
        !Option.isSome(config.exp) &&
        !Option.isSome(config.email) &&
        !Option.isSome(config.roles) &&
        !Option.isSome(config.weeks);

      if (hasInteractiveMintFields && isInteractive()) {
        yield* clackIntro("Mint token");
        const fields = yield* promptMintFields();
        const trimmed = fields.label.trim();
        label = trimmed === "" ? undefined : trimmed;
        const parsed = parseExpiryInput(fields.expRaw);
        if (!parsed.ok) {
          return yield* Effect.fail(chalk.red(parsed.message));
        }
        expSeconds = parsed.exp;
        yield* clackOutro("Signing…");
      } else {
        const expFlag = Option.getOrUndefined(config.exp)?.trim();
        if (expFlag !== undefined && expFlag !== "") {
          const parsed = parseExpiryInput(expFlag);
          if (!parsed.ok) {
            return yield* Effect.fail(chalk.red(parsed.message));
          }
          expSeconds = parsed.exp;
        }
      }

      const privateKeyPem =
        Option.getOrUndefined(config.privateKey)?.trim() ??
        resolveSignedLicensePrivateKeyPemFromEnv();
      if (!privateKeyPem) {
        return yield* Effect.fail(
          chalk.red(
            "Private key missing: set SIGNED_LICENSE_PRIVATE_KEY or pass --private-key with a PKCS#8 PEM.",
          ),
        );
      }

      const email = Option.getOrUndefined(config.email)?.trim().toLowerCase();
      const roles = parseRoles(Option.getOrUndefined(config.roles));
      const weeks = Option.getOrUndefined(config.weeks);
      if (expSeconds === undefined && weeks !== undefined) {
        if (weeks <= 0) {
          return yield* Effect.fail(chalk.red("--weeks must be greater than zero."));
        }
        expSeconds = Math.floor(Date.now() / 1000) + weeks * SECONDS_PER_WEEK;
      }

      const iat = Math.floor(Date.now() / 1000);
      const payload: TokenPayloadV1 = {
        v: 1,
        iat,
        ...(label !== undefined ? { label } : {}),
        ...(expSeconds !== undefined ? { exp: expSeconds } : {}),
        ...(email !== undefined && email.length > 0 ? { sub: email } : {}),
        ...(roles.length > 0 ? { scopes: roles } : {}),
      };

      const token = yield* Effect.try({
        try: () => signTokenPayload(payload, privateKeyPem),
        catch: (e) => (e instanceof Error ? e.message : String(e)),
      });
      yield* Console.log("");
      yield* Console.log(chalk.bold.green("✓ Token minted"));
      yield* Console.log("");
      yield* Console.log(formatMintTokenTable(token));
      yield* Console.log("");
    }),
).pipe(
  Command.withDescription(
    "Mint a signed token with SIGNED_LICENSE_PRIVATE_KEY or --private-key (optional --label, --exp, --email, --roles, --weeks)",
  ),
);
