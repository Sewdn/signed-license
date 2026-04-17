import chalk from "chalk";
import { isCancel, note, select } from "@clack/prompts";
import { Effect } from "effect";
import * as Option from "effect/Option";
import { Command, Flag } from "effect/unstable/cli";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import {
  DEFAULT_TOKEN_SIG_PRESET_ID,
  findTokenSigPresetById,
  formatTokenSigPresetShortTitle,
  generateKeyPairPem,
  TOKEN_SIG_V1_PRESET_ENTRIES,
} from "@signed-license/sdk";
import {
  clackIntro,
  clackOutro,
  isInteractive,
  promptConfirm,
  promptKeygenPaths,
} from "../clack-io.js";
import { formatKeygenNextStepsNote, formatKeygenResultNote } from "../cli-format.js";

const DEFAULT_PUBLIC_PEM_PATH = "signed-license-public.pem";
const DEFAULT_PRIVATE_PEM_PATH = "signed-license-private.pem";

function writePemFile(path: string, content: string): Effect.Effect<void, Error, never> {
  const abs = resolve(path);
  return Effect.tryPromise({
    try: async () => {
      await mkdir(dirname(abs), { recursive: true });
      await writeFile(abs, content, "utf8");
    },
    catch: (e) =>
      new Error(`Failed to write ${abs}: ${e instanceof Error ? e.message : String(e)}`),
  });
}

function resolvePresetId(flagPreset: string | undefined): Effect.Effect<string, Error, never> {
  if (flagPreset !== undefined && flagPreset.trim() !== "") {
    const entry = findTokenSigPresetById(flagPreset);
    if (!entry) {
      const allowed = TOKEN_SIG_V1_PRESET_ENTRIES.map((e) => e.id).join(", ");
      return Effect.fail(new Error(`Unknown --preset "${flagPreset}". Choose one of: ${allowed}`));
    }
    return Effect.succeed(entry.id);
  }

  if (!isInteractive()) {
    return Effect.succeed(DEFAULT_TOKEN_SIG_PRESET_ID);
  }

  return Effect.tryPromise({
    try: async () => {
      const v = await select({
        message: "Signing key algorithm",
        options: TOKEN_SIG_V1_PRESET_ENTRIES.map((e) => ({
          value: e.id,
          label: e.label,
          hint: e.hint,
        })),
        initialValue: DEFAULT_TOKEN_SIG_PRESET_ID,
      });
      if (isCancel(v)) process.exit(0);
      return typeof v === "string" ? v : DEFAULT_TOKEN_SIG_PRESET_ID;
    },
    catch: (e) =>
      new Error(`Preset selection failed: ${e instanceof Error ? e.message : String(e)}`),
  });
}

export const keygenCommand = Command.make(
  "keygen",
  {
    publicKeyOut: Flag.optional(
      Flag.string("public-key-out").pipe(
        Flag.withDescription(
          "Public key output path: used directly when non-interactive; pre-fills the interactive path prompt when set",
        ),
      ),
    ),
    privateKeyOut: Flag.optional(
      Flag.string("private-key-out").pipe(
        Flag.withDescription(
          "Private key output path: used directly when non-interactive; pre-fills the interactive path prompt when set",
        ),
      ),
    ),
    preset: Flag.optional(
      Flag.string("preset").pipe(
        Flag.withDescription(
          `Key algorithm preset (default: ${DEFAULT_TOKEN_SIG_PRESET_ID}). Run interactively to see all options.`,
        ),
      ),
    ),
  },
  (config) =>
    Effect.gen(function* () {
      const flagPreset = Option.getOrUndefined(config.preset)?.trim();
      const presetId = yield* resolvePresetId(flagPreset);
      const presetEntry = findTokenSigPresetById(presetId)!;
      const title = formatTokenSigPresetShortTitle(presetEntry);

      if (isInteractive()) {
        yield* clackIntro(`Generate signing key pair — ${title}`);
      }

      const pair = generateKeyPairPem(presetEntry.sig);

      const flagPublic = Option.getOrUndefined(config.publicKeyOut)?.trim();
      const flagPrivate = Option.getOrUndefined(config.privateKeyOut)?.trim();

      let publicPath: string | undefined;
      let privatePath: string | undefined;

      if (isInteractive()) {
        const writeFiles = yield* promptConfirm("Write key PEMs to files?");
        if (writeFiles) {
          const paths = yield* promptKeygenPaths({
            defaultPublic: flagPublic ?? DEFAULT_PUBLIC_PEM_PATH,
            defaultPrivate: flagPrivate ?? DEFAULT_PRIVATE_PEM_PATH,
          });
          const pub = paths.publicPath.trim();
          const priv = paths.privatePath.trim();
          publicPath = pub === "" ? undefined : pub;
          privatePath = priv === "" ? undefined : priv;
        }
      } else {
        publicPath = flagPublic;
        privatePath = flagPrivate;
      }

      if (publicPath) {
        yield* writePemFile(publicPath, pair.publicKeyPem);
      }
      if (privatePath) {
        yield* writePemFile(privatePath, pair.privateKeyPem);
      }

      const keyMaterialBody = formatKeygenResultNote({
        publicPem: pair.publicKeyPem,
        privatePem: pair.privateKeyPem,
        publicWrittenTo: publicPath,
        privateWrittenTo: privatePath,
      });
      const nextStepsBody = formatKeygenNextStepsNote();

      yield* Effect.sync(() => {
        note(
          keyMaterialBody,
          chalk.bold.cyan(`signed-license — key pair generated (${presetLabelForNote(presetId)})`),
        );
        note(nextStepsBody, chalk.bold.cyan("Next steps"));
      });

      if (isInteractive()) {
        yield* clackOutro(
          "Use the Next steps panel for env vars and CLI commands. Never commit the private key.",
        );
      }
    }),
).pipe(
  Command.withDescription(
    "Generate a new PEM keypair for offline token signing (Ed25519 default; use --preset or interactive choice for other algorithms).",
  ),
);

function presetLabelForNote(presetId: string): string {
  const e = findTokenSigPresetById(presetId);
  return e ? formatTokenSigPresetShortTitle(e) : presetId;
}
